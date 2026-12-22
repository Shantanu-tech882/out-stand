"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import {
  History,
  Plus,
  Trash2,
  X,
  MessageSquare,
  Pencil,
  Check,
  Paperclip,
  FileText,
  FileType2,
  Image as ImageIcon,
  Upload,
  Loader2,
  Volume2,
  Pause,
  Play,
  Square,
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { BrandLogo } from "@/components/ui/brand-logo";
import { TutorMarkdown } from "@/components/study/tutor-markdown";
import { useUserData } from "@/components/providers/user-data-provider";
import type { TutorSessionSummaryDTO } from "@/lib/ai/tutor-sessions";
import {
  TutorTtsManager,
  type TTSSnapshot,
} from "@/lib/ai/client-tts";
import {
  ATTACHMENT_ACCEPT_ATTR,
  DEFAULT_ATTACHMENT_PROMPT,
  MAX_TUTOR_ATTACHMENTS,
  MAX_TUTOR_ATTACHMENTS_BYTES,
  formatFileSize,
  inferClientAttachmentKind,
  isSupportedClientExtensionOrMime,
  parseMessageWithAttachments,
  sanitizeAttachmentFilename,
  type TutorAttachmentKind,
  type TutorAttachmentMeta,
} from "@/lib/ai/attachment-markers";
import { compressImageForUpload } from "@/lib/ai/client-image-compress";
import {
  isGoogleDrivePickerConfigured,
  pickAndDownloadFromGoogleDrive,
} from "@/lib/ai/google-drive-picker";
import { AppIcon } from "@/components/ui/app-icon";
import {
  DEFAULT_AI_MODELS,
  isTierAuthorized,
  resolveCanonicalModelId,
  calculateCreditCost,
  computeTutorContextLength,
  type AIModelDefinition,
  type SubscriptionTier,
} from "@smartstudy/shared";

interface Topic {
  id: string;
  name: string;
}

interface Subject {
  id: string;
  name: string;
  topics: Topic[];
}

interface Message {
  sender: "user" | "tutor";
  text: string;
  time: string;
  attachments?: TutorAttachmentMeta[];
  isGreeting?: boolean;
  excludeFromContext?: boolean;
}

interface PendingAttachment {
  id: string;
  file: File;
  meta: TutorAttachmentMeta;
  previewUrl?: string;
}

function renderAttachmentIcon(kind: TutorAttachmentKind, className = "w-3.5 h-3.5 shrink-0") {
  if (kind === "image") return <ImageIcon className={className} />;
  if (kind === "pdf" || kind === "docx") return <FileText className={className} />;
  return <FileType2 className={className} />;
}

interface UserSubscription {
  tier: "FREE" | "PRO" | "ULTRA";
  monthlyCredits: number;
  extraCredits: number;
  creditsUsed: number;
  creditsRemaining: number;
  renewsAt: string | Date;
  isAdmin?: boolean;
}

const TIER_LABELS: Record<SubscriptionTier, string> = {
  FREE: "Free",
  PRO: "Pro",
  ULTRA: "Ultra",
};

const GREETING_TEXT =
  "Hello! I'm your OUT-STAND AI Tutor. Select an AI model, subject, and topic, choose your preferred explanation depth, and ask me anything about your coursework!";

// Tracks active session per user strictly in live SPA memory so tab switches preserve context,
// while reloads or closing/reopening the app always open a fresh New Chat.
const activeSessionByUser = new Map<string, string>();

const TECHNICAL_ERROR_PATTERN =
  /(?:nvidia|gemini|anthropic|claude|openai|prisma|postgres|supabase|upstash|redis|firebase|api[ _-]?status|api[ _-]?key|failed|heavy usage|http|error)/i;

