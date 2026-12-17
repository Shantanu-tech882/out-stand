import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import { prisma } from "@/lib/prisma";
import { triggerSpacedRepetitionOnCompletion } from "@/lib/spaced-repetition";
import { addXpAndCheckAchievements } from "@/lib/gamification";
import { validateSameOrigin } from "@/lib/security/csrf";
import {
  checkRateLimit,
  createRateLimitResponse,
  RATE_LIMIT_POLICIES,
} from "@/lib/rate-limiter";

const MAX_SESSION_MINUTES = 1440;

function parseSessionMinutes(
  actualMinutes: unknown,
  durationMinutes: unknown
): number | null {
  const raw = actualMinutes !== undefined ? actualMinutes : durationMinutes;
  if (
    typeof raw !== "number" ||
    !Number.isFinite(raw) ||
    !Number.isInteger(raw) ||
    raw < 0 ||
    raw > MAX_SESSION_MINUTES
  ) {
    return null;
  }
  return raw;
}

export async function POST(request: Request) {
  try {
    const csrf = validateSameOrigin(request);
    if (!csrf.ok) {
      return csrf.response;
    }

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

    let body: Record<string, unknown>;
    try {
      body = (await request.json()) as Record<string, unknown>;
      if (!body || typeof body !== "object" || Array.isArray(body)) {
        return NextResponse.json(
          { error: "Invalid request payload" },
          { status: 400 }
        );
      }
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON payload" },
        { status: 400 }
      );
    }

    const { taskId, actualMinutes, durationMinutes, completed, subjectId, topicId } = body;

    const sessionMinutes = parseSessionMinutes(actualMinutes, durationMinutes);
    if (sessionMinutes === null) {
      return NextResponse.json(
        {
          error:
            "Valid session duration (whole minutes between 0 and 1440) is required",
        },
        { status: 400 }
      );
    }

    const cleanTaskId =
      typeof taskId === "string" && taskId.trim() ? taskId.trim() : null;
    if (taskId !== undefined && taskId !== null && !cleanTaskId) {
      return NextResponse.json(
        { error: "Invalid taskId parameter" },
        { status: 400 }
      );
    }

    const cleanSubjectId =
      typeof subjectId === "string" && subjectId.trim() ? subjectId.trim() : null;
    if (subjectId !== undefined && subjectId !== null && !cleanSubjectId && subjectId !== "") {
      return NextResponse.json(
        { error: "Invalid subjectId parameter" },
        { status: 400 }
      );
    }

    const cleanTopicId =
      typeof topicId === "string" && topicId.trim() ? topicId.trim() : null;
    if (topicId !== undefined && topicId !== null && !cleanTopicId && topicId !== "") {
      return NextResponse.json(
        { error: "Invalid topicId parameter" },
        { status: 400 }
      );
    }

    if (cleanSubjectId) {
      const ownedSubject = await prisma.subject.findFirst({
        where: { id: cleanSubjectId, userId: user.id },
        select: { id: true },
      });
      if (!ownedSubject) {
        return NextResponse.json(
          { error: "Subject not found or access denied" },
          { status: 404 }
        );
      }
    }

    if (cleanTopicId) {
      const ownedTopic = await prisma.topic.findFirst({
        where: { id: cleanTopicId, subject: { userId: user.id } },
        select: { id: true },
      });
      if (!ownedTopic) {
        return NextResponse.json(
          { error: "Topic not found or access denied" },
          { status: 404 }
        );
      }
    }

    let updatedTask = null;
    let taskAlreadyRewarded = false;

    // 1. If taskId is provided, verify ownership and update task session
    if (cleanTaskId) {
      const task = await prisma.studyTask.findUnique({
        where: { id: cleanTaskId },
        include: { plan: true },
      });

      if (!task || task.plan.userId !== user.id) {
        return NextResponse.json(
          { error: "Task not found or access denied" },
          { status: 404 }
        );
      }

      const wasAlreadyCompleted = task.completed;
      taskAlreadyRewarded = wasAlreadyCompleted;
      const isCompleted = typeof completed === "boolean" ? completed : true;
      const completedAtValue = isCompleted
        ? wasAlreadyCompleted && task.completedAt
          ? task.completedAt
          : new Date()
        : null;

      // Update Task Session using validated finite integer sessionMinutes
      updatedTask = await prisma.studyTask.update({
        where: { id: cleanTaskId },
        data: {
          actualMinutes: sessionMinutes,
          completed: isCompleted,
          completedAt: completedAtValue,
        },
      });

      // Sync Topic Status & trigger spaced repetition if newly completed
      if (task.topicId) {
        const topic = await prisma.topic.findFirst({
          where: {
            id: task.topicId,
            subject: { userId: user.id },
          },
        });

        if (topic) {
          const nextStatus = isCompleted
            ? "COMPLETED"
            : topic.confidence <= 2
            ? "WEAK"
            : "PENDING";

          await prisma.topic.updateMany({
            where: {
              id: task.topicId,
              subject: { userId: user.id },
            },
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
    // - Never re-award XP for completing the same task twice
    // - Never award XP if session duration is trivial (< 10 minutes)
    // - Enforce a 5-minute cooldown between unlinked focus session XP rewards
    // - Scale XP proportionally (3 XP/min, capped at 75 XP)
    const FOCUS_XP_COOLDOWN_MS = 300_000;
    let xpToAward =
      sessionMinutes >= 10 && !taskAlreadyRewarded
        ? Math.min(75, Math.floor(sessionMinutes * 3))
        : 0;
    let alreadyRewarded = taskAlreadyRewarded;

    if (xpToAward > 0 && !cleanTaskId) {
      const xpCooldown = await checkRateLimit(`user:${user.id}:focus_xp_cooldown`, {
        limit: 1,
        windowMs: FOCUS_XP_COOLDOWN_MS,
      });
      if (!xpCooldown.allowed) {
        xpToAward = 0;
        alreadyRewarded = true;
      }
    }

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
      taskId: cleanTaskId,
      subjectId: cleanSubjectId,
      task: updatedTask,
      xpAwarded: xpToAward,
      alreadyRewarded,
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
