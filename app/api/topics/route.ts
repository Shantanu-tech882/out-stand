import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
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

    const subject = await prisma.subject.findFirst({
      where: { id: cleanSubjectId, userId: user.id },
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

    const existing = await prisma.topic.findUnique({
      where: { id: cleanId },
      include: { subject: true },
    });
    if (!existing || existing.subject.userId !== user.id) {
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

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "ID required" }, { status: 400 });
    }

    const existing = await prisma.topic.findUnique({
      where: { id },
      include: { subject: true },
    });
    if (!existing || existing.subject.userId !== user.id) {
      return NextResponse.json({ error: "Topic not found" }, { status: 404 });
    }

    await prisma.$transaction(async (tx) => {
      await tx.flashcard.updateMany({
        where: { topicId: id, deck: { userId: user.id } },
        data: { topicId: null },
      });
      await tx.flashcardDeck.updateMany({
        where: { topicId: id, userId: user.id },
        data: { topicId: null },
      });

      await cascadeDeleteTopicStudyTasksInTx(tx, {
        userId: user.id,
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