import { prisma } from "@/lib/prisma";

// Review intervals in days: Review 1 (+1d), Review 2 (+3d), Review 3 (+7d), Review 4 (+14d)
export const REVIEW_INTERVALS_DAYS = [1, 3, 7, 14];

/**
 * Calculates the next review date based on the current review stage.
 * Returns null if reviewStage >= 5 (Topic Mastered).
 */
export function calculateNextReviewDate(baseDate: Date, reviewStage: number): Date | null {
  if (reviewStage >= 5) {
    return null;
  }
  const stageIndex = Math.max(0, Math.min(reviewStage - 1, REVIEW_INTERVALS_DAYS.length - 1));
  const daysToAdd = REVIEW_INTERVALS_DAYS[stageIndex] || 1;

  const targetDate = new Date(baseDate.getTime() + daysToAdd * 86400000);
  const dateStr = targetDate.toISOString().split("T")[0];
  return new Date(dateStr + "T00:00:00.000Z");
}

interface TriggerSpacedRepetitionOptions {
  userId: string;
  taskId: string;
}

/**
 * Handles spaced repetition updates when a study or review task is completed.
 * Terminal State: When stage reaches 5, nextReviewAt is set to null and no further reviews are scheduled.
 */
export async function triggerSpacedRepetitionOnCompletion({
  userId,
  taskId,
}: TriggerSpacedRepetitionOptions) {
  try {
    const task = await prisma.studyTask.findUnique({
      where: { id: taskId },
      include: {
        plan: true,
      },
    });

    if (!task || task.plan.userId !== userId || !task.topicId) {
      return null;
    }

    const topic = await prisma.topic.findUnique({
      where: { id: task.topicId },
      include: { subject: true },
    });

    if (!topic || topic.subject.userId !== userId) {
      return null;
    }

    const now = new Date();
    const currentStage = topic.reviewStage || 0;
    const nextStage = Math.min(5, currentStage + 1);
    const nextReviewAt = calculateNextReviewDate(now, nextStage);

    // Update Topic model (Stage 5 = Mastered terminal state)
    const updatedTopic = await prisma.topic.update({
      where: { id: topic.id },
      data: {
        reviewStage: nextStage,
        lastReviewedAt: now,
        nextReviewAt,
        status: nextStage >= 4 ? "COMPLETED" : topic.status,
      },
    });

    // Auto-schedule review task in user's active StudyPlan if nextReviewAt exists (stage < 5)
    if (nextReviewAt && task.planId) {
      const activePlan = await prisma.studyPlan.findFirst({
        where: { userId, isActive: true },
      });

      if (activePlan) {
        const nextReviewDateStr = nextReviewAt.toISOString().split("T")[0];

        // Check if duplicate review task already exists on target date
        const existingTasksOnDate = await prisma.studyTask.findMany({
          where: {
            planId: activePlan.id,
            topicId: topic.id,
            completed: false,
          },
        });

        const isDuplicate = existingTasksOnDate.some(
          (t) => t.date.toISOString().split("T")[0] === nextReviewDateStr
        );

        if (!isDuplicate) {
          await prisma.studyTask.create({
            data: {
              planId: activePlan.id,
              subjectId: topic.subjectId,
              topicId: topic.id,
              title: `Review: ${topic.name}`,
              subjectName: topic.subject.name,
              date: nextReviewAt,
              durationMinutes: 30,
              priority: "REVIEW",
              taskType: "REVIEW",
              reason: `Spaced Repetition Review (Stage ${nextStage})`,
              completed: false,
            },
          });
        }
      }
    }

    return updatedTopic;
  } catch (error) {
    console.error("Error updating spaced repetition review:", error);
    return null;
  }
}
