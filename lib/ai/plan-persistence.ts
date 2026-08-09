import { prisma } from "@/lib/prisma";
import type { AIPlanResponse } from "../validations/ai-plan";
import type { PriorityLevel } from "@prisma/client";

export async function persistValidatedStudyPlan(
  userId: string,
  validatedPlan: AIPlanResponse
) {
  // 1. Fetch user's valid subject and topic IDs to verify ownership
  const userSubjects = await prisma.subject.findMany({
    where: { userId },
    select: { id: true, name: true },
  });
  const validSubjectIds = new Set(userSubjects.map((s) => s.id));

  const userTopics = await prisma.topic.findMany({
    where: { subject: { userId } },
    select: { id: true, subjectId: true },
  });
  const validTopicIds = new Set(userTopics.map((t) => t.id));

  // Prepare task creation payload
  const taskCreateData = validatedPlan.tasks.map((task) => {
    const isSubjectValid =
      task.subjectId && validSubjectIds.has(task.subjectId);
    const isTopicValid = task.topicId && validTopicIds.has(task.topicId);

    const priorityValue: PriorityLevel =
      task.priority === "HIGH"
        ? "HIGH"
        : task.priority === "REVIEW"
        ? "REVIEW"
        : "MEDIUM";

    return {
      subjectId: isSubjectValid ? task.subjectId : null,
      topicId: isTopicValid ? task.topicId : null,
      title: task.title,
      subjectName: task.subjectName,
      date: new Date(task.date),
      durationMinutes: task.durationMinutes || 30,
      priority: priorityValue,
      taskType: task.taskType || "STUDY",
      reason: task.reason || null,
      completed: false,
    };
  });

  // 2. Perform atomic version increment & activation in a transaction
  return await prisma.$transaction(async (tx) => {
    // Find current highest version for this user
    const currentMaxPlan = await tx.studyPlan.findFirst({
      where: { userId },
      orderBy: { version: "desc" },
      select: { version: true },
    });

    const nextVersion = (currentMaxPlan?.version || 0) + 1;

    // Deactivate existing active plans
    await tx.studyPlan.updateMany({
      where: { userId, isActive: true },
      data: { isActive: false },
    });

    // Create new active StudyPlan with nested tasks
    const newPlan = await tx.studyPlan.create({
      data: {
        userId,
        version: nextVersion,
        isActive: true,
        summary: validatedPlan.summary,
        tasks: {
          create: taskCreateData,
        },
      },
      include: {
        tasks: {
          orderBy: { date: "asc" },
        },
      },
    });

    return newPlan;
  });
}
