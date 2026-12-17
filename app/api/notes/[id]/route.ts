import { NextResponse } from "next/server";
import {
  deleteFirebaseNoteForApi,
  getFirebaseNoteForApi,
  resolveNotesApiBackend,
  updateFirebaseNoteForApi,
} from "@/lib/firebase/note-data";
import { getFirebaseSubjectsForApi } from "@/lib/firebase/subject-data";
import { type AuthHelperOptions } from "@/lib/firebase/auth-helper";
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
    const backend = await resolveNotesApiBackend(request, options?.authOptions);
    if (backend.kind === "unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id: noteId } = await params;

    if (backend.kind === "firebase") {
      const note = await getFirebaseNoteForApi(backend.context, noteId);
      if (!note) return NextResponse.json({ error: "Note not found" }, { status: 404 });
      return NextResponse.json(note);
    }

    const note = await prisma.note.findFirst({
      where: { id: noteId, userId: backend.userId },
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
    const backend = await resolveNotesApiBackend(request, options?.authOptions);
    if (backend.kind === "unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id: noteId } = await params;

    const rateLimit = await checkRateLimit(
      `user:${backend.userId}:study_write`,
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

    if (backend.kind === "firebase") {
      const existing = await getFirebaseNoteForApi(backend.context, noteId);
      if (!existing) return NextResponse.json({ error: "Note not found" }, { status: 404 });

      const targetSubjectId = subjectId !== undefined ? (subjectId || null) : (existing.subjectId || null);
      const targetTopicId = topicId !== undefined ? (topicId || null) : (existing.topicId || null);

      if (targetSubjectId) {
        const subjects = await getFirebaseSubjectsForApi(backend.context);
        const subject = subjects.find((s) => s.id === targetSubjectId);
        if (!subject) {
          return NextResponse.json(
            { error: "Subject not found or access denied." },
            { status: 404 }
          );
        }
        if (targetTopicId && !subject.topics.some((t) => t.id === targetTopicId)) {
          return NextResponse.json(
            { error: "Topic does not belong to the specified subject." },
            { status: 400 }
          );
        }
      } else if (targetTopicId) {
        const subjects = await getFirebaseSubjectsForApi(backend.context);
        const hasTopic = subjects.some((s) => s.topics.some((t) => t.id === targetTopicId));
        if (!hasTopic) {
          return NextResponse.json(
            { error: "Topic not found or access denied." },
            { status: 404 }
          );
        }
      }

      const changes: {
        title?: string;
        content?: string;
        subjectId?: string | null;
        topicId?: string | null;
        summary?: string | null;
        keyConcepts?: string | null;
      } = {};
      if (typeof title === "string" && title.trim()) changes.title = title.trim();
      if (typeof content === "string") changes.content = content;
      if (rawSubjectId !== undefined) changes.subjectId = subjectId ?? null;
      if (rawTopicId !== undefined) changes.topicId = topicId ?? null;
      if (summary !== undefined) changes.summary = summary;
      if (keyConcepts !== undefined) changes.keyConcepts = keyConcepts;

      const updated = await updateFirebaseNoteForApi(backend.context, noteId, changes);
      if (!updated) return NextResponse.json({ error: "Note not found" }, { status: 404 });
      return NextResponse.json(updated);
    }

    const existing = await prisma.note.findFirst({
      where: { id: noteId, userId: backend.userId },
    });
    if (!existing) return NextResponse.json({ error: "Note not found" }, { status: 404 });

    const targetSubjectId = subjectId !== undefined ? (subjectId || null) : (existing.subjectId || null);
    const targetTopicId = topicId !== undefined ? (topicId || null) : (existing.topicId || null);

    if (subjectId !== undefined && subjectId !== null && subjectId !== "") {
      const subject = await prisma.subject.findFirst({
        where: { id: subjectId, userId: backend.userId },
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
        where: { id: topicId, subject: { userId: backend.userId } },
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
        where: { id: targetTopicId, subject: { userId: backend.userId } },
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
    const backend = await resolveNotesApiBackend(request, options?.authOptions);
    if (backend.kind === "unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id: noteId } = await params;

    const rateLimit = await checkRateLimit(
      `user:${backend.userId}:study_write`,
      RATE_LIMIT_POLICIES.STUDY_WRITE
    );
    if (!rateLimit.allowed) {
      return createRateLimitResponse(rateLimit);
    }

    if (backend.kind === "firebase") {
      const deleted = await deleteFirebaseNoteForApi(backend.context, noteId);
      if (!deleted) return NextResponse.json({ error: "Note not found" }, { status: 404 });
      return NextResponse.json({ success: true });
    }

    const existing = await prisma.note.findFirst({
      where: { id: noteId, userId: backend.userId },
    });
    if (!existing) return NextResponse.json({ error: "Note not found" }, { status: 404 });

    await prisma.note.delete({ where: { id: noteId } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting note:", error);
    return NextResponse.json({ error: "Failed to delete note" }, { status: 500 });
  }
}