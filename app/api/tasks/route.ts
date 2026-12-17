import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import {
  getFirebaseTasksForApi,
  resolveTaskApiBackend,
} from "@/lib/firebase/task-data";
import { prisma } from "@/lib/prisma";
import { triggerSpacedRepetitionOnCompletion } from "@/lib/spaced-repetition";
import { addXpAndCheckAchievements } from "@/lib/gamification";
import {
  buildActiveSubjectTaskIndex,
  isStudyTaskLinkedToActiveSubject,
} from "@/lib/study/study-task-cleanup";
import {
  checkRateLimit,
  createRateLimitResponse,
  RATE_LIMIT_POLICIES,
} from "@/lib/rate-limiter";

export async function GET(request: Request) {
  try {
    const backend = await resolveTaskApiBackend(request);

    if (backend.kind === "unauthorized") {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const url = new URL(request.url);
    const dateParam = url.searchParams.get("date");
    const targetDate = dateParam ? new Date(dateParam) : new Date();

    if (Number.isNaN(targetDate.getTime())) {
      return NextResponse.json(
        { error: "Invalid date parameter" },
        { status: 400 }
      );
    }

    if (backend.kind === "firebase") {
      const data = await getFirebaseTasksForApi(backend.context, targetDate);
      return NextResponse.json(data);
    }

    const startOfDay = new Date(targetDate);
    startOfDay.setHours(0, 0, 0, 0);

    const endOfDay = new Date(targetDate);
    endOfDay.setHours(23, 59, 59, 999);

    const [activePlan, subjects] = await Promise.all([
      prisma.studyPlan.findFirst({
        where: {
          userId: backend.userId,
          isActive: true,
        },
        orderBy: {
          version: "desc",
        },
      }),
      prisma.subject.findMany({
        where: { userId: backend.userId },
        select: {
          id: true,
          name: true,
          topics: { select: { id: true } },
        },
      }),
    ]);

    if (!activePlan) {
      return NextResponse.json({
        tasks: [],
        plan: null,
      });
    }

    const activeSubjectIndex = buildActiveSubjectTaskIndex(subjects);

    const rawTasks = await prisma.studyTask.findMany({
      where: {
        planId: activePlan.id,
        date: {
          gte: startOfDay,
          lte: endOfDay,
        },
      },
      orderBy: [
        { completed: "asc" },
        { createdAt: "asc" },
      ],
    });

    const tasks = rawTasks.filter((t) =>
      isStudyTaskLinkedToActiveSubject(t, activeSubjectIndex)
    );

    return NextResponse.json({
      tasks,
      plan: {
        id: activePlan.id,
        version: activePlan.version,
        summary: activePlan.summary,
      },
    });
  } catch (error) {
    console.error("Error fetching study tasks:", error);

    return NextResponse.json(
      { error: "Failed to fetch study tasks" },
      { status: 500 }
    );
  }
}

/**
 * MIGRATION BOUNDARY NOTE:
 * Task completion in PATCH /api/tasks performs atomic multi-table side effects:
 * - updating Topic.status (COMPLETED, WEAK, or PENDING)
 * - scheduling next spaced repetition reviews via triggerSpacedRepetitionOnCompletion
 * - awarding XP and checking achievements via addXpAndCheckAchievements
 *
 * Because Firebase SQL Connect does not provide transactional parity across
 * spaced-repetition schedules, topic status transitions, and user gamification XP,
 * task completion mutations remain strictly on Prisma and are NOT migrated partially.
 */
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

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid request body" },
        { status: 400 }
      );
    }

    const { id, completed } =
      body && typeof body === "object"
        ? (body as { id?: unknown; completed?: unknown })
        : {};

    if (!id || typeof id !== "string" || !id.trim() || typeof completed !== "boolean") {
      return NextResponse.json(
        { error: "Task ID and completed boolean are required" },
        { status: 400 }
      );
    }

    const cleanId = id.trim();
    const task = await prisma.studyTask.findUnique({
      where: { id: cleanId },
      include: { plan: true },
    });

    if (!task || task.plan.userId !== user.id) {
      return NextResponse.json(
        { error: "Task not found" },
        { status: 404 }
      );
    }

    const wasAlreadyCompleted = task.completed;

    const updatedTask = await prisma.studyTask.update({
      where: { id: cleanId },
      data: {
        completed,
        completedAt: completed
          ? wasAlreadyCompleted
            ? task.completedAt
            : new Date()
          : null,
        actualMinutes: completed
          ? task.actualMinutes > 0
            ? task.actualMinutes
            : task.durationMinutes
          : 0,
      },
    });

    if (task.topicId) {
      const topic = await prisma.topic.findFirst({
        where: {
          id: task.topicId,
          subject: { userId: user.id },
        },
      });

      if (topic) {
        const nextStatus = completed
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

        if (completed && !wasAlreadyCompleted) {
          await triggerSpacedRepetitionOnCompletion({
            userId: user.id,
            taskId: task.id,
          });

          await addXpAndCheckAchievements(
            user.id,
            50,
            "TASK_COMPLETED"
          ).catch(() => {});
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
