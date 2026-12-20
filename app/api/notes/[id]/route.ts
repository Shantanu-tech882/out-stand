import { NextResponse } from "next/server";
import { getAuthenticatedUser, type AuthHelperOptions } from "@/lib/firebase/auth-helper";
import { prisma } from "@/lib/prisma";
import {
  checkRateLimit,
  createRateLimitResponse,
  RATE_LIMIT_POLICIES,
} from "@/lib/rate-limiter";
import { parseJsonObject } from "@/lib/validations/api-requests";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
  options?: { authOptions?: AuthHelperOptions }
) {
  try {
    const { user } = await getAuthenticatedUser(request, options?.authOptions);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id: noteId } = await params;

    const note = await prisma.note.findFirst({
      where: { id: noteId, userId: user.id },
    });
    if (!note) return NextResponse.json({ error: "Note not found" }, { status: 404 });
    return NextResponse.json(note);
  } catch (error) {
    console.error("Error fetching note:", error);
    return NextResponse.json({ error: "Failed to fetch note" }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
  options?: { authOptions?: AuthHelperOptions }
) {
  try {
    const { user } = await getAuthenticatedUser(request, options?.authOptions);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id: noteId } = await params;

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

    const { title, content, subjectId: rawSubjectId, topicId: rawTopicId, summary, keyConcepts } =
      parsedBody.data as Record<string, any>;
    const subjectId = rawSubjectId === "" ? null : rawSubjectId;
    const topicId = rawTopicId === "" ? null : rawTopicId;

    const existing = await prisma.note.findFirst({
      where: { id: noteId, userId: user.id },
    });
    if (!existing) return NextResponse.json({ error: "Note not found" }, { status: 404 });

    const targetSubjectId = subjectId !== undefined ? (subjectId || null) : (existing.subjectId || null);
    const targetTopicId = topicId !== undefined ? (topicId || null) : (existing.topicId || null);

    if (subjectId !== undefined && subjectId !== null && subjectId !== "") {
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

    if (topicId !== undefined && topicId !== null && topicId !== "") {
      const topic = await prisma.topic.findFirst({
        where: { id: topicId, subject: { userId: user.id } },
      });
      if (!topic) {
        return NextResponse.json(
          { error: "Topic not found or access denied." },
          { status: 404 }
        );
      }
    }

    if (targetSubjectId && targetTopicId) {
      const topic = await prisma.topic.findFirst({
        where: { id: targetTopicId, subject: { userId: user.id } },
      });
      if (topic && topic.subjectId !== targetSubjectId) {
        return NextResponse.json(
          { error: "Topic does not belong to the specified subject." },
          { status: 400 }
        );
      }
    }

    const updateData: Record<string, unknown> = {};
    if (typeof title === "string" && title.trim()) updateData.title = title.trim();
    if (typeof content === "string") updateData.content = content;
    if (rawSubjectId !== undefined) updateData.subjectId = subjectId ?? null;
    if (rawTopicId !== undefined) updateData.topicId = topicId ?? null;
    if (summary !== undefined) updateData.summary = summary;
    if (keyConcepts !== undefined) updateData.keyConcepts = keyConcepts;

    const updated = await prisma.note.update({
      where: { id: noteId },
      data: updateData,
    });
    return NextResponse.json(updated);
  } catch (error) {
    console.error("Error updating note:", error);
    return NextResponse.json({ error: "Failed to update note" }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
  options?: { authOptions?: AuthHelperOptions }
) {
  try {
    const { user } = await getAuthenticatedUser(request, options?.authOptions);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id: noteId } = await params;

    const rateLimit = await checkRateLimit(
      `user:${user.id}:study_write`,
      RATE_LIMIT_POLICIES.STUDY_WRITE
    );
    if (!rateLimit.allowed) {
      return createRateLimitResponse(rateLimit);
    }

    const existing = await prisma.note.findFirst({
      where: { id: noteId, userId: user.id },
    });
    if (!existing) return NextResponse.json({ error: "Note not found" }, { status: 404 });

    await prisma.note.delete({ where: { id: noteId } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting note:", error);
    return NextResponse.json({ error: "Failed to delete note" }, { status: 500 });
  }
}