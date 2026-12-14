import { NextResponse } from "next/server";
import {
  createFirebaseTopicForApi,
  deleteFirebaseTopicForApi,
  updateFirebaseTopicForApi,
} from "@/lib/firebase/topic-data";
import { resolveSubjectApiBackend } from "@/lib/firebase/subject-data";
import { cascadeDeleteTopicStudyTasksInTx } from "@/lib/study/study-task-cleanup";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
  try {
    const backend = await resolveSubjectApiBackend(request);
    if (backend.kind === "unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { subjectId, name, confidence } = await request.json();
    if (backend.kind === "firebase") {
      const topic = await createFirebaseTopicForApi(
        backend.context,
        subjectId,
        name,
        confidence || 3
      );
      if (!topic) {
        return NextResponse.json({ error: "Subject not found" }, { status: 404 });
      }
      return NextResponse.json(topic);
    }

    const subject = await prisma.subject.findFirst({
      where: { id: subjectId, userId: backend.userId },
    });
    if (!subject) {
      return NextResponse.json({ error: "Subject not found" }, { status: 404 });
    }

    // Topic status mapping: PENDING ("In Progress"), WEAK ("Needs Review"), COMPLETED ("Completed")
    const topic = await prisma.topic.create({
      data: {
        subjectId,
        name,
        confidence: confidence || 3,
        status: (confidence || 3) <= 2 ? "WEAK" : "PENDING",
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

    const { id, confidence, status } = await request.json();
    if (backend.kind === "firebase") {
      const updated = await updateFirebaseTopicForApi(backend.context, id, {
        confidence,
        status,
      });
      if (!updated) {
        return NextResponse.json({ error: "Topic not found" }, { status: 404 });
      }
      return NextResponse.json(updated);
    }

    const existing = await prisma.topic.findUnique({
      where: { id },
      include: { subject: true },
    });
    if (!existing || existing.subject.userId !== backend.userId) {
      return NextResponse.json({ error: "Topic not found" }, { status: 404 });
    }

    const updateData: Record<string, unknown> = {};
    if (confidence !== undefined) {
      updateData.confidence = confidence;
      if (status === undefined && existing.status !== "COMPLETED") {
        // Topic status mapping: PENDING ("In Progress"), WEAK ("Needs Review"), COMPLETED ("Completed")
        updateData.status = confidence <= 2 ? "WEAK" : "PENDING";
      }
    }
    if (status !== undefined) updateData.status = status;

    const updated = await prisma.topic.update({ where: { id }, data: updateData });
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