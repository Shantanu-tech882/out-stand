import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import { prisma } from "@/lib/prisma";
import { triggerSpacedRepetitionOnCompletion } from "@/lib/spaced-repetition";
import { addXpAndCheckAchievements } from "@/lib/gamification";

export async function POST(request: Request) {
  try {
    const { user } = await getAuthenticatedUser(request);

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const { taskId, actualMinutes, durationMinutes, completed, subjectId } = body;

    const sessionMinutes =
      typeof actualMinutes === "number"
        ? actualMinutes
        : typeof durationMinutes === "number"
        ? durationMinutes
        : -1;

    if (sessionMinutes < 0) {
      return NextResponse.json(
        { error: "Valid actualMinutes duration is required" },
        { status: 400 }
      );
    }

    let updatedTask = null;

    // 1. If taskId is provided, verify ownership and update task session
    if (taskId) {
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

      // Update Task Session
      updatedTask = await prisma.studyTask.update({
        where: { id: taskId },
        data: {
          actualMinutes: Math.max(0, actualMinutes),
          completed: isCompleted,
          completedAt: completedAtValue,
        },
      });

      // Sync Topic Status & trigger spaced repetition if newly completed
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
            }).catch((srErr) => {
              console.error("Failed to trigger spaced repetition:", srErr);
            });
          }
        }
      }
    }

    // 2. Anti-farming XP guard:
    // Do not award flat +75 XP if session duration is trivial (< 10 minutes).
    // For sessions >= 10 minutes, scale XP proportionally (3 XP/min, capped at 75 XP).
    const xpToAward = sessionMinutes >= 10 ? Math.min(75, Math.floor(sessionMinutes * 3)) : 0;

    let gamification = null;
    if (xpToAward > 0) {
      gamification = await addXpAndCheckAchievements(
        user.id,
        xpToAward,
        "FOCUS_SESSION_COMPLETED"
      ).catch((gamificationErr) => {
        console.error("Failed to award focus session XP:", gamificationErr);
        return null;
      });
    }

    return NextResponse.json({
      success: true,
      actualMinutes: sessionMinutes,
      taskId: taskId || null,
      subjectId: subjectId || null,
      task: updatedTask,
      xpAwarded: xpToAward,
      gamification,
    });
  } catch (error) {
    console.error("Error recording study session:", error);
    return NextResponse.json(
      { error: "Failed to record study session" },
      { status: 500 }
    );
  }
}
