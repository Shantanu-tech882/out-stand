import { NextResponse } from "next/server";
import { getAuthenticatedUser, type AuthHelperOptions } from "@/lib/firebase/auth-helper";
import { prisma } from "@/lib/prisma";
import {
  checkRateLimit,
  createRateLimitResponse,
  RATE_LIMIT_POLICIES,
} from "@/lib/rate-limiter";
import { parseJsonObject } from "@/lib/validations/api-requests";

export const dynamic = "force-dynamic";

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
    console.error("Error fetching notes:", error);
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

    const { title, content, subjectId, topicId } = parsedBody.data as Record<string, any>;
    if (!title || typeof title !== "string" || !title.trim()) {
      return NextResponse.json({ error: "Note title is required" }, { status: 400 });
    }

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
        title: title.trim(),
        content: content || "",
        subjectId: subjectId || null,
        topicId: topicId || null,
      },
    });
    return NextResponse.json(note);
  } catch (error) {
    console.error("Error creating note:", error);
    return NextResponse.json({ error: "Failed to create note" }, { status: 500 });
  }
}