function formatTimeLabel(dateInput?: string | Date): string {
  const date = dateInput ? new Date(dateInput) : new Date();
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatRelativeTime(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "";
  const diffMs = Math.max(0, Date.now() - date.getTime());
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString([], { month: "short", day: "numeric" });
}

function createGreetingMessage(withTime: boolean): Message {
  return {
    sender: "tutor",
    text: GREETING_TEXT,
    time: withTime ? formatTimeLabel() : "",
    isGreeting: true,
  };
}

export function TutorClient({
  userId,
  initialSubjects,
  initialSubscription,
  initialSessions = [],
}: {
  userId?: string;
  initialSubjects: Subject[];
  initialSubscription: UserSubscription | null;
  initialSessions?: TutorSessionSummaryDTO[];
}) {
  const { subscription: sharedSub, models: sharedModels, refreshSubscription } = useUserData();
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>("");
  const [selectedTopicId, setSelectedTopicId] = useState<string>("");
  const [mode, setMode] = useState<"beginner" | "intermediate" | "advanced">("intermediate");
  const [selectedModelId, setSelectedModelId] = useState<string>("fast");
  const [isModelMenuOpen, setIsModelMenuOpen] = useState(false);
  const [lockedModelPrompt, setLockedModelPrompt] = useState<AIModelDefinition | null>(null);
  const [input, setInput] = useState("");
  const [pendingAttachments, setPendingAttachments] = useState<PendingAttachment[]>([]);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const [attachmentNotice, setAttachmentNotice] = useState<string | null>(null);
  const [isAttachMenuOpen, setIsAttachMenuOpen] = useState(false);
  const [isImportingDrive, setIsImportingDrive] = useState(false);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const drivePickerEnabled = isGoogleDrivePickerConfigured();

  const [sessions, setSessions] = useState<TutorSessionSummaryDTO[]>(initialSessions);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [activeSessionTitle, setActiveSessionTitle] = useState<string | null>(null);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [loadingSessionId, setLoadingSessionId] = useState<string | null>(null);
  const [deletingSessionId, setDeletingSessionId] = useState<string | null>(null);
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState<string>("");
  const [renamingSessionId, setRenamingSessionId] = useState<string | null>(null);
  const [renameError, setRenameError] = useState<string | null>(null);

  const modelDropdownRef = useRef<HTMLDivElement>(null);
  const attachMenuRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragDepthRef = useRef(0);
  const pendingAttachmentsRef = useRef<PendingAttachment[]>([]);
  const autoRestoredRef = useRef(false);
  const editingSessionIdRef = useRef<string | null>(null);
  const renameInputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const sendSeqRef = useRef(0);
  const ttsManagerRef = useRef<TutorTtsManager | null>(null);
  const [ttsState, setTtsState] = useState<TTSSnapshot>({
    activeKey: null,
    state: "idle",
    rate: 1,
    source: null,
    truncated: false,
  });

  useEffect(() => {
    const manager = new TutorTtsManager();
    ttsManagerRef.current = manager;
    const unsubscribe = manager.subscribe(setTtsState);
    return () => {
      unsubscribe();
      manager.dispose();
      ttsManagerRef.current = null;
    };
  }, []);

  const revokePreviewUrls = useCallback((items: PendingAttachment[]) => {
    for (const item of items) {
      if (item.previewUrl) {
        URL.revokeObjectURL(item.previewUrl);
      }
    }
  }, []);

  const clearPendingAttachments = useCallback(() => {
    setPendingAttachments((prev) => {
      revokePreviewUrls(prev);
      return [];
    });
    setAttachmentError(null);
    setAttachmentNotice(null);
  }, [revokePreviewUrls]);

  const cancelInFlightRequest = useCallback(() => {
    sendSeqRef.current += 1;
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    ttsManagerRef.current?.stop();
    setLoading(false);
  }, []);

  useEffect(() => {
    pendingAttachmentsRef.current = pendingAttachments;
  }, [pendingAttachments]);

  useEffect(() => {
    return () => {
      cancelInFlightRequest();
      revokePreviewUrls(pendingAttachmentsRef.current);
    };
  }, [cancelInFlightRequest, revokePreviewUrls]);

  const subscription = (sharedSub as unknown as UserSubscription) || initialSubscription;
  const availableModels: AIModelDefinition[] =
    sharedModels.length > 0 ? sharedModels : DEFAULT_AI_MODELS;

  const [messages, setMessages] = useState<Message[]>([createGreetingMessage(false)]);

  const persistActiveSessionId = useCallback(
    (nextSessionId: string | null) => {
      setActiveSessionId(nextSessionId);
      if (!userId) return;
      if (nextSessionId) {
        activeSessionByUser.set(userId, nextSessionId);
      } else {
        activeSessionByUser.delete(userId);
      }
    },
    [userId]
  );

  const resetRenameState = useCallback(() => {
    setEditingSessionId(null);
    setEditingTitle("");
    setRenameError(null);
  }, []);

  useEffect(() => {
    editingSessionIdRef.current = editingSessionId;
    if (editingSessionId) {
      requestAnimationFrame(() => {
        renameInputRef.current?.focus();
        renameInputRef.current?.select();
      });
    }
  }, [editingSessionId]);

  const loadSessionById = useCallback(
    async (sessionId: string, closeDrawer = false) => {
      cancelInFlightRequest();
      resetRenameState();
      setLoadingSessionId(sessionId);
      setErrorMsg(null);
      try {
        const res = await fetch(`/api/ai/tutor/sessions/${encodeURIComponent(sessionId)}`);
        if (!res.ok) {
          if (res.status === 404 && userId && activeSessionByUser.get(userId) === sessionId) {
            activeSessionByUser.delete(userId);
          }
          return false;
        }
        const data = await res.json();
        const session = data?.session;
        if (!session) return false;

        const restoredMessages: Message[] =
          Array.isArray(session.messages) && session.messages.length > 0
            ? session.messages.map(
                (m: { role: string; content: string; createdAt?: string }) => {
                  if (m.role === "user") {
                    const parsed = parseMessageWithAttachments(m.content);
                    return {
                      sender: "user" as const,
                      text: parsed.text,
                      ...(parsed.attachments.length > 0
                        ? { attachments: parsed.attachments }
                        : {}),
                      time: formatTimeLabel(m.createdAt),
                    };
                  }
                  return {
                    sender: "tutor" as const,
                    text: m.content,
                    time: formatTimeLabel(m.createdAt),
                  };
                }
              )
            : [createGreetingMessage(true)];

        setMessages(restoredMessages);
        persistActiveSessionId(session.id);
        setActiveSessionTitle(session.title ?? null);

        if (
          session.depth === "beginner" ||
          session.depth === "intermediate" ||
          session.depth === "advanced"
        ) {
          setMode(session.depth);
        }

        const matchedSubject = session.subjectId
          ? initialSubjects.find((s) => s.id === session.subjectId)
          : undefined;
        if (matchedSubject) {
          setSelectedSubjectId(matchedSubject.id);
          const matchedTopic = session.topicId
            ? matchedSubject.topics.find((t) => t.id === session.topicId)
            : undefined;
          setSelectedTopicId(matchedTopic ? matchedTopic.id : "");
        } else {
          setSelectedSubjectId("");
          setSelectedTopicId("");
        }

        if (session.modelId) {
          const canonical = resolveCanonicalModelId(session.modelId);
          const modelDef = availableModels.find((m) => m.id === canonical);
          const authorized = modelDef
            ? typeof modelDef.isAuthorized === "boolean"
              ? modelDef.isAuthorized
              : isTierAuthorized(
                  (subscription?.tier || "FREE") as SubscriptionTier,
                  modelDef.requiredTier,
                  subscription?.isAdmin
                )
            : false;
          setSelectedModelId(authorized ? canonical : "fast");
        }

        if (closeDrawer) {
          setIsHistoryOpen(false);
        }
        return true;
      } catch {
        setErrorMsg("Failed to load saved study chat.");
        return false;
      } finally {
        setLoadingSessionId(null);
      }
    },
    [
      availableModels,
      cancelInFlightRequest,
      initialSubjects,
      persistActiveSessionId,
      resetRenameState,
      subscription?.isAdmin,
      subscription?.tier,
      userId,
    ]
  );

  // Set client-side greeting time and restore only an in-memory SPA session for the active user
  useEffect(() => {
    setMessages((prev) =>
      prev.map((msg, idx) =>
        idx === 0 && !msg.time ? { ...msg, time: formatTimeLabel() } : msg
      )
    );

    if (autoRestoredRef.current) return;
    autoRestoredRef.current = true;

    const inMemorySessionId = userId ? activeSessionByUser.get(userId) : undefined;
    if (inMemorySessionId && initialSessions.some((s) => s.id === inMemorySessionId)) {
      void loadSessionById(inMemorySessionId, false);
    }
  }, [initialSessions, loadSessionById, userId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, loading]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        modelDropdownRef.current &&
        !modelDropdownRef.current.contains(event.target as Node)
      ) {
        setIsModelMenuOpen(false);
      }
      if (
        attachMenuRef.current &&
        !attachMenuRef.current.contains(event.target as Node)
      ) {
        setIsAttachMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsModelMenuOpen(false);
        setIsAttachMenuOpen(false);
        if (editingSessionIdRef.current) {
          resetRenameState();
          return;
        }
        setIsHistoryOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [resetRenameState]);

  const activeSubject = initialSubjects.find((s) => s.id === selectedSubjectId);
  const activeTopics = activeSubject?.topics || [];
  const activeTopic = activeTopics.find((t) => t.id === selectedTopicId);

  const canonicalSelectedId = resolveCanonicalModelId(selectedModelId);
  const currentModel =
    availableModels.find((m) => m.id === canonicalSelectedId) ||
    availableModels[0] ||
    DEFAULT_AI_MODELS[0];

  const isModelAuthorized =
    typeof currentModel.isAuthorized === "boolean"
      ? currentModel.isAuthorized
      : isTierAuthorized(
          (subscription?.tier || "FREE") as SubscriptionTier,
          currentModel.requiredTier,
          subscription?.isAdmin
        );

  const nonGreetingMessages = messages.filter(
    (m) => !m.isGreeting && !m.excludeFromContext
  );

  const estimatedContextLength = computeTutorContextLength({
    messages: [
      ...nonGreetingMessages.map((m) => ({
        role: m.sender === "user" ? "user" : "assistant",
        content: m.text,
      })),
      ...(input.trim() ? [{ role: "user", content: input.trim() }] : []),
    ],
    subjectName: activeSubject?.name,
    topicName: activeTopic?.name,
  });

  const requiredCredits = calculateCreditCost({
    modelId: currentModel.id,
    feature: "TUTOR",
    explanationDepth: mode,
    contextLength: estimatedContextLength,
  }).totalCredits;

  const totalAllowedCredits =
    (subscription?.monthlyCredits || 10) + (subscription?.extraCredits || 0);
  const remainingCredits = subscription ? subscription.creditsRemaining : 10;
  const isCreditExhausted =
    !subscription?.isAdmin && remainingCredits < requiredCredits;

  const handleSelectModel = (model: AIModelDefinition, isAuth: boolean) => {
    setIsModelMenuOpen(false);
    if (!isAuth) {
      setLockedModelPrompt(model);
      return;
    }
    setLockedModelPrompt(null);
    setSelectedModelId(model.id);
    setErrorMsg(null);
  };

  const handleAddFiles = useCallback(async (fileList: File[] | FileList) => {
    const incoming = Array.from(fileList);
    if (incoming.length === 0) return;

    setAttachmentError(null);
    const current = pendingAttachmentsRef.current;

    if (current.length >= MAX_TUTOR_ATTACHMENTS) {
      setAttachmentError(
        `You can attach up to ${MAX_TUTOR_ATTACHMENTS} files per message.`
      );
      return;
    }

    const availableSlots = MAX_TUTOR_ATTACHMENTS - current.length;
    if (incoming.length > availableSlots) {
      setAttachmentError(
        `Only ${MAX_TUTOR_ATTACHMENTS} files can be attached per message. Extra files were skipped.`
      );
    }

    const candidates = incoming.slice(0, availableSlots);
    let runningBytes = current.reduce((sum, item) => sum + item.file.size, 0);
    const nextItems: PendingAttachment[] = [];

    for (const rawFile of candidates) {
      if (!isSupportedClientExtensionOrMime(rawFile.name, rawFile.type)) {
        setAttachmentError(
          `Unsupported file "${sanitizeAttachmentFilename(rawFile.name)}". Upload PNG, JPG, WebP, PDF, Word (.docx), .txt, or .md.`
        );
        continue;
      }

      const processedFile = rawFile.type.startsWith("image/")
        ? await compressImageForUpload(rawFile)
        : rawFile;

      if (processedFile.size === 0) {
        setAttachmentError(
          `File "${sanitizeAttachmentFilename(rawFile.name)}" is empty.`
        );
        continue;
      }

      if (runningBytes + processedFile.size > MAX_TUTOR_ATTACHMENTS_BYTES) {
        setAttachmentError(
          "Combined attachment size exceeds the 3.5 MB limit. Try fewer or smaller files."
        );
        continue;
      }

      runningBytes += processedFile.size;
      const kind = inferClientAttachmentKind(processedFile.name, processedFile.type);
      const previewUrl =
        kind === "image" ? URL.createObjectURL(processedFile) : undefined;
      nextItems.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        file: processedFile,
        meta: {
          name: sanitizeAttachmentFilename(processedFile.name),
          mimeType: processedFile.type || "application/octet-stream",
          kind,
          size: processedFile.size,
        },
        previewUrl,
      });
    }

    if (nextItems.length > 0) {
      setPendingAttachments((prev) => [...prev, ...nextItems]);
    }
  }, []);

  const handleRemoveAttachment = useCallback((id: string) => {
    setPendingAttachments((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target?.previewUrl) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((item) => item.id !== id);
    });
    setAttachmentError(null);
    setAttachmentNotice(null);
  }, []);

  const handleImportFromDrive = useCallback(async () => {
    setIsAttachMenuOpen(false);
    setAttachmentError(null);
    setAttachmentNotice(null);

    const remainingSlots = MAX_TUTOR_ATTACHMENTS - pendingAttachmentsRef.current.length;
    if (remainingSlots <= 0) {
      setAttachmentError(
        `You can attach up to ${MAX_TUTOR_ATTACHMENTS} files per message.`
      );
      return;
    }

    setIsImportingDrive(true);
    try {
      const result = await pickAndDownloadFromGoogleDrive(remainingSlots);
      if (result.cancelled) {
        return;
      }
      if (result.files.length > 0) {
        await handleAddFiles(result.files);
      }
      if (result.warnings.length > 0) {
        setAttachmentNotice(result.warnings.join(" "));
      }
      if (result.errors.length > 0) {
        setAttachmentError(result.errors.join(" "));
      }
    } finally {
      setIsImportingDrive(false);
    }
  }, [handleAddFiles]);

  const handlePaste = useCallback(
    (event: React.ClipboardEvent<HTMLInputElement>) => {
      const items = event.clipboardData?.items;
      if (!items) return;
      const imageFiles: File[] = [];
      for (const item of Array.from(items)) {
        if (item.kind === "file" && item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            const ext = file.type === "image/webp" ? "webp" : file.type === "image/png" ? "png" : "jpg";
            const namedFile =
              file.name && file.name !== "image.png"
                ? file
                : new File([file], `pasted-image-${Date.now()}.${ext}`, {
                    type: file.type,
                  });
            imageFiles.push(namedFile);
          }
        }
      }
      if (imageFiles.length > 0) {
        event.preventDefault();
        void handleAddFiles(imageFiles);
      }
    },
    [handleAddFiles]
  );

  const handleNewChat = () => {
    cancelInFlightRequest();
    resetRenameState();
    clearPendingAttachments();
    persistActiveSessionId(null);
    setActiveSessionTitle(null);
    setMessages([createGreetingMessage(true)]);
    setErrorMsg(null);
    setLockedModelPrompt(null);
    setIsHistoryOpen(false);
  };

  const handleStartRename = (session: TutorSessionSummaryDTO) => {
    if (renamingSessionId) return;
    setEditingSessionId(session.id);
    setEditingTitle(session.title);
    setRenameError(null);
  };

  const handleSaveRename = async (session: TutorSessionSummaryDTO) => {
    if (renamingSessionId === session.id) return;

    const normalized = editingTitle.replace(/\s+/g, " ").trim();
    if (normalized.length === 0) {
      setRenameError("Chat title cannot be empty.");
      return;
    }
    if (normalized.length > 80) {
      setRenameError("Chat title cannot exceed 80 characters.");
      return;
    }
    if (normalized === session.title) {
      resetRenameState();
      return;
    }

    setRenamingSessionId(session.id);
    setRenameError(null);
    try {
      const res = await fetch(`/api/ai/tutor/sessions/${encodeURIComponent(session.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: normalized }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.session) {
        const message =
          res.status === 400 && typeof data?.error === "string"
            ? data.error
            : "Unable to rename chat right now. Please try again.";
        setRenameError(message);
        return;
      }

      const nextTitle = data.session.title || normalized;
      const nextUpdatedAt = data.session.updatedAt || session.updatedAt;
      setSessions((prev) =>
        prev.map((item) =>
          item.id === session.id
            ? { ...item, title: nextTitle, updatedAt: nextUpdatedAt }
            : item
        )
      );
      if (activeSessionId === session.id) {
        setActiveSessionTitle(nextTitle);
      }
      resetRenameState();
    } catch {
      setRenameError("Unable to rename chat right now. Please try again.");
    } finally {
      setRenamingSessionId(null);
    }
  };

  const handleDeleteSession = async (sessionId: string) => {
    resetRenameState();
    setDeletingSessionId(sessionId);
    try {
      const res = await fetch(`/api/ai/tutor/sessions/${encodeURIComponent(sessionId)}`, {
        method: "DELETE",
      });
      if (!res.ok) return;

      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      if (activeSessionId === sessionId) {
        persistActiveSessionId(null);
        setActiveSessionTitle(null);
        setMessages([createGreetingMessage(true)]);
      }
    } finally {
      setDeletingSessionId(null);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const hasFiles = pendingAttachments.length > 0;
    if ((!input.trim() && !hasFiles) || loading) return;

    // Client-side entitlement check before request
    if (!isModelAuthorized) {
      setErrorMsg(
        `Model '${currentModel.displayName}' requires a ${currentModel.requiredTier} plan. Upgrade to unlock.`
      );
      return;
    }

    if (isCreditExhausted) {
      setErrorMsg(
        `You don't have enough AI credits (${remainingCredits} remaining, ${requiredCredits} required). Upgrade for more credits.`
      );
      return;
    }

    const rawInputText = input.trim();
    const userText = rawInputText || DEFAULT_ATTACHMENT_PROMPT;
    const attachmentsToSend = pendingAttachments;
    const attachmentMeta = attachmentsToSend.map((item) => item.meta);

    setInput("");
    setPendingAttachments([]);
    setAttachmentError(null);
    setErrorMsg(null);
    setLockedModelPrompt(null);

    const newMsg: Message = {
      sender: "user",
      text: userText,
      ...(attachmentMeta.length > 0 ? { attachments: attachmentMeta } : {}),
      time: formatTimeLabel(),
    };

    setMessages((prev) => [...prev, newMsg]);
    setLoading(true);

    const requestSeq = ++sendSeqRef.current;
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const controller = new AbortController();
    abortControllerRef.current = controller;

    // Normalize non-greeting messages so consecutive turns merge cleanly
    const rawApiMessages = nonGreetingMessages
      .concat(newMsg)
      .map((m) => ({
        role: m.sender === "user" ? ("user" as const) : ("assistant" as const),
        content: m.text,
      }));

    const apiMessages: Array<{ role: "user" | "assistant"; content: string }> = [];
    for (const msg of rawApiMessages) {
      if (!msg.content || !msg.content.trim()) continue;
      const prev = apiMessages[apiMessages.length - 1];
      if (prev && prev.role === msg.role) {
        prev.content = `${prev.content}\n\n${msg.content}`;
      } else {
        apiMessages.push({ ...msg });
      }
    }

    try {
      let res: Response;
      if (attachmentsToSend.length > 0) {
        const formData = new FormData();
        if (activeSessionId) formData.append("sessionId", activeSessionId);
        formData.append("messages", JSON.stringify(apiMessages));
        formData.append("message", userText);
        if (selectedSubjectId) formData.append("subjectId", selectedSubjectId);
        if (selectedTopicId) formData.append("topicId", selectedTopicId);
        if (activeSubject?.name) formData.append("subjectName", activeSubject.name);
        if (activeTopic?.name) formData.append("topicName", activeTopic.name);
        formData.append("mode", mode);
        formData.append("modelId", currentModel.id);
        for (const item of attachmentsToSend) {
          formData.append("files", item.file, item.meta.name);
        }

        res = await fetch("/api/ai/tutor", {
          method: "POST",
          signal: controller.signal,
          body: formData,
        });
      } else {
        res = await fetch("/api/ai/tutor", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            sessionId: activeSessionId || undefined,
            messages: apiMessages,
            subjectId: selectedSubjectId || undefined,
            topicId: selectedTopicId || undefined,
            subjectName: activeSubject?.name,
            topicName: activeTopic?.name,
            mode,
            modelId: currentModel.id,
          }),
        });
      }

      if (requestSeq !== sendSeqRef.current || controller.signal.aborted) {
        revokePreviewUrls(attachmentsToSend);
        return;
      }

      const data = await res.json();
      if (requestSeq !== sendSeqRef.current || controller.signal.aborted) {
        revokePreviewUrls(attachmentsToSend);
        return;
      }

      if (!res.ok) {
        // Roll back the optimistic message and restore composer + attachments so student doesn't re-pick files
        setMessages((prev) => prev.slice(0, -1));
        setInput(rawInputText);
        setPendingAttachments(attachmentsToSend);

        if (
          (res.status === 400 ||
            res.status === 403 ||
            res.status === 413 ||
            res.status === 503) &&
          typeof data.error === "string" &&
          data.error.trim() &&
          !TECHNICAL_ERROR_PATTERN.test(data.error)
        ) {
          setErrorMsg(data.error);
        } else {
          setErrorMsg(
            "We are under heavy usage. Please try again shortly or upgrade for priority access."
          );
        }
        return;
      }

      revokePreviewUrls(attachmentsToSend);

      const isBlockedBlankChat = Boolean(data.guardrailTriggered) && !data.sessionId;
      setMessages((prev) => {
        const updatedPrev = isBlockedBlankChat
          ? prev.map((msg, idx) =>
              idx === prev.length - 1 ? { ...msg, excludeFromContext: true } : msg
            )
          : prev;
        return [
          ...updatedPrev,
          {
            sender: "tutor",
            text: data.reply,
            time: formatTimeLabel(),
            ...(isBlockedBlankChat ? { excludeFromContext: true } : {}),
          },
        ];
      });

      if (data.sessionId) {
        persistActiveSessionId(data.sessionId);
        const titleFallback =
          !rawInputText && attachmentMeta[0]?.name
            ? attachmentMeta[0].name
            : userText.slice(0, 60);
        const nextTitle = data.sessionTitle || activeSessionTitle || titleFallback;
        setActiveSessionTitle(nextTitle);
        const nowIso = new Date().toISOString();
        setSessions((prev) => {
          const existing = prev.find((s) => s.id === data.sessionId);
          const updatedEntry: TutorSessionSummaryDTO = {
            id: data.sessionId,
            title: data.sessionTitle || existing?.title || titleFallback,
            subjectId: selectedSubjectId || null,
            topicId: selectedTopicId || null,
            modelId: resolveCanonicalModelId(currentModel.id),
            depth: mode,
            updatedAt: nowIso,
            messageCount: (existing?.messageCount ?? 0) + 2,
          };
          return [updatedEntry, ...prev.filter((s) => s.id !== data.sessionId)];
        });
      }

      if (data.creditsCharged !== 0) {
        refreshSubscription();
      }
    } catch (err: unknown) {
      if (
        controller.signal.aborted ||
        requestSeq !== sendSeqRef.current ||
        (err instanceof DOMException && err.name === "AbortError")
      ) {
        revokePreviewUrls(attachmentsToSend);
        return;
      }
      setMessages((prev) => prev.slice(0, -1));
      setInput(rawInputText);
      setPendingAttachments(attachmentsToSend);
      setErrorMsg(
        "We are under heavy usage. Please try again shortly or upgrade for priority access."
      );
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      if (requestSeq === sendSeqRef.current) {
        setLoading(false);
      }
    }
  };

  return (
    <div className="flex flex-col min-h-[calc(100dvh-6rem)] lg:h-[calc(100dvh-6rem)]">
      <PageHeader
        title="AI Study Tutor"
        description="Interactive context-aware academic assistant tailored to your explanation depth."
        className="mb-4"
      >
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => setIsHistoryOpen(true)}
          className="gap-1.5"
        >
          <History className="w-4 h-4" />
          <span>History</span>
          {sessions.length > 0 && (
            <span className="ml-0.5 rounded-full bg-primary/15 px-1.5 py-0.5 text-[10px] font-bold text-primary">
              {sessions.length}
            </span>
          )}
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={handleNewChat}
          className="gap-1.5"
        >
          <Plus className="w-4 h-4" />
          <span>New Chat</span>
        </Button>
      </PageHeader>

      {/* Controls & Credit Bar */}
      <Card className="p-4 mb-4 flex flex-wrap gap-4 items-center justify-between bg-card border-border">
        <div className="flex flex-wrap gap-4 items-center flex-1">
          {/* AI Model Selector */}
          <div ref={modelDropdownRef} className="w-full sm:w-auto sm:min-w-[180px] relative">
            <label className="text-label-sm text-muted-foreground block mb-1 font-semibold">
              AI MODEL
            </label>
            <button
              type="button"
              aria-haspopup="listbox"
              aria-expanded={isModelMenuOpen}
              onClick={() => setIsModelMenuOpen((prev) => !prev)}
              className="w-full bg-background border border-border rounded-lg px-3 py-1.5 text-label-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary font-semibold flex items-center justify-between gap-2 hover:border-primary/50 transition-colors"
            >
              <span className="truncate">{currentModel.displayName}</span>
              <AppIcon name={isModelMenuOpen ? "expand_less" : "expand_more"} className="text-base text-muted-foreground shrink-0" />
            </button>

            {isModelMenuOpen && (
              <div
                role="listbox"
                aria-label="AI Model"
                className="absolute left-0 right-0 z-50 mt-1 bg-card border border-border rounded-lg shadow-xl py-1 overflow-hidden w-full sm:min-w-[200px]"
              >
                {availableModels.map((m) => {
                  const isAuth =
                    typeof m.isAuthorized === "boolean"
                      ? m.isAuthorized
                      : isTierAuthorized(
                          (subscription?.tier || "FREE") as SubscriptionTier,
                          m.requiredTier,
                          subscription?.isAdmin
                        );
                  const isSelected = m.id === currentModel.id;

                  return (
                    <button
                      key={m.id}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => handleSelectModel(m, isAuth)}
                      className={`w-full text-left px-3 py-2 text-body-sm flex items-center justify-between gap-2 transition-colors ${
                        isSelected
                          ? "bg-primary/10 text-primary font-semibold"
                          : isAuth
                          ? "text-foreground hover:bg-surface-1"
                          : "text-muted-foreground hover:bg-surface-1/70"
                      }`}
                    >
                      <span className="truncate">{m.displayName}</span>
                      {!isAuth ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-surface-2 border border-border text-muted-foreground shrink-0">
                          <AppIcon name="lock" className="text-[12px]" />
                          <span>{TIER_LABELS[m.requiredTier]}</span>
                        </span>
                      ) : isSelected ? (
                        <AppIcon name="check" className="text-sm text-primary shrink-0" />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Subject Selector */}
          <div>
            <label className="text-label-sm text-muted-foreground block mb-1">SUBJECT</label>
            <select
              value={selectedSubjectId}
              onChange={(e) => {
                setSelectedSubjectId(e.target.value);
                setSelectedTopicId("");
              }}
              className="bg-background border border-border rounded-lg px-3 py-1.5 text-label-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
            >
              <option value="">All Subjects</option>
              {initialSubjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          {/* Topic Selector */}
          <div>
            <label className="text-label-sm text-muted-foreground block mb-1">TOPIC</label>
            <select
              value={selectedTopicId}
              onChange={(e) => setSelectedTopicId(e.target.value)}
              disabled={!selectedSubjectId}
              className="bg-background border border-border rounded-lg px-3 py-1.5 text-label-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-50"
            >
              <option value="">All Topics</option>
              {activeTopics.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Right Side: Credit Status & Explanation Depth */}
        <div className="flex flex-wrap gap-4 items-center">
          {/* Credit Indicator Pill */}
          <div className="flex flex-col items-end">
            <span className="text-label-sm text-muted-foreground block mb-1 font-semibold">
              AI CREDITS
            </span>
            <div className="flex items-center gap-2 bg-surface-1 border border-border px-3 py-1 rounded-lg">
              <AppIcon name="bolt" className="text-primary text-base" />
              <span className="text-xs font-bold text-foreground">
                {subscription?.isAdmin ? "Unlimited" : `${remainingCredits} / ${totalAllowedCredits}`}
              </span>
              <span className="text-[10px] bg-primary/10 text-primary font-bold px-1.5 py-0.5 rounded uppercase">
                {subscription?.tier || "FREE"}
              </span>
            </div>
          </div>

          {/* Explanation Mode Selector */}
          <div>
            <label className="text-label-sm text-muted-foreground block mb-1 font-semibold">
              EXPLANATION DEPTH
            </label>
            <div className="flex bg-surface-1 p-1 rounded-lg border border-border">
              {(["beginner", "intermediate", "advanced"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors capitalize ${
                    mode === m
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
        </div>
      </Card>

      {/* Locked Model Upgrade Prompt Banner */}
      {lockedModelPrompt && (
        <Card className="p-3 mb-4 border-amber-500/30 bg-amber-500/10 text-foreground text-body-sm flex flex-wrap justify-between items-center gap-3 shrink-0">
          <div className="flex items-center gap-2">
            <AppIcon name="lock" className="text-lg text-amber-500" />
            <span>
              <strong>{lockedModelPrompt.displayName}</strong> requires the{" "}
              <strong>{TIER_LABELS[lockedModelPrompt.requiredTier]}</strong> plan. Upgrade to unlock it.
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/pricing"
              className="px-3 py-1 bg-primary text-primary-foreground text-xs font-bold rounded-lg hover:opacity-90 transition-opacity"
            >
              Upgrade to {TIER_LABELS[lockedModelPrompt.requiredTier]}
            </Link>
            <button
              type="button"
              onClick={() => setLockedModelPrompt(null)}
              className="text-xs underline hover:no-underline text-muted-foreground ml-2"
            >
              Dismiss
            </button>
          </div>
        </Card>
      )}

      {/* Model Authorization / Limit / Error Banner */}
      {(!isModelAuthorized || isCreditExhausted || errorMsg) && (
        <Card className="p-3 mb-4 border-destructive/30 bg-destructive/10 text-destructive text-body-sm flex flex-wrap justify-between items-center gap-3 shrink-0">
          <div className="flex items-center gap-2">
            <AppIcon name="warning" className="text-lg" />
            <span>
              {!isModelAuthorized
                ? `Model '${currentModel.displayName}' requires a ${currentModel.requiredTier} subscription plan.`
                : isCreditExhausted
                ? remainingCredits <= 0
                  ? `You've used all your ${subscription?.tier || "Free"} AI credits.`
                  : `You need ${requiredCredits} credits for this request (${remainingCredits} remaining).`
                : errorMsg && TECHNICAL_ERROR_PATTERN.test(errorMsg)
                ? "We are under heavy usage. Please try again shortly or upgrade for priority access."
                : errorMsg ||
                  "We are under heavy usage. Please try again shortly or upgrade for priority access."}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {!isModelAuthorized || isCreditExhausted ? (
              <>
                <Link
                  href="/pricing"
                  className="px-3 py-1 bg-primary text-primary-foreground text-xs font-bold rounded-lg hover:opacity-90 transition-opacity"
                >
                  Upgrade Plan
                </Link>
                <Link
                  href="/pricing"
                  className="px-3 py-1 bg-surface-2 border border-border text-foreground text-xs font-bold rounded-lg hover:bg-surface-3 transition-colors"
                >
                  Buy Credits
                </Link>
              </>
            ) : (
              <>
                <Link
                  href="/pricing"
                  className="px-3 py-1 bg-primary text-primary-foreground text-xs font-bold rounded-lg hover:opacity-90 transition-opacity"
                >
                  Upgrade
                </Link>
                {errorMsg && (
                  <button
                    type="button"
                    onClick={() => setErrorMsg(null)}
                    className="text-xs underline hover:no-underline text-muted-foreground ml-2"
                  >
                    Dismiss
                  </button>
                )}
              </>
            )}
            {(!isModelAuthorized || isCreditExhausted) && errorMsg && (
              <button
                type="button"
                onClick={() => setErrorMsg(null)}
                className="text-xs underline hover:no-underline text-muted-foreground ml-2"
              >
                Dismiss
              </button>
            )}
          </div>
        </Card>
      )}

      {/* Chat Messages Stream & Drag-and-Drop Composer */}
      <div
        className="relative flex-1 min-h-0 flex flex-col"
        onDragEnter={(e) => {
          e.preventDefault();
          e.stopPropagation();
          dragDepthRef.current += 1;
          if (e.dataTransfer?.types?.includes("Files")) {
            setIsDraggingOver(true);
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          e.stopPropagation();
          dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
          if (dragDepthRef.current === 0) {
            setIsDraggingOver(false);
          }
        }}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          dragDepthRef.current = 0;
          setIsDraggingOver(false);
          if (e.dataTransfer?.files?.length) {
            void handleAddFiles(e.dataTransfer.files);
          }
        }}
      >
        {isDraggingOver && (
          <div className="pointer-events-none absolute inset-0 z-30 rounded-2xl border-2 border-dashed border-primary bg-background/80 backdrop-blur-sm flex items-center justify-center p-6">
            <div className="flex flex-col items-center gap-2 text-center">
              <Paperclip className="w-8 h-8 text-primary" />
              <p className="text-body-sm font-semibold text-foreground">
                Drop images, PDFs, Word (.docx), or text files to attach
              </p>
              <p className="text-xs text-muted-foreground">
                Up to {MAX_TUTOR_ATTACHMENTS} files · max 3.5 MB combined
              </p>
            </div>
          </div>
        )}

        <Card className="flex-1 min-h-[320px] p-4 mb-3 overflow-y-auto flex flex-col gap-4 bg-background border-border">
          {messages.map((m, idx) => {
            const ttsKey = `${activeSessionId || "draft"}:${idx}:${m.text.length}:${m.text.slice(0, 24)}`;
            const isTtsActive = ttsState.activeKey === ttsKey;
            const isTtsLoading = isTtsActive && ttsState.state === "loading";
            const isTtsPlaying = isTtsActive && ttsState.state === "playing";
            const isTtsPaused = isTtsActive && ttsState.state === "paused";

            return (
              <div
                key={idx}
                className={`flex gap-3 max-w-[85%] sm:max-w-[80%] ${
                  m.sender === "user" ? "ml-auto flex-row-reverse" : "mr-auto"
                }`}
              >
                {m.sender === "user" ? (
                  <div className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 bg-primary text-primary-foreground">
                    <AppIcon name="person" className="text-sm" />
                  </div>
                ) : (
                  <BrandLogo size={20} boxed />
                )}

                <div className="min-w-0">
                  <div
                    className={`p-3.5 rounded-2xl text-body-sm leading-relaxed ${
                      m.sender === "user"
                        ? "bg-primary text-primary-foreground rounded-tr-none whitespace-pre-wrap"
                        : "bg-card border border-border text-foreground rounded-tl-none"
                    }`}
                  >
                    {m.sender === "user" && m.attachments && m.attachments.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mb-2">
                        {m.attachments.map((att, attIdx) => (
                          <span
                            key={`${att.name}-${attIdx}`}
                            className="inline-flex items-center gap-1.5 rounded-md bg-white/15 border border-white/20 px-2 py-0.5 text-[11px] font-medium text-primary-foreground max-w-[200px]"
                            title={att.name}
                          >
                            {renderAttachmentIcon(att.kind, "w-3 h-3 shrink-0")}
                            <span className="truncate">{att.name}</span>
                          </span>
                        ))}
                      </div>
                    )}
                    {m.sender === "tutor" ? (
                      <TutorMarkdown content={m.text} />
                    ) : (
                      m.text
                    )}
                  </div>

                  <div className="mt-1 px-1 flex flex-wrap items-center gap-1.5">
                    {m.time ? (
                      <span className="text-[10px] text-muted-foreground">
                        {m.time}
                      </span>
                    ) : null}

                    {m.sender === "tutor" && m.text.trim() && (
                      <div className="flex items-center gap-1 flex-wrap">
                        {isTtsLoading ? (
                          <button
                            type="button"
                            onClick={() => ttsManagerRef.current?.stop()}
                            aria-label="Cancel voice generation"
                            className="inline-flex items-center gap-1 rounded-md border border-border/70 bg-surface-1 px-2 py-0.5 text-[11px] font-medium text-muted-foreground hover:text-foreground transition-colors"
                          >
                            <Loader2 className="w-3 h-3 animate-spin shrink-0" />
                            <span>Generating...</span>
                          </button>
                        ) : isTtsPlaying || isTtsPaused ? (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                void ttsManagerRef.current?.togglePlayPause(ttsKey, m.text)
                              }
                              aria-label={isTtsPlaying ? "Pause narration" : "Resume narration"}
                              className="inline-flex items-center gap-1 rounded-md border border-primary/40 bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary hover:bg-primary/15 transition-colors"
                            >
                              {isTtsPlaying ? (
                                <>
                                  <Pause className="w-3 h-3 shrink-0" />
                                  <span>Pause</span>
                                </>
                              ) : (
                                <>
                                  <Play className="w-3 h-3 shrink-0" />
                                  <span>Resume</span>
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => ttsManagerRef.current?.stop()}
                              aria-label="Stop narration"
                              title="Stop"
                              className="inline-flex items-center justify-center rounded-md border border-border/70 bg-surface-1 p-1 text-muted-foreground hover:text-foreground transition-colors"
                            >
                              <Square className="w-2.5 h-2.5 fill-current" />
                            </button>
                            <button
                              type="button"
                              onClick={() => ttsManagerRef.current?.cycleSpeed()}
                              aria-label={`Change playback speed (currently ${ttsState.rate}x)`}
                              title="Cycle playback speed"
                              className="inline-flex items-center rounded-md border border-border/70 bg-surface-1 px-1.5 py-0.5 text-[10px] font-semibold text-foreground hover:border-primary/50 transition-colors"
                            >
                              {ttsState.rate}x
                            </button>
                            {ttsState.source === "browser" && (
                              <span
                                title="Using your browser's built-in voice"
                                className="text-[10px] text-muted-foreground ml-0.5"
                              >
                                Browser voice
                              </span>
                            )}
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              void ttsManagerRef.current?.togglePlayPause(ttsKey, m.text)
                            }
                            aria-label="Listen to response"
                            className="inline-flex items-center gap-1 rounded-md border border-transparent hover:border-border/70 hover:bg-surface-1 px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground hover:text-foreground transition-colors"
                          >
                            <Volume2 className="w-3 h-3 shrink-0" />
                            <span>Listen</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {loading && (
            <div className="flex gap-3 max-w-[80%] mr-auto">
              <BrandLogo size={20} boxed className="animate-pulse" />
              <div className="p-3.5 rounded-2xl bg-card border border-border text-muted-foreground text-body-sm flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-primary animate-ping" />
                Tutor is formulating response using {currentModel.displayName}...
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </Card>

        {/* Inline Google Drive Import Status */}
        {isImportingDrive && (
          <div
            role="status"
            className="mb-2 px-3 py-2 rounded-lg border border-primary/30 bg-primary/10 text-primary text-xs flex items-center gap-2 shrink-0"
          >
            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
            <span>Importing from Drive...</span>
          </div>
        )}

        {/* Non-fatal Attachment Notice (e.g., Slides PDF -> text fallback) */}
        {attachmentNotice && (
          <div
            role="status"
            className="mb-2 px-3 py-2 rounded-lg border border-amber-500/30 bg-amber-500/10 text-foreground text-xs flex items-center justify-between gap-2 shrink-0"
          >
            <span className="min-w-0">{attachmentNotice}</span>
            <button
              type="button"
              onClick={() => setAttachmentNotice(null)}
              aria-label="Dismiss attachment notice"
              className="shrink-0 p-0.5 rounded hover:bg-amber-500/20 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Inline Attachment Validation Error */}
        {attachmentError && (
          <div
            role="alert"
            className="mb-2 px-3 py-2 rounded-lg border border-destructive/30 bg-destructive/10 text-destructive text-xs flex items-center justify-between gap-2 shrink-0"
          >
            <span className="min-w-0">{attachmentError}</span>
            <button
              type="button"
              onClick={() => setAttachmentError(null)}
              aria-label="Dismiss attachment error"
              className="shrink-0 p-0.5 rounded hover:bg-destructive/20 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Attachment Preview Chips */}
        {pendingAttachments.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-2 shrink-0">
            {pendingAttachments.map((item) => (
              <div
                key={item.id}
                className="flex items-center gap-2 rounded-xl border border-border bg-card px-2.5 py-1.5 text-xs text-foreground max-w-[240px] shadow-sm"
              >
                {item.meta.kind === "image" && item.previewUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.previewUrl}
                    alt={item.meta.name}
                    className="w-8 h-8 rounded-md object-cover border border-border/60 shrink-0"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-md bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    {renderAttachmentIcon(item.meta.kind, "w-4 h-4")}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="font-medium truncate" title={item.meta.name}>
                    {item.meta.name}
                  </p>
                  {item.meta.size ? (
                    <p className="text-[10px] text-muted-foreground">
                      {formatFileSize(item.meta.size)}
                    </p>
                  ) : null}
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveAttachment(item.id)}
                  aria-label={`Remove ${item.meta.name}`}
                  className="p-1 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Input Form */}
        <form onSubmit={handleSend} className="flex gap-2 shrink-0 items-center">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept={ATTACHMENT_ACCEPT_ATTR}
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) {
                void handleAddFiles(e.target.files);
              }
              e.target.value = "";
            }}
          />
          <div ref={attachMenuRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => {
                if (drivePickerEnabled) {
                  setIsAttachMenuOpen((prev) => !prev);
                } else {
                  fileInputRef.current?.click();
                }
              }}
              aria-haspopup={drivePickerEnabled ? "menu" : undefined}
              aria-expanded={drivePickerEnabled ? isAttachMenuOpen : undefined}
              disabled={
                loading ||
                isImportingDrive ||
                !isModelAuthorized ||
                isCreditExhausted ||
                pendingAttachments.length >= MAX_TUTOR_ATTACHMENTS
              }
              aria-label="Attach study files"
              title="Attach images, PDFs, Word (.docx), or text files (max 3 files, 3.5 MB)"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl border border-border bg-card text-muted-foreground hover:text-foreground hover:border-primary/50 hover:bg-surface-1 transition-colors disabled:opacity-50 shrink-0"
            >
              {isImportingDrive ? (
                <Loader2 className="w-4 h-4 animate-spin text-primary" />
              ) : (
                <Paperclip className="w-4 h-4" />
              )}
            </button>

            {drivePickerEnabled && isAttachMenuOpen && (
              <div
                role="menu"
                aria-label="Attach options"
                className="absolute bottom-full left-0 mb-2 z-40 w-56 rounded-xl border border-border bg-card shadow-xl py-1 overflow-hidden"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setIsAttachMenuOpen(false);
                    fileInputRef.current?.click();
                  }}
                  className="w-full px-3 py-2.5 text-left text-body-sm text-foreground hover:bg-surface-1 flex items-center gap-2.5 transition-colors"
                >
                  <Upload className="w-4 h-4 text-muted-foreground shrink-0" />
                  <span>Upload from device</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => void handleImportFromDrive()}
                  className="w-full px-3 py-2.5 text-left text-body-sm text-foreground hover:bg-surface-1 flex items-center gap-2.5 transition-colors"
                >
                  <svg
                    viewBox="0 0 87.3 78"
                    aria-hidden="true"
                    className="w-4 h-4 shrink-0"
                  >
                    <path
                      d="m6.6 66.85 3.85 6.65c.8 1.4 1.95 2.5 3.3 3.3l13.75-23.8h-27.5c0 1.55.4 3.1 1.2 4.5z"
                      fill="#0066da"
                    />
                    <path
                      d="m43.65 25-13.75-23.8c-1.35.8-2.5 1.9-3.3 3.3l-25.4 44a9.06 9.06 0 0 0 -1.2 4.5h27.5z"
                      fill="#00ac47"
                    />
                    <path
                      d="m73.55 76.8c1.35-.8 2.5-1.9 3.3-3.3l1.6-2.75 7.65-13.25c.8-1.4 1.2-2.95 1.2-4.5h-27.502l5.852 11.5z"
                      fill="#ea4335"
                    />
                    <path
                      d="m43.65 25 13.75-23.8c-1.35-.8-2.9-1.2-4.5-1.2h-18.5c-1.6 0-3.15.45-4.5 1.2z"
                      fill="#00832d"
                    />
                    <path
                      d="m59.8 53h-32.3l-13.75 23.8c1.35.8 2.9 1.2 4.5 1.2h50.8c1.6 0 3.15-.45 4.5-1.2z"
                      fill="#2684fc"
                    />
                    <path
                      d="m73.4 26.5-12.7-22c-.8-1.4-1.95-2.5-3.3-3.3l-13.75 23.8 16.15 28h27.45c0-1.55-.4-3.1-1.2-4.5z"
                      fill="#ffba00"
                    />
                  </svg>
                  <span>Import from Google Drive</span>
                </button>
              </div>
            )}
          </div>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onPaste={handlePaste}
            placeholder={
              !isModelAuthorized
                ? `Select an authorized model or upgrade to ${currentModel.requiredTier}...`
                : isCreditExhausted
                ? "Insufficient credits for this depth/model. Adjust settings or upgrade..."
                : pendingAttachments.length > 0
                ? "Ask about your attached file (or press Send to analyze)..."
                : "Ask your study question, paste an image, or attach notes..."
            }
            disabled={!isModelAuthorized || isCreditExhausted}
            className="flex-1 min-w-0 bg-card border border-border rounded-xl px-4 py-3 text-body-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-50"
          />
          <Button
            type="submit"
            disabled={
              (!input.trim() && pendingAttachments.length === 0) ||
              loading ||
              !isModelAuthorized ||
              isCreditExhausted
            }
            className="px-4 sm:px-6 gap-2 shrink-0 min-h-[44px]"
          >
            <span>Send</span>
            <AppIcon name="send" className="text-sm" />
          </Button>
        </form>
      </div>

      {/* Slide-Over Chat History Drawer */}
      {isHistoryOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-[1px]"
            onClick={() => {
              resetRenameState();
              setIsHistoryOpen(false);
            }}
          />
          <aside
            role="dialog"
            aria-label="Tutor Chat History"
            className="relative z-10 w-full max-w-sm h-full bg-[#0d1117] border-l border-border shadow-2xl flex flex-col"
            style={{
              paddingRight: "env(safe-area-inset-right, 0px)",
            }}
          >
            <div className="px-4 pb-4 safe-drawer-top border-b border-border flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-primary" />
                <h3 className="text-label-md font-bold text-foreground">Chat History</h3>
              </div>
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={handleNewChat}
                  className="h-8 px-2.5 text-xs gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Chat</span>
                </Button>
                <button
                  type="button"
                  onClick={() => {
                    resetRenameState();
                    setIsHistoryOpen(false);
                  }}
                  aria-label="Close history drawer"
                  className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-surface-1 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3 safe-drawer-bottom space-y-2">
              {sessions.length === 0 ? (
                <div className="py-12 px-4 text-center space-y-2">
                  <MessageSquare className="w-8 h-8 text-muted-foreground mx-auto opacity-60" />
                  <p className="text-body-sm font-semibold text-foreground">
                    No saved study chats yet
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Your coursework discussions will be saved automatically so you can resume anytime.
                  </p>
                </div>
              ) : (
                sessions.map((session) => {
                  const isActive = session.id === activeSessionId;
                  const isEditing = editingSessionId === session.id;
                  const isSaving = renamingSessionId === session.id;
                  const isBusy =
                    loadingSessionId === session.id ||
                    deletingSessionId === session.id ||
                    isSaving;
                  return (
                    <div
                      key={session.id}
                      onClick={() => {
                        if (!isBusy && !isEditing) {
                          void loadSessionById(session.id, true);
                        }
                      }}
                      className={`group rounded-xl border p-3 transition-colors ${
                        isEditing ? "cursor-default" : "cursor-pointer"
                      } ${
                        isActive
                          ? "bg-primary/10 border-primary/50"
                          : "bg-card/40 border-border hover:bg-surface-1/70"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          {isEditing ? (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="flex items-center gap-1"
                            >
                              <input
                                ref={renameInputRef}
                                type="text"
                                value={editingTitle}
                                maxLength={80}
                                disabled={isSaving}
                                aria-label="Edit chat title"
                                onChange={(e) => {
                                  setEditingTitle(e.target.value);
                                  if (renameError) setRenameError(null);
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    void handleSaveRename(session);
                                  } else if (e.key === "Escape") {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    resetRenameState();
                                  }
                                }}
                                className="w-full min-w-0 bg-background border border-primary/60 rounded-md px-2 py-1 text-body-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-50"
                              />
                              <button
                                type="button"
                                disabled={isSaving}
                                aria-label="Save chat name"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void handleSaveRename(session);
                                }}
                                className="p-1.5 rounded-lg text-primary hover:bg-primary/15 transition-colors shrink-0 disabled:opacity-40"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={isSaving}
                                aria-label="Cancel rename"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  resetRenameState();
                                }}
                                className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-surface-1 transition-colors shrink-0 disabled:opacity-40"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <p className="text-body-sm font-semibold text-foreground truncate">
                              {session.title}
                            </p>
                          )}

                          <div className="flex items-center gap-2 mt-1 text-[11px] text-muted-foreground">
                            <span>{formatRelativeTime(session.updatedAt)}</span>
                            <span>·</span>
                            <span>
                              {session.messageCount}{" "}
                              {session.messageCount === 1 ? "message" : "messages"}
                            </span>
                          </div>

                          {isEditing && renameError && (
                            <p className="mt-1.5 text-[11px] text-destructive">
                              {renameError}
                            </p>
                          )}
                        </div>

                        {!isEditing && (
                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              disabled={Boolean(renamingSessionId) || deletingSessionId === session.id}
                              aria-label="Rename chat"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleStartRename(session);
                              }}
                              className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-surface-1 transition-colors disabled:opacity-40"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={deletingSessionId === session.id || Boolean(renamingSessionId)}
                              aria-label={`Delete chat ${session.title}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleDeleteSession(session.id);
                              }}
                              className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors disabled:opacity-40"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
