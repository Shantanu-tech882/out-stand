import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { triggerSpacedRepetitionOnCompletion } from "@/lib/spaced-repetition";

export async function POST(request: Request) {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { taskId, actualMinutes, completed } = await request.json();

    if (!taskId || typeof actualMinutes !== "number") {
      return NextResponse.json(
        { error: "Task ID and actualMinutes duration are required" },
        { status: 400 }
      );
    }

    // 1. Verify Task Ownership
    const task = await prisma.studyTask.findUnique({
      where: { id: taskId },
      include: { plan: true },
    });

    if (!task || task.plan.userId !== user.id) {
      return NextResponse.json(
        { error: "Task not found or access denied" },
        { status: 404 }
      );
    }

    const wasAlreadyCompleted = task.completed;
    const isCompleted = typeof completed === "boolean" ? completed : true;
    const completedAtValue = isCompleted
      ? wasAlreadyCompleted && task.completedAt
        ? task.completedAt
        : new Date()
      : null;

    // 2. Update Task Session
    const updatedTask = await prisma.studyTask.update({
      where: { id: taskId },
      data: {
        actualMinutes: Math.max(0, actualMinutes),
        completed: isCompleted,
        completedAt: completedAtValue,
      },
    });

    // 3. Sync Topic Status & trigger spaced repetition if newly completed
    if (task.topicId) {
      const topic = await prisma.topic.findUnique({
        where: { id: task.topicId },
      });

      if (topic) {
        const nextStatus = isCompleted
          ? "COMPLETED"
          : topic.confidence <= 2
          ? "WEAK"
          : "PENDING";

        await prisma.topic.update({
          where: { id: task.topicId },
          data: { status: nextStatus },
        });

        // Trigger spaced repetition ONLY on initial completion
        if (isCompleted && !wasAlreadyCompleted) {
          await triggerSpacedRepetitionOnCompletion({
            userId: user.id,
            taskId: task.id,
          });
        }
      }
    }

    return NextResponse.json({
      success: true,
      task: updatedTask,
    });
  } catch (error) {
    console.error("Error recording study session:", error);
    return NextResponse.json(
      { error: "Failed to record study session" },
      { status: 500 }
    );
  }
}
