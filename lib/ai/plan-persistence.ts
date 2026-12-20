import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { withSerializableRetry } from "@/lib/ai/credit-engine";
import { normalizeSubjectName } from "@/lib/study/study-task-cleanup";
import type { AIPlanResponse, PriorityLevel } from "@smartstudy/shared";

export async function persistValidatedStudyPlan(
  userId: string,
  validatedPlan: AIPlanResponse,
  options?: { tx?: Prisma.TransactionClient }
) {
  // 1. Fetch user's valid subject and topic IDs to verify ownership
  const userSubjects = await prisma.subject.findMany({
    where: { userId },
    select: { id: true, name: true },
  });
  const validSubjectIds = new Set(userSubjects.map((s) => s.id));
  const subjectIdByNormalizedName = new Map(
    userSubjects.map((s) => [normalizeSubjectName(s.name), s.id])
  );

  const userTopics = await prisma.topic.findMany({
    where: { subject: { userId } },
    select: { id: true, subjectId: true },
  });
  const validTopicIds = new Set(userTopics.map((t) => t.id));
  const topicSubjectMap = new Map(userTopics.map((t) => [t.id, t.subjectId]));

  // Prepare task creation payload, merging multiple same-day tasks for the same (date, subjectId, topicId)
  const taskMap = new Map<string, {
    subjectId: string | null;
    topicId: string | null;
    title: string;
    subjectName: string;
    date: Date;
    durationMinutes: number;
    priority: PriorityLevel;
    taskType: "STUDY" | "REVIEW" | "PRACTICE" | "CRAM";
    reason: string | null;
    completed: boolean;
  }>();

  for (const task of validatedPlan.tasks) {
    const validTopicId =
      task.topicId && validTopicIds.has(task.topicId) ? task.topicId : null;
    const resolvedSubjectId =
      (task.subjectId && validSubjectIds.has(task.subjectId)
        ? task.subjectId
        : null) ??
      (validTopicId ? topicSubjectMap.get(validTopicId) ?? null : null) ??
      subjectIdByNormalizedName.get(normalizeSubjectName(task.subjectName)) ??
      null;

    const priorityValue: PriorityLevel =
      task.priority === "HIGH"
        ? "HIGH"
        : task.priority === "REVIEW"
        ? "REVIEW"
        : "MEDIUM";

    const dateKey = new Date(task.date).toISOString().split("T")[0];
    const key = `${dateKey}_${resolvedSubjectId ?? task.subjectName}_${validTopicId ?? task.title}`;

    const existing = taskMap.get(key);
    if (existing) {
      // Merge durationMinutes into a single row for that day
      existing.durationMinutes += (task.durationMinutes || 30);
      if (priorityValue === "HIGH") existing.priority = "HIGH";
      if (!existing.reason && task.reason) existing.reason = task.reason;
    } else {
      taskMap.set(key, {
        subjectId: resolvedSubjectId,
        topicId: validTopicId,
        title: task.title,
        subjectName: task.subjectName,
        date: new Date(task.date),
        durationMinutes: task.durationMinutes || 30,
        priority: priorityValue,
        taskType: (task.taskType as any) || "STUDY",
        reason: task.reason || null,
        completed: false,
      });
    }
  }

  const taskCreateData = Array.from(taskMap.values());

  // 2. Perform atomic version increment & activation inside caller tx or a dedicated transaction
  const writePlan = async (tx: Prisma.TransactionClient) => {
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
    return await tx.studyPlan.create({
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
  };

  if (options?.tx) {
    return await writePlan(options.tx);
  }

  return await withSerializableRetry(writePlan);
}
