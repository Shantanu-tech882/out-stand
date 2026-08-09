import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { subjectId, name, confidence } = await request.json();

    // Enforce ownership: Check subject belongs to user
    const subject = await prisma.subject.findFirst({
      where: { id: subjectId, userId: user.id },
    });

    if (!subject) {
      return NextResponse.json({ error: "Subject not found" }, { status: 404 });
    }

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
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id, confidence, status } = await request.json();

    // Enforce ownership check via Subject
    const existing = await prisma.topic.findUnique({
      where: { id },
      include: { subject: true },
    });

    if (!existing || existing.subject.userId !== user.id) {
      return NextResponse.json({ error: "Topic not found" }, { status: 404 });
    }

    // Build update data
    const updateData: Record<string, unknown> = {};
    if (confidence !== undefined) {
      updateData.confidence = confidence;
      // Auto-set status based on confidence if not explicitly provided
      // and the topic isn't already completed
      if (status === undefined && existing.status !== "COMPLETED") {
        updateData.status = confidence <= 2 ? "WEAK" : "PENDING";
      }
    }
    if (status !== undefined) {
      updateData.status = status;
    }

    const updated = await prisma.topic.update({
      where: { id },
      data: updateData,
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("Error updating topic:", error);
    return NextResponse.json({ error: "Failed to update topic" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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

    await prisma.topic.delete({
      where: { id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting topic:", error);
    return NextResponse.json({ error: "Failed to delete topic" }, { status: 500 });
  }
}
