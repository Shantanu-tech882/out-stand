import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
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
import { logRouteError } from "@/lib/logging/safe-error";

const MAX_SUBJECT_NAME_CHARS = 200;

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { user } = await getAuthenticatedUser(request);

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    if (!id || typeof id !== "string") {
      return NextResponse.json({ error: "Invalid subject ID" }, { status: 400 });
    }

    const subject = await prisma.subject.findFirst({
      where: { id, userId: user.id },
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
    logRouteError("GET /api/subjects/[id]", error);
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
    const { user } = await getAuthenticatedUser(request);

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

    const { id } = await params;
    const parsedBody = await parseJsonObject(request);
    if (!parsedBody.ok) {
      return parsedBody.response;
    }

    const { name, examDate } = parsedBody.data;

    const updateData: Record<string, unknown> = {};
    if (name !== undefined) {
      if (typeof name !== "string" || !name.trim()) {
        return NextResponse.json(
          { error: "Subject name cannot be empty" },
          { status: 400 }
        );
      }
      if (name.trim().length > MAX_SUBJECT_NAME_CHARS) {
        return NextResponse.json(
          { error: `Subject name must be at most ${MAX_SUBJECT_NAME_CHARS} characters` },
          { status: 400 }
        );
      }
      updateData.name = name.trim();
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
    }

    const existing = await prisma.subject.findFirst({
      where: { id, userId: user.id },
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
    logRouteError("PATCH /api/subjects/[id]", error);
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
    const { user } = await getAuthenticatedUser(request);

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

    const { id } = await params;

    const existing = await prisma.subject.findFirst({
      where: { id, userId: user.id },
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
          where: { topicId: { in: topicIds }, deck: { userId: user.id } },
          data: { topicId: null },
        });
        await tx.flashcardDeck.updateMany({
          where: { topicId: { in: topicIds }, userId: user.id },
          data: { topicId: null },
        });
      }

      await tx.flashcardDeck.updateMany({
        where: { subjectId: id, userId: user.id },
        data: { subjectId: null },
      });

      await cascadeDeleteSubjectStudyTasksInTx(tx, {
        userId: user.id,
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
    logRouteError("DELETE /api/subjects/[id]", error);
    return NextResponse.json(
      { error: "Failed to delete subject" },
      { status: 500 }
    );
  }
}