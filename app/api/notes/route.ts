import { NextResponse } from "next/server";
import { getAuthenticatedUser, type AuthHelperOptions } from "@/lib/firebase/auth-helper";
import { prisma } from "@/lib/prisma";
import {
  checkRateLimit,
  createRateLimitResponse,
  RATE_LIMIT_POLICIES,
} from "@/lib/rate-limiter";
import { parseJsonObject, parseOptionalId } from "@/lib/validations/api-requests";
import { logRouteError } from "@/lib/logging/safe-error";

export const dynamic = "force-dynamic";

const MAX_NOTE_TITLE_CHARS = 200;
const MAX_NOTE_CONTENT_CHARS = 100_000;

interface NotesRouteContext {
  params?: Promise<Record<string, never>>;
  authOptions?: AuthHelperOptions;
}

export async function GET(request: Request, options?: NotesRouteContext) {
  try {
    const { user } = await getAuthenticatedUser(request, options?.authOptions);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const subjectId = searchParams.get("subjectId");

    const whereClause: { userId: string; subjectId?: string } = { userId: user.id };
    if (subjectId) whereClause.subjectId = subjectId;

    const notes = await prisma.note.findMany({
      where: whereClause,
      orderBy: { updatedAt: "desc" },
    });
    return NextResponse.json(notes);
  } catch (error) {
    logRouteError("GET /api/notes", error);
    return NextResponse.json({ error: "Failed to fetch notes" }, { status: 500 });
  }
}

export async function POST(request: Request, options?: NotesRouteContext) {
  try {
    const { user } = await getAuthenticatedUser(request, options?.authOptions);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rateLimit = await checkRateLimit(
      `user:${user.id}:study_write`,
      RATE_LIMIT_POLICIES.STUDY_WRITE
    );
    if (!rateLimit.allowed) {
      return createRateLimitResponse(rateLimit);
    }

    const parsedBody = await parseJsonObject(request);
    if (!parsedBody.ok) {
      return parsedBody.response;
    }

    const { title, content, subjectId: rawSubjectId, topicId: rawTopicId } =
      parsedBody.data;
    if (!title || typeof title !== "string" || !title.trim()) {
      return NextResponse.json({ error: "Note title is required" }, { status: 400 });
    }
    const trimmedTitle = title.trim();
    if (trimmedTitle.length > MAX_NOTE_TITLE_CHARS) {
      return NextResponse.json(
        { error: `Note title must be at most ${MAX_NOTE_TITLE_CHARS} characters` },
        { status: 400 }
      );
    }

    if (content !== undefined && content !== null && typeof content !== "string") {
      return NextResponse.json(
        { error: "Note content must be a string" },
        { status: 400 }
      );
    }
    const normalizedContent = typeof content === "string" ? content : "";
    if (normalizedContent.length > MAX_NOTE_CONTENT_CHARS) {
      return NextResponse.json(
        { error: `Note content must be at most ${MAX_NOTE_CONTENT_CHARS.toLocaleString()} characters` },
        { status: 400 }
      );
    }

    const parsedSubjectId = parseOptionalId(rawSubjectId);
    if (!parsedSubjectId.ok) {
      return NextResponse.json({ error: "Invalid subjectId" }, { status: 400 });
    }
    const parsedTopicId = parseOptionalId(rawTopicId);
    if (!parsedTopicId.ok) {
      return NextResponse.json({ error: "Invalid topicId" }, { status: 400 });
    }
    const subjectId = parsedSubjectId.id;
    const topicId = parsedTopicId.id;

    // Prisma backend ownership validation
    if (subjectId) {
      const subject = await prisma.subject.findFirst({
        where: { id: subjectId, userId: user.id },
      });
      if (!subject) {
        return NextResponse.json(
          { error: "Subject not found or access denied." },
          { status: 404 }
        );
      }
    }

    if (topicId) {
      const topic = await prisma.topic.findFirst({
        where: { id: topicId, subject: { userId: user.id } },
      });
      if (!topic) {
        return NextResponse.json(
          { error: "Topic not found or access denied." },
          { status: 404 }
        );
      }
      if (subjectId && topic.subjectId !== subjectId) {
        return NextResponse.json(
          { error: "Topic does not belong to the specified subject." },
          { status: 400 }
        );
      }
    }

    const note = await prisma.note.create({
      data: {
        userId: user.id,
        title: trimmedTitle,
        content: normalizedContent,
        subjectId: subjectId || null,
        topicId: topicId || null,
      },
    });
    return NextResponse.json(note);
  } catch (error) {
    logRouteError("POST /api/notes", error);
    return NextResponse.json({ error: "Failed to create note" }, { status: 500 });
  }
}