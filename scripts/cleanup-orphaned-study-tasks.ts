/**
 * scripts/cleanup-orphaned-study-tasks.ts
 *
 * Idempotent one-time cleanup script that removes StudyTask rows whose
 * subject/topic no longer exists for that user, then prunes any StudyPlan
 * records left with 0 remaining tasks.
 *
 * Usage: npx tsx scripts/cleanup-orphaned-study-tasks.ts
 */

import {
  buildActiveSubjectTaskIndex,
  isStudyTaskLinkedToActiveSubject,
  type ActiveSubjectInput,
  type ActiveSubjectTaskIndex,
} from "../lib/study/study-task-cleanup";

export interface OrphanedStudyTaskCleanupResult {
  inspectedTasks: number;
  deletedTasks: number;
  deletedPlans: number;
}

const EMPTY_INDEX: ActiveSubjectTaskIndex = {
  subjectIds: new Set<string>(),
  topicIds: new Set<string>(),
  normalizedSubjectNames: new Set<string>(),
};

export async function cleanupOrphanedStudyTasks(
  dbClient: any
): Promise<OrphanedStudyTaskCleanupResult> {
  const [subjects, tasks] = await Promise.all([
    dbClient.subject.findMany({
      select: {
        id: true,
        userId: true,
        name: true,
        topics: {
          select: { id: true },
        },
      },
    }),
    dbClient.studyTask.findMany({
      select: {
        id: true,
        subjectId: true,
        topicId: true,
        subjectName: true,
        plan: {
          select: { userId: true },
        },
      },
    }),
  ]);

  const subjectsByUser = new Map<string, ActiveSubjectInput[]>();
  for (const subject of subjects) {
    const existing = subjectsByUser.get(subject.userId) ?? [];
    existing.push({
      id: subject.id,
      name: subject.name,
      topics: subject.topics ?? [],
    });
    subjectsByUser.set(subject.userId, existing);
  }

  const indexByUser = new Map<string, ActiveSubjectTaskIndex>();
  subjectsByUser.forEach((userSubjects, userId) => {
    indexByUser.set(userId, buildActiveSubjectTaskIndex(userSubjects));
  });

  const orphanedTaskIds: string[] = [];
  for (const task of tasks) {
    const ownerId: string | undefined = task.plan?.userId;
    const index = ownerId ? indexByUser.get(ownerId) ?? EMPTY_INDEX : EMPTY_INDEX;
    if (!isStudyTaskLinkedToActiveSubject(task, index)) {
      orphanedTaskIds.push(task.id);
    }
  }

  let deletedTasks = 0;
  let deletedPlans = 0;

  await dbClient.$transaction(async (tx: any) => {
    if (orphanedTaskIds.length > 0) {
      const deletedTaskRes = await tx.studyTask.deleteMany({
        where: { id: { in: orphanedTaskIds } },
      });
      deletedTasks = deletedTaskRes?.count ?? orphanedTaskIds.length;
    }

    const deletedPlanRes = await tx.studyPlan.deleteMany({
      where: {
        tasks: { none: {} },
      },
    });
    deletedPlans = deletedPlanRes?.count ?? 0;
  });

  return {
    inspectedTasks: tasks.length,
    deletedTasks,
    deletedPlans,
  };
}

async function main() {
  const { prisma } = await import("../lib/prisma");
  try {
    console.log("Scanning StudyTask and StudyPlan tables for orphaned records...");
    const result = await cleanupOrphanedStudyTasks(prisma);
    console.log(
      `Cleanup complete: inspected=${result.inspectedTasks}, removedTasks=${result.deletedTasks}, removedEmptyPlans=${result.deletedPlans}`
    );
  } finally {
    await prisma.$disconnect();
  }
}

const isDirectExecution =
  typeof process !== "undefined" &&
  Array.isArray(process.argv) &&
  process.argv[1]?.replace(/\\/g, "/").endsWith("scripts/cleanup-orphaned-study-tasks.ts");

if (isDirectExecution) {
  main().catch((err) => {
    console.error("Orphaned study task cleanup failed:", err);
    process.exit(1);
  });
}
