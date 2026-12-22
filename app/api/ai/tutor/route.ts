import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import { prisma } from "@/lib/prisma";
import { getAIProvider } from "@/lib/ai/providers/factory";
import {
  AIProviderError,
  type TutorAttachmentInput,
  type TutorChatMessage,
} from "@/lib/ai/providers/types";
import {
  AttachmentValidationError,
  DEFAULT_ATTACHMENT_PROMPT,
  MAX_TUTOR_ATTACHMENTS,
  MAX_TUTOR_ATTACHMENTS_BYTES,
  parseMessageWithAttachments,
  processTutorAttachmentFiles,
  serializeAttachmentMarkers,
  type IncomingAttachmentFile,
  type TutorAttachmentMeta,
} from "@/lib/ai/attachments";
import {
  validateAndReserveCredit,
  settleCreditReservation,
  releaseCreditReservation,
  CreditSettlementError,
  computeTutorContextLength,
  normalizeExplanationDepth,
} from "@/lib/ai/credit-engine";
import { validateRequestedAIModel } from "@/lib/ai/model-registry";
import {
  MAX_TUTOR_MESSAGE_CHARS,
  TUTOR_GUARDRAIL_REDIRECT,
  checkTutorInputGuardrail,
  sanitizeNewChatUserMessages,
  sanitizeTutorOutput,
} from "@/lib/ai/tutor-guardrails";
import { buildTutorSessionTitle } from "@/lib/ai/tutor-sessions";
import { SubscriptionDatabaseError } from "@/lib/ai/subscription-engine";
import {
  checkRateLimit,
  createRateLimitResponse,
  RATE_LIMIT_POLICIES,
} from "@/lib/rate-limiter";
import { parseJsonObject } from "@/lib/validations/api-requests";
import { logRouteError, redactSensitiveText } from "@/lib/logging/safe-error";

const MAX_TUTOR_MESSAGES_PER_REQUEST = 50;
const MAX_TUTOR_METADATA_NAME_CHARS = 200;

function normalizeIncomingMessages(messages: unknown[]): TutorChatMessage[] {
  const normalized: TutorChatMessage[] = [];
  for (const item of messages) {
    if (!item || typeof item !== "object") continue;
    const raw = item as { role?: unknown; content?: unknown };
    const content = typeof raw.content === "string" ? raw.content.trim() : "";
    if (!content) continue;
    const role: "user" | "assistant" =
      raw.role === "assistant" ? "assistant" : "user";
    normalized.push({ role, content });
  }
  return normalized;
}

function getFormString(formData: FormData, key: string): unknown {
  const val = formData.get(key);
  return typeof val === "string" ? val : undefined;
}

