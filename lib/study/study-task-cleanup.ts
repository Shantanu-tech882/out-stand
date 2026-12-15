/**
 * lib/study/study-task-cleanup.ts
 *
 * Shared helpers for cascading StudyTask/StudyPlan deletions when subjects or topics
 * are removed, and defensively filtering orphaned tasks on reads.
 */

export interface ActiveSubjectInput {
  id: string;
  name: string;
  topics?: Array<{ id: string }>;
}

export interface ActiveSubjectTaskIndex {
  subjectIds: Set<string>;
  topicIds: Set<string>;
  normalizedSubjectNames: Set<string>;
}

export interface StudyTaskLinkFields {
  subjectId?: string | null;
  topicId?: string | null;
  subjectName: string;
}

/** Normalizes subject names for case- and whitespace-insensitive comparison. */
export function normalizeSubjectName(name: string | null | undefined): string {
  return (name ?? "").trim().replace(/\s+/g, " ").toLowerCase();
}

/** Builds a fast lookup index of the user's active subjects and topics. */
export function buildActiveSubjectTaskIndex(
  subjects: ActiveSubjectInput[]
): ActiveSubjectTaskIndex {
  const subjectIds = new Set<string>();
  const topicIds = new Set<string>();
  const normalizedSubjectNames = new Set<string>();

  for (const subject of subjects) {
    subjectIds.add(subject.id);
    const normName = normalizeSubjectName(subject.name);
    if (normName) {
      normalizedSubjectNames.add(normName);
    }
    if (Array.isArray(subject.topics)) {
      for (const topic of subject.topics) {
        topicIds.add(topic.id);
      }
    }
  }

  return {
    subjectIds,
    topicIds,
    normalizedSubjectNames,
  };
}

/** Returns true only when a StudyTask still maps to an active subject/topic. */
export function isStudyTaskLinkedToActiveSubject(
  task: StudyTaskLinkFields,
  index: ActiveSubjectTaskIndex
): boolean {
  if (index.subjectIds.size === 0) {
    return false;
  }

  if (task.topicId && !index.topicIds.has(task.topicId)) {
    return false;
  }

  if (task.subjectId) {
    return index.subjectIds.has(task.subjectId);
  }

  if (task.topicId && index.topicIds.has(task.topicId)) {
    return true;
  }

  const normTaskSubject = normalizeSubjectName(task.subjectName);
  return normTaskSubject.length > 0 && index.normalizedSubjectNames.has(normTaskSubject);
}

/** Deletes any StudyPlan owned by the user that now has zero remaining tasks. */
export async function deleteEmptyStudyPlansInTx(
  tx: any,
  userId: string
): Promise<number> {
  const result = await tx.studyPlan.deleteMany({
    where: {
      userId,
      tasks: { none: {} },
    },
  });
  return result?.count ?? 0;
}

/**
 * Deletes all StudyTasks linked to a deleted subject (by subjectId, topicId, or
 * case-insensitive subjectName) and prunes any resulting empty StudyPlans.
 */
export async function cascadeDeleteSubjectStudyTasksInTx(
  tx: any,
  params: {
    userId: string;
    subjectId: string;
    subjectName: string;
    topicIds: string[];
  }
): Promise<{ deletedTasks: number; deletedPlans: number }> {
  const { userId, subjectId, subjectName, topicIds } = params;
  const trimmedName = subjectName.trim();

  const orConditions: Array<Record<string, unknown>> = [
    { subjectId },
    ...(topicIds.length > 0 ? [{ topicId: { in: topicIds } }] : []),
    { subjectName: { equals: subjectName, mode: "insensitive" } },
  ];

  if (trimmedName && trimmedName !== subjectName) {
    orConditions.push({
      subjectName: { equals: trimmedName, mode: "insensitive" },
    });
  }

  const deletedTasksResult = await tx.studyTask.deleteMany({
    where: {
      plan: { userId },
      OR: orConditions,
    },
  });

  const deletedPlans = await deleteEmptyStudyPlansInTx(tx, userId);

  return {
    deletedTasks: deletedTasksResult?.count ?? 0,
    deletedPlans,
  };
}

