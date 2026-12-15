import { NextResponse } from "next/server";
import {
  createFirebaseTopicForApi,
  deleteFirebaseTopicForApi,
  TopicStatus,
  updateFirebaseTopicForApi,
} from "@/lib/firebase/topic-data";
import { resolveSubjectApiBackend } from "@/lib/firebase/subject-data";
import { cascadeDeleteTopicStudyTasksInTx } from "@/lib/study/study-task-cleanup";
import { prisma } from "@/lib/prisma";
import {
  checkRateLimit,
  createRateLimitResponse,
  RATE_LIMIT_POLICIES,
} from "@/lib/rate-limiter";
import {
  VALID_TOPIC_STATUSES,
  parseJsonObject,
  type TopicStatusValue,
} from "@/lib/validations/api-requests";

export async function POST(request: Request) {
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

    const parsedBody = await parseJsonObject(request);
    if (!parsedBody.ok) {
      return parsedBody.response;
    }

    const { subjectId, name, confidence } = parsedBody.data;
    if (typeof subjectId !== "string" || !subjectId.trim()) {
      return NextResponse.json({ error: "subjectId is required" }, { status: 400 });
    }
    if (typeof name !== "string" || !name.trim() || name.trim().length > 200) {
      return NextResponse.json(
        { error: "Topic name must be between 1 and 200 characters" },
        { status: 400 }
      );
    }

    let parsedConfidence = 3;
    if (confidence !== undefined && confidence !== null) {
      if (
        typeof confidence !== "number" ||
        !Number.isInteger(confidence) ||
        confidence < 1 ||
        confidence > 5
      ) {
        return NextResponse.json(
          { error: "Confidence must be a whole number between 1 and 5" },
          { status: 400 }
        );
      }
      parsedConfidence = confidence;
    }

    const cleanSubjectId = subjectId.trim();
    const cleanName = name.trim();

    if (backend.kind === "firebase") {
      const topic = await createFirebaseTopicForApi(
        backend.context,
        cleanSubjectId,
        cleanName,
        parsedConfidence
      );
      if (!topic) {
        return NextResponse.json({ error: "Subject not found" }, { status: 404 });
      }
      return NextResponse.json(topic);
    }

    const subject = await prisma.subject.findFirst({
      where: { id: cleanSubjectId, userId: backend.userId },
    });
    if (!subject) {
      return NextResponse.json({ error: "Subject not found" }, { status: 404 });
    }

    // Topic status mapping: PENDING ("In Progress"), WEAK ("Needs Review"), COMPLETED ("Completed")
    const topic = await prisma.topic.create({
      data: {
        subjectId: cleanSubjectId,
        name: cleanName,
        confidence: parsedConfidence,
        status: parsedConfidence <= 2 ? "WEAK" : "PENDING",
      },
    });
    return NextResponse.json(topic);
  } catch (error) {
    console.error("Error creating topic:", error);
    return NextResponse.json({ error: "Failed to create topic" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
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

    const parsedBody = await parseJsonObject(request);
    if (!parsedBody.ok) {
      return parsedBody.response;
    }

    const { id, confidence, status } = parsedBody.data;
    if (typeof id !== "string" || !id.trim()) {
      return NextResponse.json({ error: "Topic id is required" }, { status: 400 });
    }
    const cleanId = id.trim();

    let validatedConfidence: number | undefined;
    if (confidence !== undefined) {
      if (
        typeof confidence !== "number" ||
        !Number.isInteger(confidence) ||
        confidence < 1 ||
        confidence > 5
      ) {
        return NextResponse.json(
          { error: "Confidence must be a whole number between 1 and 5" },
          { status: 400 }
        );
      }
      validatedConfidence = confidence;
    }

    let validatedStatus: TopicStatusValue | undefined;
    if (status !== undefined) {
      if (
        typeof status !== "string" ||
        !VALID_TOPIC_STATUSES.has(status as TopicStatusValue)
      ) {
        return NextResponse.json(
          { error: "Status must be PENDING, WEAK, or COMPLETED" },
          { status: 400 }
        );
      }
      validatedStatus = status as TopicStatusValue;
    }

    if (backend.kind === "firebase") {
      const updated = await updateFirebaseTopicForApi(backend.context, cleanId, {
        confidence: validatedConfidence,
        status: validatedStatus ? TopicStatus[validatedStatus] : undefined,
      });
      if (!updated) {
        return NextResponse.json({ error: "Topic not found" }, { status: 404 });
      }
      return NextResponse.json(updated);
    }

    const existing = await prisma.topic.findUnique({
      where: { id: cleanId },
      include: { subject: true },
    });
    if (!existing || existing.subject.userId !== backend.userId) {
      return NextResponse.json({ error: "Topic not found" }, { status: 404 });
    }

    const updateData: Record<string, unknown> = {};
    if (validatedConfidence !== undefined) {
      updateData.confidence = validatedConfidence;
      if (validatedStatus === undefined && existing.status !== "COMPLETED") {
        // Topic status mapping: PENDING ("In Progress"), WEAK ("Needs Review"), COMPLETED ("Completed")
        updateData.status = validatedConfidence <= 2 ? "WEAK" : "PENDING";
      }
    }
    if (validatedStatus !== undefined) updateData.status = validatedStatus;

    const updated = await prisma.topic.update({ where: { id: cleanId }, data: updateData });
    return NextResponse.json(updated);
  } catch (error) {
    console.error("Error updating topic:", error);
    return NextResponse.json({ error: "Failed to update topic" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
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

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "ID required" }, { status: 400 });
    }

    if (backend.kind === "firebase") {
      const deleted = await deleteFirebaseTopicForApi(backend.context, id);
      if (!deleted) {
        return NextResponse.json({ error: "Topic not found" }, { status: 404 });
      }
      return NextResponse.json({ success: true });
    }

    const existing = await prisma.topic.findUnique({
      where: { id },
      include: { subject: true },
    });
    if (!existing || existing.subject.userId !== backend.userId) {
      return NextResponse.json({ error: "Topic not found" }, { status: 404 });
    }

    await prisma.$transaction(async (tx) => {
      await tx.flashcard.updateMany({
        where: { topicId: id, deck: { userId: backend.userId } },
        data: { topicId: null },
      });
      await tx.flashcardDeck.updateMany({
        where: { topicId: id, userId: backend.userId },
        data: { topicId: null },
      });

      await cascadeDeleteTopicStudyTasksInTx(tx, {
        userId: backend.userId,
        topicId: id,
      });

      await tx.topic.delete({ where: { id } });
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting topic:", error);
    return NextResponse.json({ error: "Failed to delete topic" }, { status: 500 });
  }
}