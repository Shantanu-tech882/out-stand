import { NextResponse } from "next/server";
import {
  deleteFirebaseSubjectForApi,
  getFirebaseSubjectForApi,
  resolveSubjectApiBackend,
  updateFirebaseSubjectForApi,
} from "@/lib/firebase/subject-data";
import { cascadeDeleteSubjectStudyTasksInTx } from "@/lib/study/study-task-cleanup";
import { prisma } from "@/lib/prisma";
import {
  checkRateLimit,
  createRateLimitResponse,
  RATE_LIMIT_POLICIES,
} from "@/lib/rate-limiter";
import {
  parseJsonObject,
  parseValidDateInput,
} from "@/lib/validations/api-requests";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const backend = await resolveSubjectApiBackend(request);

    if (backend.kind === "unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    if (!id || typeof id !== "string") {
      return NextResponse.json({ error: "Invalid subject ID" }, { status: 400 });
    }

    if (backend.kind === "firebase") {
      const subject = await getFirebaseSubjectForApi(backend.context, id);
      if (!subject) {
        return NextResponse.json({ error: "Subject not found" }, { status: 404 });
      }
      return NextResponse.json(subject);
    }

    const subject = await prisma.subject.findFirst({
      where: { id, userId: backend.userId },
      include: {
        topics: {
          orderBy: { createdAt: "asc" },
        },
      },
    });

    if (!subject) {
      return NextResponse.json({ error: "Subject not found" }, { status: 404 });
    }

    return NextResponse.json(subject);
  } catch (error) {
    console.error("Error fetching subject:", error);
    return NextResponse.json(
      { error: "Failed to fetch subject" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const backend = await resolveSubjectApiBackend(request);

    if (backend.kind === "unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rateLimit = await checkRateLimit(
      `user:${backend.userId}:study_write`,
      RATE_LIMIT_POLICIES.STUDY_WRITE
    );
    if (!rateLimit.allowed) {
      return createRateLimitResponse(rateLimit);
    }

    const { id } = await params;
    const parsedBody = await parseJsonObject(request);
    if (!parsedBody.ok) {
      return parsedBody.response;
    }

    const { name, examDate } = parsedBody.data;

    const updateData: Record<string, unknown> = {};
    const firebaseUpdate: { name?: string; examDate?: Date } = {};
    if (name !== undefined) {
      if (typeof name !== "string" || !name.trim()) {
        return NextResponse.json(
          { error: "Subject name cannot be empty" },
          { status: 400 }
        );
      }
      const trimmedName = name.trim();
      updateData.name = trimmedName;
      firebaseUpdate.name = trimmedName;
    }
    if (examDate !== undefined && examDate !== null && examDate !== "") {
      const parsedExamDate = parseValidDateInput(examDate);
      if (!parsedExamDate) {
        return NextResponse.json(
          { error: "Invalid exam date" },
          { status: 400 }
        );
      }
      updateData.examDate = parsedExamDate;
      firebaseUpdate.examDate = parsedExamDate;
    }

    if (backend.kind === "firebase") {
      const updated = await updateFirebaseSubjectForApi(
        backend.context,
        id,
        firebaseUpdate
      );
      if (!updated) {
        return NextResponse.json({ error: "Subject not found" }, { status: 404 });
      }
      return NextResponse.json(updated);
    }

    const existing = await prisma.subject.findFirst({
      where: { id, userId: backend.userId },
    });

    if (!existing) {
      return NextResponse.json({ error: "Subject not found" }, { status: 404 });
    }

    const updated = await prisma.subject.update({
      where: { id },
      data: updateData,
      include: { topics: true },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("Error updating subject:", error);
    return NextResponse.json(
      { error: "Failed to update subject" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const backend = await resolveSubjectApiBackend(request);

    if (backend.kind === "unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rateLimit = await checkRateLimit(
      `user:${backend.userId}:study_write`,
      RATE_LIMIT_POLICIES.STUDY_WRITE
    );
    if (!rateLimit.allowed) {
      return createRateLimitResponse(rateLimit);
    }

    const { id } = await params;

    if (backend.kind === "firebase") {
      const deleted = await deleteFirebaseSubjectForApi(backend.context, id);
      if (!deleted) {
        return NextResponse.json({ error: "Subject not found" }, { status: 404 });
      }
      return NextResponse.json({ success: true });
    }

    const existing = await prisma.subject.findFirst({
      where: { id, userId: backend.userId },
    });

    if (!existing) {
      return NextResponse.json({ error: "Subject not found" }, { status: 404 });
    }

    const topicIds = (
      await prisma.topic.findMany({
        where: { subjectId: id },
        select: { id: true },
      })
    ).map((t) => t.id);

    await prisma.$transaction(async (tx) => {
      if (topicIds.length > 0) {
        await tx.flashcard.updateMany({
          where: { topicId: { in: topicIds }, deck: { userId: backend.userId } },
          data: { topicId: null },
        });
        await tx.flashcardDeck.updateMany({
          where: { topicId: { in: topicIds }, userId: backend.userId },
          data: { topicId: null },
        });
      }

      await tx.flashcardDeck.updateMany({
        where: { subjectId: id, userId: backend.userId },
        data: { subjectId: null },
      });

      await cascadeDeleteSubjectStudyTasksInTx(tx, {
        userId: backend.userId,
        subjectId: existing.id,
        subjectName: existing.name,
        topicIds,
      });

      await tx.subject.delete({
        where: { id },
      });
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting subject:", error);
    return NextResponse.json(
      { error: "Failed to delete subject" },
      { status: 500 }
    );
  }
}