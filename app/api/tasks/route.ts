import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { triggerSpacedRepetitionOnCompletion } from "@/lib/spaced-repetition";
import { addXpAndCheckAchievements } from "@/lib/gamification";

export async function PATCH(request: Request) {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id, completed } = await request.json();

    if (!id || typeof completed !== "boolean") {
      return NextResponse.json(
        { error: "Task ID and completed boolean are required" },
        { status: 400 }
      );
    }

    // Verify task ownership through StudyPlan
    const task = await prisma.studyTask.findUnique({
      where: { id },
      include: { plan: true },
    });

    if (!task || task.plan.userId !== user.id) {
      return NextResponse.json({ error: "Task not found" }, { status: 404 });
    }

    const wasAlreadyCompleted = task.completed;

    const updatedTask = await prisma.studyTask.update({
      where: { id },
      data: {
        completed,
        completedAt: completed ? (wasAlreadyCompleted ? task.completedAt : new Date()) : null,
        actualMinutes: completed
          ? task.actualMinutes > 0
            ? task.actualMinutes
            : task.durationMinutes
          : 0,
      },
    });

    // If newly completed and associated with a topic, sync topic status and trigger spaced repetition
    if (task.topicId) {
      const topic = await prisma.topic.findUnique({
        where: { id: task.topicId },
      });

      if (topic) {
        const nextStatus = completed
          ? "COMPLETED"
          : topic.confidence <= 2
          ? "WEAK"
          : "PENDING";

        await prisma.topic.update({
          where: { id: task.topicId },
          data: { status: nextStatus },
        });

        // Trigger spaced repetition ONLY on initial completion (not repeated requests)
        if (completed && !wasAlreadyCompleted) {
          await triggerSpacedRepetitionOnCompletion({
            userId: user.id,
            taskId: task.id,
          });
          await addXpAndCheckAchievements(user.id, 50, "TASK_COMPLETED").catch(() => {});
        }
      }
    }

    return NextResponse.json(updatedTask);
  } catch (error) {
    console.error("Error updating study task completion:", error);
    return NextResponse.json(
      { error: "Failed to update study task" },
      { status: 500 }
    );
  }
}