export async function POST(request: Request) {
  let userId = "";
  let modelId = "fast";
  let reservationId = "";
  let hasBinaryAttachments = false;

  try {
    const { user } = await getAuthenticatedUser(request);

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rateLimit = await checkRateLimit(
      `user:${user.id}:ai_generation`,
      RATE_LIMIT_POLICIES.AI_GENERATION
    );
    if (!rateLimit.allowed) {
      return createRateLimitResponse(rateLimit);
    }

    userId = user.id;
    const contentType = (request.headers.get("content-type") || "").toLowerCase();

    let rawData: Record<string, unknown> = {};
    let incomingFiles: IncomingAttachmentFile[] = [];

    if (contentType.includes("multipart/form-data")) {
      let formData: FormData;
      try {
        formData = await request.formData();
      } catch {
        return NextResponse.json(
          { error: "Invalid multipart form data payload." },
          { status: 400 }
        );
      }

      const rawFileEntries = formData.getAll("files");
      const fallbackFileEntries =
        rawFileEntries.length > 0 ? rawFileEntries : formData.getAll("file");
      const fileEntries = fallbackFileEntries.filter(
        (entry): entry is File =>
          typeof entry === "object" &&
          entry !== null &&
          typeof (entry as File).arrayBuffer === "function"
      );

      if (fileEntries.length > MAX_TUTOR_ATTACHMENTS) {
        return NextResponse.json(
          {
            error: `You can attach up to ${MAX_TUTOR_ATTACHMENTS} files per message.`,
            code: "TOO_MANY_ATTACHMENTS",
          },
          { status: 400 }
        );
      }

      let declaredBytes = 0;
      for (const f of fileEntries) {
        declaredBytes += typeof f.size === "number" ? f.size : 0;
      }
      if (declaredBytes > MAX_TUTOR_ATTACHMENTS_BYTES) {
        return NextResponse.json(
          {
            error:
              "Combined attachment size exceeds the 3.5 MB limit. Try compressing images or sending fewer files.",
            code: "ATTACHMENTS_TOO_LARGE",
          },
          { status: 413 }
        );
      }

      incomingFiles = await Promise.all(
        fileEntries.map(async (f) => ({
          name: f.name || "attachment",
          type: f.type || undefined,
          buffer: Buffer.from(await f.arrayBuffer()),
        }))
      );

      const rawMessagesStr = getFormString(formData, "messages");
      let parsedMessages: unknown = undefined;
      if (typeof rawMessagesStr === "string" && rawMessagesStr.trim()) {
        try {
          parsedMessages = JSON.parse(rawMessagesStr);
        } catch {
          return NextResponse.json(
            { error: "Invalid messages JSON in form data." },
            { status: 400 }
          );
        }
      }

      const rawMessage = getFormString(formData, "message");
      const messageText =
        typeof rawMessage === "string" ? rawMessage.trim() : "";

      if (parsedMessages === undefined) {
        const effectiveText =
          messageText || (incomingFiles.length > 0 ? DEFAULT_ATTACHMENT_PROMPT : "");
        parsedMessages = effectiveText
          ? [{ role: "user", content: effectiveText }]
          : [];
      } else if (
        Array.isArray(parsedMessages) &&
        incomingFiles.length > 0 &&
        !parsedMessages.some(
          (m) =>
            m &&
            typeof m === "object" &&
            (m as { role?: unknown }).role === "user" &&
            typeof (m as { content?: unknown }).content === "string" &&
            (m as { content: string }).content.trim().length > 0
        )
      ) {
        parsedMessages = [
          ...parsedMessages,
          { role: "user", content: DEFAULT_ATTACHMENT_PROMPT },
        ];
      }

      rawData = {
        messages: parsedMessages,
        sessionId: getFormString(formData, "sessionId"),
        subjectId: getFormString(formData, "subjectId"),
        topicId: getFormString(formData, "topicId"),
        subjectName: getFormString(formData, "subjectName"),
        topicName: getFormString(formData, "topicName"),
        mode: getFormString(formData, "mode") ?? getFormString(formData, "depth"),
        modelId:
          getFormString(formData, "modelId") ?? getFormString(formData, "model"),
      };
    } else {
      const parsedBody = await parseJsonObject(request);
      if (!parsedBody.ok) {
        return parsedBody.response;
      }
      rawData = parsedBody.data as Record<string, unknown>;
    }

    const {
      messages,
      sessionId: requestedSessionId,
      subjectId: requestedSubjectId,
      topicId: requestedTopicId,
      subjectName: rawSubjectName,
      topicName: rawTopicName,
      mode,
      modelId: requestedModelId,
    } = rawData;

    if (
      rawSubjectName !== undefined &&
      rawSubjectName !== null &&
      (typeof rawSubjectName !== "string" ||
        rawSubjectName.trim().length > MAX_TUTOR_METADATA_NAME_CHARS)
    ) {
      return NextResponse.json(
        { error: "Subject name must be a string up to 200 characters." },
        { status: 400 }
      );
    }
    if (
      rawTopicName !== undefined &&
      rawTopicName !== null &&
      (typeof rawTopicName !== "string" ||
        rawTopicName.trim().length > MAX_TUTOR_METADATA_NAME_CHARS)
    ) {
      return NextResponse.json(
        { error: "Topic name must be a string up to 200 characters." },
        { status: 400 }
      );
    }
    const subjectName =
      typeof rawSubjectName === "string" ? rawSubjectName.trim() : undefined;
    const topicName =
      typeof rawTopicName === "string" ? rawTopicName.trim() : undefined;

    const modelValidation = await validateRequestedAIModel(requestedModelId);
    if (!modelValidation.ok) {
      return NextResponse.json(
        { error: modelValidation.error, code: modelValidation.code },
        { status: modelValidation.status }
      );
    }
    modelId = modelValidation.modelId;

    if (!Array.isArray(messages) || messages.length === 0) {
      return NextResponse.json(
        { error: "Messages array is required." },
        { status: 400 }
      );
    }
    if (messages.length > MAX_TUTOR_MESSAGES_PER_REQUEST) {
      return NextResponse.json(
        {
          error: `Messages array must not exceed ${MAX_TUTOR_MESSAGES_PER_REQUEST} items.`,
        },
        { status: 400 }
      );
    }

    const incomingMessages = normalizeIncomingMessages(messages);
    const latestUserMessage =
      [...incomingMessages].reverse().find((m) => m.role === "user")?.content ??
      (incomingFiles.length > 0 ? DEFAULT_ATTACHMENT_PROMPT : "");

    if (!latestUserMessage) {
      return NextResponse.json(
        { error: "A user study question is required." },
        { status: 400 }
      );
    }

    if (latestUserMessage.length > MAX_TUTOR_MESSAGE_CHARS) {
      return NextResponse.json(
        {
          error: `Question must be at most ${MAX_TUTOR_MESSAGE_CHARS.toLocaleString()} characters.`,
        },
        { status: 400 }
      );
    }

    // Validate & process uploaded attachments BEFORE credit reservation (zero credits charged on invalid files)
    let processedAttachments: TutorAttachmentInput[] = [];
    let attachmentMeta: TutorAttachmentMeta[] = [];
    if (incomingFiles.length > 0) {
      try {
        const processed = await processTutorAttachmentFiles(incomingFiles);
        processedAttachments = processed.attachments;
        attachmentMeta = processed.meta;
        hasBinaryAttachments = processed.hasBinaryAttachments;
      } catch (attErr) {
        if (attErr instanceof AttachmentValidationError) {
          return NextResponse.json(
            { error: attErr.message, code: attErr.code },
            { status: attErr.status }
          );
        }
        throw attErr;
      }
    }

    const cleanSessionId =
      typeof requestedSessionId === "string" && requestedSessionId.trim()
        ? requestedSessionId.trim()
        : null;

    let existingSession: {
      id: string;
      title: string;
      subjectId: string | null;
      topicId: string | null;
      messages: Array<{ role: string; content: string }>;
    } | null = null;

    if (cleanSessionId) {
      existingSession = await prisma.tutorSession.findFirst({
        where: { id: cleanSessionId, userId },
        select: {
          id: true,
          title: true,
          subjectId: true,
          topicId: true,
          messages: {
            orderBy: { createdAt: "desc" },
            take: 12,
            select: {
              role: true,
              content: true,
            },
          },
        },
      });

      if (!existingSession) {
        return NextResponse.json(
          { error: "Tutor session not found.", code: "SESSION_NOT_FOUND" },
          { status: 404 }
        );
      }
    }

    let contextMessages: TutorChatMessage[];
    let guardrailBlocked = false;

    if (existingSession) {
      const guardrailResult = checkTutorInputGuardrail(latestUserMessage);
      guardrailBlocked = guardrailResult.blocked;
      contextMessages = [
        ...[...existingSession.messages].reverse().map((m) => {
          const parsedHist = parseMessageWithAttachments(m.content);
          const cleanContent = parsedHist.text || m.content;
          return {
            role: (m.role === "assistant" ? "assistant" : "user") as
              | "user"
              | "assistant",
            content: cleanContent,
          };
        }),
        { role: "user", content: latestUserMessage },
      ];
    } else {
      const validatedNewChat = sanitizeNewChatUserMessages(incomingMessages);
      if (!validatedNewChat.ok) {
        return NextResponse.json(
          { error: validatedNewChat.error },
          { status: 400 }
        );
      }

      // Layer 1: Inspect ALL supplied user turns on new chats BEFORE credit reservation
      for (const userMsg of validatedNewChat.messages) {
        if (checkTutorInputGuardrail(userMsg.content).blocked) {
          guardrailBlocked = true;
          break;
        }
      }
      contextMessages = validatedNewChat.messages;
    }

    // Layer 1: Zero-cost pre-filter BEFORE credit reservation or provider calls
    if (guardrailBlocked) {
      return NextResponse.json({
        reply: TUTOR_GUARDRAIL_REDIRECT,
        sessionId: existingSession?.id ?? null,
        sessionTitle: existingSession?.title ?? null,
        creditsCharged: 0,
        guardrailTriggered: true,
      });
    }

    const explanationDepth = normalizeExplanationDepth(
      typeof mode === "string" ? mode : undefined
    );
    const contextLength = computeTutorContextLength({
      messages: contextMessages,
      subjectName,
      topicName,
    });

    const creditCheck = await validateAndReserveCredit(
      userId,
      modelId,
      user.email,
      "TUTOR",
      {
        isEmailVerified: user.emailVerified,
        explanationDepth,
        contextLength,
      }
    );
    if (!creditCheck.allowed) {
      return NextResponse.json(
        { error: creditCheck.errorMessage, code: creditCheck.errorCode },
        { status: 403 }
      );
    }

    reservationId = creditCheck.reservationId!;
    const provider = getAIProvider(creditCheck.modelDef.id);
    const rawReply = await provider.generateTutorResponse({
      messages: contextMessages,
      attachments: processedAttachments.length > 0 ? processedAttachments : undefined,
      subjectName,
      topicName,
      mode: explanationDepth,
    });

    if (typeof rawReply !== "string" || !rawReply.trim()) {
      throw new AIProviderError(
        "AI tutor returned an empty response.",
        "SCHEMA_VALIDATION_FAILED",
        502
      );
    }

    // Layer 3: Self-referential output sanitizer (before saving or returning)
    const sanitized = sanitizeTutorOutput(rawReply);
    const reply = sanitized.text;

    // Persist conversation state with metadata-only attachment markers (NEVER raw base64/binary blobs)
    const storedLatestUserMessage =
      attachmentMeta.length > 0
        ? `${serializeAttachmentMarkers(attachmentMeta)}\n${latestUserMessage}`
        : latestUserMessage;

    const cleanSubjectId =
      typeof requestedSubjectId === "string" && requestedSubjectId.trim()
        ? requestedSubjectId.trim()
        : null;
    const cleanTopicId =
      typeof requestedTopicId === "string" && requestedTopicId.trim()
        ? requestedTopicId.trim()
        : null;

    let validatedSubjectId: string | null = null;
    let validatedTopicId: string | null = null;

    if (cleanSubjectId) {
      const ownedSubject = await prisma.subject.findFirst({
        where: { id: cleanSubjectId, userId },
        select: { id: true },
      });
      validatedSubjectId = ownedSubject?.id ?? null;
    }

    if (cleanTopicId) {
      const ownedTopic = await prisma.topic.findFirst({
        where: {
          id: cleanTopicId,
          subject: { userId },
        },
        select: { id: true },
      });
      validatedTopicId = ownedTopic?.id ?? null;
    }

    let savedSessionId: string | null = existingSession?.id ?? null;
    let savedSessionTitle: string | null = existingSession?.title ?? null;

    const actualCredits = creditCheck.userSub.isAdmin
      ? 0
      : creditCheck.creditsRequired;

    const persisted = await prisma.$transaction(
      async (tx) => {
        let savedSession: { id: string; title: string };
        if (existingSession) {
          await tx.tutorMessage.create({
            data: {
              sessionId: existingSession.id,
              role: "user",
              content: storedLatestUserMessage,
            },
          });
          await tx.tutorMessage.create({
            data: {
              sessionId: existingSession.id,
              role: "assistant",
              content: reply,
            },
          });
          savedSession = await tx.tutorSession.update({
            where: { id: existingSession.id },
            data: {
              modelId: creditCheck.modelDef.id,
              depth: explanationDepth,
              subjectId:
                requestedSubjectId !== undefined
                  ? validatedSubjectId
                  : existingSession.subjectId,
              topicId:
                requestedTopicId !== undefined
                  ? validatedTopicId
                  : existingSession.topicId,
              updatedAt: new Date(),
            },
            select: { id: true, title: true },
          });
        } else {
          const titleSeed =
            latestUserMessage === DEFAULT_ATTACHMENT_PROMPT && attachmentMeta[0]?.name
              ? attachmentMeta[0].name
              : latestUserMessage;
          savedSession = await tx.tutorSession.create({
            data: {
              userId,
              title: buildTutorSessionTitle(titleSeed),
              subjectId: validatedSubjectId,
              topicId: validatedTopicId,
              modelId: creditCheck.modelDef.id,
              depth: explanationDepth,
              messages: {
                create: [
                  ...contextMessages.map((m, idx) => ({
                    role: "user" as const,
                    content:
                      idx === contextMessages.length - 1
                        ? storedLatestUserMessage
                        : m.content,
                  })),
                  { role: "assistant" as const, content: reply },
                ],
              },
            },
            select: { id: true, title: true },
          });
        }

        const settlement = await settleCreditReservation({
          reservationId,
          creditsUsed: actualCredits,
          modelId: creditCheck.modelDef.id,
          options: { tx },
        });
        if (!settlement.success) {
          throw new CreditSettlementError(
            `Failed to settle credit reservation '${reservationId}': ${settlement.reason || "UNKNOWN"}`,
            settlement.reason
          );
        }

        return savedSession;
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        timeout: 10000,
      }
    );

    savedSessionId = persisted.id;
    savedSessionTitle = persisted.title;

    return NextResponse.json({
      reply,
      sessionId: savedSessionId,
      sessionTitle: savedSessionTitle,
      creditsCharged: actualCredits,
      ...(attachmentMeta.length > 0 ? { attachments: attachmentMeta } : {}),
    });
  } catch (error) {
    logRouteError("POST /api/ai/tutor", error);

    if (reservationId) {
      if (
        error instanceof AIProviderError ||
        error instanceof SubscriptionDatabaseError
      ) {
        await releaseCreditReservation({
          reservationId,
          failureReason:
            error instanceof Error
              ? redactSensitiveText(error.message, 200)
              : "Provider error",
        }).catch((releaseErr) => {
          logRouteError("POST /api/ai/tutor releaseCreditReservation", releaseErr);
        });

        const isMissingKey =
          error instanceof AIProviderError &&
          (error.code === "ANTHROPIC_API_KEY_MISSING" ||
            error.code === "NVIDIA_API_KEY_MISSING" ||
            error.code === "GEMINI_API_KEY_MISSING");
        const isBinaryFailoverUnavailable =
          hasBinaryAttachments && error instanceof AIProviderError;
        const status = isMissingKey || isBinaryFailoverUnavailable ? 503 : 500;

        return NextResponse.json(
          {
            error: isBinaryFailoverUnavailable
              ? "Unable to analyze the attached image or PDF right now. Please try again in a moment — no credits were charged."
              : "Something went wrong while processing your request. Please try again.",
            code:
              isMissingKey || isBinaryFailoverUnavailable
                ? "SERVICE_UNAVAILABLE"
                : "INTERNAL_ERROR",
          },
          { status }
        );
      }

      await releaseCreditReservation({
        reservationId,
        failureReason: "Unexpected error",
      }).catch((releaseErr) => {
        logRouteError("POST /api/ai/tutor releaseCreditReservation", releaseErr);
      });

      return NextResponse.json(
        {
          error:
            "Something went wrong while processing your request. Please try again.",
          code: "INTERNAL_ERROR",
        },
        { status: 500 }
      );
    }

    if (error instanceof AIProviderError) {
      const isMissingKey =
        error.code === "ANTHROPIC_API_KEY_MISSING" ||
        error.code === "NVIDIA_API_KEY_MISSING" ||
        error.code === "GEMINI_API_KEY_MISSING";
      const status = isMissingKey ? 503 : 500;
      return NextResponse.json(
        {
          error:
            "Something went wrong while processing your request. Please try again.",
          code: isMissingKey ? "SERVICE_UNAVAILABLE" : "INTERNAL_ERROR",
        },
        { status }
      );
    }

    return NextResponse.json(
      {
        error:
          "Something went wrong while processing your request. Please try again.",
        code: "INTERNAL_ERROR",
      },
      { status: 500 }
    );
  }
}
