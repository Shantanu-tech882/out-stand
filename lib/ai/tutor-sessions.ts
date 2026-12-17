import { prisma } from "@/lib/prisma";
import {
  normalizeExplanationDepth,
  resolveCanonicalModelId,
  type CanonicalAIModelId,
  type ExplanationDepth,
} from "./model-registry";

export interface TutorSessionSummaryDTO {
  id: string;
  title: string;
  subjectId: string | null;
  topicId: string | null;
  modelId: CanonicalAIModelId;
  depth: ExplanationDepth;
  updatedAt: string;
  messageCount: number;
}

export interface TutorSessionMessageDTO {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
}

export interface TutorSessionDetailDTO {
  id: string;
  title: string;
  subjectId: string | null;
  topicId: string | null;
  modelId: CanonicalAIModelId;
  depth: ExplanationDepth;
  updatedAt: string;
  messages: TutorSessionMessageDTO[];
}

/** Formats a clean ~60-char chat title from the user's first study question. */
export function buildTutorSessionTitle(firstUserMessage: string): string {
  const cleaned = (firstUserMessage || "").replace(/\s+/g, " ").trim();
  if (!cleaned) return "Study Session";
  if (cleaned.length <= 60) return cleaned;
  const slice = cleaned.slice(0, 57).trimEnd();
  return `${slice}...`;
}

/** Lists the user's recent TutorSession entries ordered by updatedAt descending. */
export async function listUserTutorSessions(
  dbClient: any,
  userId: string,
  limit = 30
): Promise<TutorSessionSummaryDTO[]> {
  const rows = await dbClient.tutorSession.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    take: limit,
    select: {
      id: true,
      title: true,
      subjectId: true,
      topicId: true,
      modelId: true,
      depth: true,
      updatedAt: true,
      _count: {
        select: { messages: true },
      },
    },
  });

  return rows.map((row: any) => ({
    id: row.id,
    title: row.title,
    subjectId: row.subjectId ?? null,
    topicId: row.topicId ?? null,
    modelId: resolveCanonicalModelId(row.modelId),
    depth: normalizeExplanationDepth(row.depth),
    updatedAt:
      row.updatedAt instanceof Date
        ? row.updatedAt.toISOString()
        : new Date(row.updatedAt).toISOString(),
    messageCount: row._count?.messages ?? 0,
  }));
}

/** Loads a user-owned TutorSession with its chronologically ordered messages. */
export async function getUserTutorSessionWithMessages(
  dbClient: any,
  sessionId: string,
  userId: string
): Promise<TutorSessionDetailDTO | null> {
  const row = await dbClient.tutorSession.findFirst({
    where: { id: sessionId, userId },
    select: {
      id: true,
      title: true,
      subjectId: true,
      topicId: true,
      modelId: true,
      depth: true,
      updatedAt: true,
      messages: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          role: true,
          content: true,
          createdAt: true,
        },
      },
    },
  });

  if (!row) return null;

  return {
    id: row.id,
    title: row.title,
    subjectId: row.subjectId ?? null,
    topicId: row.topicId ?? null,
    modelId: resolveCanonicalModelId(row.modelId),
    depth: normalizeExplanationDepth(row.depth),
    updatedAt:
      row.updatedAt instanceof Date
        ? row.updatedAt.toISOString()
        : new Date(row.updatedAt).toISOString(),
    messages: (row.messages || []).map((msg: any) => ({
      id: msg.id,
      role: msg.role === "user" ? "user" : "assistant",
      content: msg.content,
      createdAt:
        msg.createdAt instanceof Date
          ? msg.createdAt.toISOString()
          : new Date(msg.createdAt).toISOString(),
    })),
  };
}

export interface TutorSessionRenameResult {
  id: string;
  title: string;
  updatedAt: string;
}

export class TutorSessionValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TutorSessionValidationError";
  }
}

export const TUTOR_SESSION_TITLE_MAX_LENGTH = 80;

/**
 * Collapses internal whitespace, trims, and enforces a 1..80 char title length.
 */
export function sanitizeTutorSessionTitle(
  raw: unknown
): { ok: true; title: string } | { ok: false; error: string } {
  if (typeof raw !== "string") {
    return { ok: false, error: "Chat title must be a non-empty string." };
  }
  const normalized = raw.replace(/\s+/g, " ").trim();
  if (normalized.length === 0) {
    return { ok: false, error: "Chat title cannot be empty." };
  }
  if (normalized.length > TUTOR_SESSION_TITLE_MAX_LENGTH) {
    return {
      ok: false,
      error: `Chat title cannot exceed ${TUTOR_SESSION_TITLE_MAX_LENGTH} characters.`,
    };
  }
  return { ok: true, title: normalized };
}

/** Deletes a TutorSession only when owned by userId. Returns true if removed. */
export async function deleteUserTutorSession(
  dbClient: any,
  sessionId: string,
  userId: string
): Promise<boolean> {
  const result = await dbClient.tutorSession.deleteMany({
    where: { id: sessionId, userId },
  });
  return (result?.count ?? 0) > 0;
}

/**
 * Renames a TutorSession after sanitizing the title and verifying strict userId ownership.
 * Returns null if the session does not exist or belongs to another user.
 * Throws TutorSessionValidationError if rawTitle is blank or exceeds 80 characters.
 */
export async function renameUserTutorSession(
  userId: string,
  sessionId: string,
  rawTitle: string,
  dbClient: any = prisma
): Promise<TutorSessionRenameResult | null> {
  const sanitized = sanitizeTutorSessionTitle(rawTitle);
  if (!sanitized.ok) {
    throw new TutorSessionValidationError(sanitized.error);
  }

  const existing = await dbClient.tutorSession.findFirst({
    where: { id: sessionId, userId },
    select: { id: true },
  });

  if (!existing) {
    return null;
  }

  const updated = await dbClient.tutorSession.update({
    where: { id: existing.id },
    data: { title: sanitized.title },
    select: {
      id: true,
      title: true,
      updatedAt: true,
    },
  });

  return {
    id: updated.id,
    title: updated.title,
    updatedAt:
      updated.updatedAt instanceof Date
        ? updated.updatedAt.toISOString()
        : new Date(updated.updatedAt).toISOString(),
  };
}
