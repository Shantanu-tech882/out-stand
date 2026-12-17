import { NextResponse } from "next/server";

export type QuizDifficulty = "EASY" | "MEDIUM" | "HARD";
export type TopicStatusValue = "PENDING" | "WEAK" | "COMPLETED";

export const VALID_QUIZ_DIFFICULTIES = new Set<QuizDifficulty>([
  "EASY",
  "MEDIUM",
  "HARD",
]);

export const VALID_TOPIC_STATUSES = new Set<TopicStatusValue>([
  "PENDING",
  "WEAK",
  "COMPLETED",
]);

export const MAX_JSON_BODY_BYTES = 256 * 1024;

/**
 * Safely reads a JSON request body as a plain object.
 * Returns HTTP 413 on oversized bodies and HTTP 400 on malformed JSON or non-object payloads.
 */
export async function parseJsonObject(
  request: Request,
  options?: { allowEmpty?: boolean; maxBytes?: number }
): Promise<
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; response: NextResponse }
> {
  const maxBytes = options?.maxBytes ?? MAX_JSON_BODY_BYTES;
  const contentLengthRaw = request.headers.get("content-length");
  if (contentLengthRaw) {
    const declaredLength = Number(contentLengthRaw);
    if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
      return {
        ok: false,
        response: NextResponse.json(
          { error: "Request payload too large." },
          { status: 413 }
        ),
      };
    }
  }

  let rawText = "";
  try {
    rawText = await request.text();
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Invalid request body." },
        { status: 400 }
      ),
    };
  }

  if (Buffer.byteLength(rawText, "utf8") > maxBytes) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Request payload too large." },
        { status: 413 }
      ),
    };
  }

  if (!rawText.trim()) {
    if (options?.allowEmpty) {
      return { ok: true, data: {} };
    }
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Request body is required." },
        { status: 400 }
      ),
    };
  }

  try {
    const parsed = JSON.parse(rawText);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {
        ok: false,
        response: NextResponse.json(
          { error: "Invalid request payload." },
          { status: 400 }
        ),
      };
    }
    return { ok: true, data: parsed as Record<string, unknown> };
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Invalid JSON payload." },
        { status: 400 }
      ),
    };
  }
}

export function parseOptionalId(
  value: unknown
): { ok: true; id: string | null } | { ok: false; error: string } {
  if (value === undefined || value === null || value === "") {
    return { ok: true, id: null };
  }
  if (typeof value !== "string") {
    return { ok: false, error: "Identifier must be a string." };
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return { ok: true, id: null };
  }
  return { ok: true, id: trimmed };
}

/**
 * Parses a Date or YYYY-MM-DD / ISO string while rejecting Invalid Date and calendar rollovers
 * such as "2026-02-31".
 */
export function parseValidDateInput(value: unknown): Date | null {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (dateOnlyMatch) {
    const year = Number(dateOnlyMatch[1]);
    const month = Number(dateOnlyMatch[2]);
    const day = Number(dateOnlyMatch[3]);
    const utcDate = new Date(Date.UTC(year, month - 1, day));
    if (
      Number.isNaN(utcDate.getTime()) ||
      utcDate.getUTCFullYear() !== year ||
      utcDate.getUTCMonth() !== month - 1 ||
      utcDate.getUTCDate() !== day
    ) {
      return null;
    }
    return utcDate;
  }

  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function parseGenerationCount(
  raw: unknown,
  defaultCount = 5
): { ok: true; count: number } | { ok: false; error: string } {
  if (raw === undefined || raw === null || raw === "") {
    return { ok: true, count: defaultCount };
  }
  if (typeof raw !== "number" || !Number.isFinite(raw) || raw < 1) {
    return {
      ok: false,
      error: "Question/card count must be a positive number between 1 and 20.",
    };
  }
  const clamped = Math.min(20, Math.max(1, Math.floor(raw)));
  return { ok: true, count: clamped };
}

export function parseQuizDifficulty(
  raw: unknown,
  defaultDifficulty: QuizDifficulty = "MEDIUM"
): { ok: true; difficulty: QuizDifficulty } | { ok: false; error: string } {
  if (raw === undefined || raw === null || raw === "") {
    return { ok: true, difficulty: defaultDifficulty };
  }
  if (typeof raw !== "string") {
    return {
      ok: false,
      error: "Difficulty must be EASY, MEDIUM, or HARD.",
    };
  }
  const normalized = raw.trim().toUpperCase() as QuizDifficulty;
  if (!VALID_QUIZ_DIFFICULTIES.has(normalized)) {
    return {
      ok: false,
      error: "Difficulty must be EASY, MEDIUM, or HARD.",
    };
  }
  return { ok: true, difficulty: normalized };
}

export async function verifyOwnedStudyRefs(
  db: any,
  userId: string,
  refs: {
    subjectId?: unknown;
    topicId?: unknown;
    noteId?: unknown;
  }
): Promise<
  | {
      ok: true;
      subjectId: string | null;
      subjectName: string;
      topicId: string | null;
      topicName: string;
      noteId: string | null;
      noteContent: string;
    }
  | { ok: false; status: 400 | 404; error: string }
> {
  const subjParsed = parseOptionalId(refs.subjectId);
  if (!subjParsed.ok) {
    return { ok: false, status: 400, error: "Invalid subjectId." };
  }
  const topicParsed = parseOptionalId(refs.topicId);
  if (!topicParsed.ok) {
    return { ok: false, status: 400, error: "Invalid topicId." };
  }
  const noteParsed = parseOptionalId(refs.noteId);
  if (!noteParsed.ok) {
    return { ok: false, status: 400, error: "Invalid noteId." };
  }

  const [subject, topic, note] = await Promise.all([
    subjParsed.id
      ? db.subject.findFirst({
          where: { id: subjParsed.id, userId },
          select: { id: true, name: true },
        })
      : Promise.resolve(null),
    topicParsed.id
      ? db.topic.findFirst({
          where: { id: topicParsed.id, subject: { userId } },
          select: { id: true, name: true, subjectId: true },
        })
      : Promise.resolve(null),
    noteParsed.id
      ? db.note.findFirst({
          where: { id: noteParsed.id, userId },
          select: { id: true, content: true },
        })
      : Promise.resolve(null),
  ]);

  if (subjParsed.id && !subject) {
    return {
      ok: false,
      status: 404,
      error: "Subject not found or access denied.",
    };
  }
  if (topicParsed.id && !topic) {
    return {
      ok: false,
      status: 404,
      error: "Topic not found or access denied.",
    };
  }
  if (subjParsed.id && topic && topic.subjectId !== subjParsed.id) {
    return {
      ok: false,
      status: 400,
      error: "Topic does not belong to the specified subject.",
    };
  }
  if (noteParsed.id && !note) {
    return {
      ok: false,
      status: 404,
      error: "Note not found or access denied.",
    };
  }

  return {
    ok: true,
    subjectId: subject?.id ?? null,
    subjectName: subject?.name ?? "",
    topicId: topic?.id ?? null,
    topicName: topic?.name ?? "",
    noteId: note?.id ?? null,
    noteContent: note?.content ?? "",
  };
}