/**
 * Deletes all StudyTasks linked to a deleted topic and prunes any empty StudyPlans.
 */
export async function cascadeDeleteTopicStudyTasksInTx(
  tx: any,
  params: {
    userId: string;
    topicId: string;
  }
): Promise<{ deletedTasks: number; deletedPlans: number }> {
  const { userId, topicId } = params;

  const deletedTasksResult = await tx.studyTask.deleteMany({
    where: {
      topicId,
      plan: { userId },
    },
  });

  const deletedPlans = await deleteEmptyStudyPlansInTx(tx, userId);

  return {
    deletedTasks: deletedTasksResult?.count ?? 0,
    deletedPlans,
  };
}

/**
 * Cleans up all dependent StudyTask/StudyPlan rows and nullifies dangling
 * subjectId/topicId scalar links across Notes, Quizzes, Flashcards, and
 * TutorSessions before replacing/deleting subjects during onboarding save.
 */
export async function cleanupReplacedSubjectsDependentsInTx(
  tx: any,
  params: {
    userId: string;
    subjects: ActiveSubjectInput[];
  }
): Promise<{ deletedTasks: number; deletedPlans: number }> {
  const { userId, subjects } = params;
  if (!subjects || subjects.length === 0) {
    return { deletedTasks: 0, deletedPlans: 0 };
  }

  let deletedTasks = 0;
  let deletedPlans = 0;

  for (const subject of subjects) {
    const res = await cascadeDeleteSubjectStudyTasksInTx(tx, {
      userId,
      subjectId: subject.id,
      subjectName: subject.name,
      topicIds: Array.isArray(subject.topics) ? subject.topics.map((t) => t.id) : [],
    });
    deletedTasks += res.deletedTasks;
    deletedPlans += res.deletedPlans;
  }

  const subjectIds = subjects.map((s) => s.id);
  const topicIds = subjects.flatMap((s) =>
    Array.isArray(s.topics) ? s.topics.map((t) => t.id) : []
  );

  if (topicIds.length > 0) {
    if (tx.flashcard?.updateMany) {
      await tx.flashcard.updateMany({
        where: { topicId: { in: topicIds }, deck: { userId } },
        data: { topicId: null },
      });
    }
    if (tx.flashcardDeck?.updateMany) {
      await tx.flashcardDeck.updateMany({
        where: { topicId: { in: topicIds }, userId },
        data: { topicId: null },
      });
    }
    if (tx.note?.updateMany) {
      await tx.note.updateMany({
        where: { topicId: { in: topicIds }, userId },
        data: { topicId: null },
      });
    }
    if (tx.quiz?.updateMany) {
      await tx.quiz.updateMany({
        where: { topicId: { in: topicIds }, userId },
        data: { topicId: null },
      });
    }
    if (tx.tutorSession?.updateMany) {
      await tx.tutorSession.updateMany({
        where: { topicId: { in: topicIds }, userId },
        data: { topicId: null },
      });
    }
  }

  if (subjectIds.length > 0) {
    if (tx.flashcardDeck?.updateMany) {
      await tx.flashcardDeck.updateMany({
        where: { subjectId: { in: subjectIds }, userId },
        data: { subjectId: null },
      });
    }
    if (tx.note?.updateMany) {
      await tx.note.updateMany({
        where: { subjectId: { in: subjectIds }, userId },
        data: { subjectId: null },
      });
    }
    if (tx.quiz?.updateMany) {
      await tx.quiz.updateMany({
        where: { subjectId: { in: subjectIds }, userId },
        data: { subjectId: null },
      });
    }
    if (tx.tutorSession?.updateMany) {
      await tx.tutorSession.updateMany({
        where: { subjectId: { in: subjectIds }, userId },
        data: { subjectId: null },
      });
    }
  }

  return { deletedTasks, deletedPlans };
}
