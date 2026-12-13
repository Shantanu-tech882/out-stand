"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useUserData } from "@/components/providers/user-data-provider";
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

export function TutorClient({
  initialSubjects,
  initialSubscription,
}: {
  initialSubjects: Subject[];
  initialSubscription: UserSubscription | null;
}) {
  const { subscription: sharedSub, models: sharedModels, refreshSubscription } = useUserData();
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>("");
  const [selectedTopicId, setSelectedTopicId] = useState<string>("");
  const [mode, setMode] = useState<"beginner" | "intermediate" | "advanced">("intermediate");
  const [selectedModelId, setSelectedModelId] = useState<string>("fast");
  const [isModelMenuOpen, setIsModelMenuOpen] = useState(false);
  const [lockedModelPrompt, setLockedModelPrompt] = useState<AIModelDefinition | null>(null);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const modelDropdownRef = useRef<HTMLDivElement>(null);

  const subscription = (sharedSub as unknown as UserSubscription) || initialSubscription;
  const availableModels: AIModelDefinition[] =
    sharedModels.length > 0 ? sharedModels : DEFAULT_AI_MODELS;

  const [messages, setMessages] = useState<Message[]>([
    {
      sender: "tutor",
      text: "Hello! I'm your AI Study Tutor. Select an AI model, subject, and topic, choose your preferred explanation depth, and ask me anything about your coursework!",
      time: "",
    },
  ]);

  useEffect(() => {
    // Set initial greeting timestamp client-side to prevent SSR timezone/locale hydration mismatches
    setMessages((prev) =>
      prev.map((msg, idx) =>
        idx === 0 && !msg.time
          ? {
              ...msg,
              time: new Date().toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              }),
            }
          : msg
      )
    );
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        modelDropdownRef.current &&
        !modelDropdownRef.current.contains(event.target as Node)
      ) {
        setIsModelMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsModelMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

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

  const estimatedContextLength = computeTutorContextLength({
    messages: [
      ...messages.map((m) => ({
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

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || loading) return;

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

    const userText = input.trim();
    setInput("");
    setErrorMsg(null);
    setLockedModelPrompt(null);

    const newMsg: Message = {
      sender: "user",
      text: userText,
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    setMessages((prev) => [...prev, newMsg]);
    setLoading(true);

    // Normalize messages so consecutive user turns are merged before sending
    const rawApiMessages = messages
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
      const res = await fetch("/api/ai/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: apiMessages,
          subjectName: activeSubject?.name,
          topicName: activeTopic?.name,
          mode,
          modelId: currentModel.id,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        // Roll back the optimistic message so history is not corrupted with consecutive user messages
        setMessages((prev) => prev.slice(0, -1));
        setInput(userText);

        if (
          res.status === 403 &&
          data.error &&
          !data.error.includes("NVIDIA") &&
          !data.error.includes("API status")
        ) {
          setErrorMsg(data.error);
        } else {
          setErrorMsg(
            "We are under heavy usage. Please try again shortly or upgrade for priority access."
          );
        }
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          sender: "tutor",
          text: data.reply,
          time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        },
      ]);

      // Refresh credit count after success
      refreshSubscription();
    } catch {
      // Roll back the optimistic message and restore input
      setMessages((prev) => prev.slice(0, -1));
      setInput(userText);
      setErrorMsg(
        "We are under heavy usage. Please try again shortly or upgrade for priority access."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-6rem)]">
      <PageHeader
        title="AI Study Tutor"
        description="Interactive context-aware academic assistant tailored to your explanation depth."
      />

      {/* Controls & Credit Bar */}
      <Card className="p-4 mb-4 flex flex-wrap gap-4 items-center justify-between bg-card border-border">
        <div className="flex flex-wrap gap-4 items-center flex-1">
          {/* AI Model Selector */}
          <div ref={modelDropdownRef} className="min-w-[180px] relative">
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
              <span className="material-symbols-outlined text-base text-muted-foreground shrink-0">
                {isModelMenuOpen ? "expand_less" : "expand_more"}
              </span>
            </button>

            {isModelMenuOpen && (
              <div
                role="listbox"
                aria-label="AI Model"
                className="absolute left-0 right-0 z-50 mt-1 bg-card border border-border rounded-lg shadow-xl py-1 overflow-hidden min-w-[200px]"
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
                          <span className="material-symbols-outlined text-[12px]">lock</span>
                          <span>{TIER_LABELS[m.requiredTier]}</span>
                        </span>
                      ) : isSelected ? (
                        <span className="material-symbols-outlined text-sm text-primary shrink-0">
                          check
                        </span>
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
              <span className="material-symbols-outlined text-primary text-base">bolt</span>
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
            <span className="material-symbols-outlined text-lg text-amber-500">lock</span>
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
            <span className="material-symbols-outlined text-lg">warning</span>
            <span>
              {!isModelAuthorized
                ? `Model '${currentModel.displayName}' requires a ${currentModel.requiredTier} subscription plan.`
                : isCreditExhausted
                ? remainingCredits <= 0
                  ? `You've used all your ${subscription?.tier || "Free"} AI credits.`
                  : `You need ${requiredCredits} credits for this request (${remainingCredits} remaining).`
                : errorMsg?.includes("NVIDIA") ||
                  errorMsg?.includes("API status") ||
                  errorMsg?.includes("Failed") ||
                  errorMsg?.includes("heavy usage") ||
                  errorMsg?.includes("HTTP") ||
                  errorMsg?.includes("Error")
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

      {/* Chat Messages Stream */}
      <Card className="flex-1 p-4 mb-4 overflow-y-auto flex flex-col gap-4 bg-background border-border">
        {messages.map((m, idx) => (
          <div
            key={idx}
            className={`flex gap-3 max-w-[80%] ${
              m.sender === "user" ? "ml-auto flex-row-reverse" : "mr-auto"
            }`}
          >
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                m.sender === "user"
                  ? "bg-primary text-primary-foreground"
                  : "bg-surface-1 border border-border text-foreground"
              }`}
            >
              <span className="material-symbols-outlined text-sm">
                {m.sender === "user" ? "person" : "psychology"}
              </span>
            </div>

            <div>
              <div
                className={`p-3.5 rounded-2xl text-body-sm leading-relaxed whitespace-pre-wrap ${
                  m.sender === "user"
                    ? "bg-primary text-primary-foreground rounded-tr-none"
                    : "bg-card border border-border text-foreground rounded-tl-none"
                }`}
              >
                {m.text}
              </div>
              {m.time ? (
                <span className="text-[10px] text-muted-foreground mt-1 block px-1">
                  {m.time}
                </span>
              ) : null}
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex gap-3 max-w-[80%] mr-auto">
            <div className="w-8 h-8 rounded-full bg-surface-1 border border-border text-foreground flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-sm animate-pulse">psychology</span>
            </div>
            <div className="p-3.5 rounded-2xl bg-card border border-border text-muted-foreground text-body-sm flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-primary animate-ping" />
              Tutor is formulating response using {currentModel.displayName}...
            </div>
          </div>
        )}
      </Card>

      {/* Input Form */}
      <form onSubmit={handleSend} className="flex gap-2 shrink-0">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={
            !isModelAuthorized
              ? `Select an authorized model or upgrade to ${currentModel.requiredTier}...`
              : isCreditExhausted
              ? "Insufficient credits for this depth/model. Adjust settings or upgrade..."
              : "Ask your study question or request an explanation..."
          }
          disabled={!isModelAuthorized || isCreditExhausted}
          className="flex-1 bg-card border border-border rounded-xl px-4 py-3 text-body-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-50"
        />
        <Button
          type="submit"
          disabled={!input.trim() || loading || !isModelAuthorized || isCreditExhausted}
          className="px-6 gap-2"
        >
          <span>Send</span>
          <span className="material-symbols-outlined text-sm">send</span>
        </Button>
      </form>
    </div>
  );
}
