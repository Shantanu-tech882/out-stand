import {
  deleteMyStudyPlan,
  deleteMyStudyTask,
  getMyFlashcardDecks,
  getMyStudyPlans,
  updateMyFlashcard,
  updateMyFlashcardDeck,
} from "../../dataconnect-generated/admin";
import { normalizeSubjectName } from "../study/study-task-cleanup";
import type { FirebaseDataConnectContext } from "./data-connect";
import { toDataConnectUuid } from "./subject-data";

export interface FirebaseCascadeDeps {
  getMyStudyPlans: typeof getMyStudyPlans;
  deleteMyStudyTask: typeof deleteMyStudyTask;
  deleteMyStudyPlan: typeof deleteMyStudyPlan;
  getMyFlashcardDecks: typeof getMyFlashcardDecks;
  updateMyFlashcardDeck: typeof updateMyFlashcardDeck;
  updateMyFlashcard: typeof updateMyFlashcard;
}

const DEFAULT_CASCADE_DEPS: FirebaseCascadeDeps = {
  getMyStudyPlans,
  deleteMyStudyTask,
  deleteMyStudyPlan,
  getMyFlashcardDecks,
  updateMyFlashcardDeck,
  updateMyFlashcard,
};

function resolveCascadeDeps(
  overrides?: Partial<FirebaseCascadeDeps>
): FirebaseCascadeDeps {
  return { ...DEFAULT_CASCADE_DEPS, ...overrides };
}

async function fetchAllPlans(
  context: FirebaseDataConnectContext,
  deps: FirebaseCascadeDeps
) {
  const plans = [];
  const pageSize = 50;
  let offset = 0;

  while (true) {
    const res = await deps.getMyStudyPlans(
      context.dataConnect,
      { limit: pageSize, offset },
      context.userOptions
    );
    const batch = res.data.studyPlans ?? [];
    plans.push(...batch);
    if (batch.length < pageSize) break;
    offset += pageSize;
  }

  return plans;
}

async function fetchAllDecks(
  context: FirebaseDataConnectContext,
  deps: FirebaseCascadeDeps
) {
  const decks = [];
  const pageSize = 50;
  let offset = 0;

  while (true) {
    const res = await deps.getMyFlashcardDecks(
      context.dataConnect,
      { limit: pageSize, offset },
      context.userOptions
    );
    const batch = res.data.flashcardDecks ?? [];
    decks.push(...batch);
    if (batch.length < pageSize) break;
    offset += pageSize;
  }

  return decks;
}

/**
 * Mirrors Prisma subject deletion cleanup for Firebase Data Connect:
 * deletes matching StudyTasks (by subjectId, topicId, or case-insensitive subjectName),
 * prunes any resulting 0-task StudyPlans, and unlinks FlashcardDeck / Flashcard references.
 */
export async function cascadeDeleteFirebaseSubjectDependents(
  context: FirebaseDataConnectContext,
  params: {
    subjectId: string;
    subjectName: string;
    topicIds: string[];
  },
  depOverrides?: Partial<FirebaseCascadeDeps>
): Promise<{
  deletedTasks: number;
  deletedPlans: number;
  unlinkedDecks: number;
  unlinkedCards: number;
}> {
  const deps = resolveCascadeDeps(depOverrides);
  const normalizedSubjectId = toDataConnectUuid(params.subjectId);
  const normalizedTopicIds = new Set(
    params.topicIds
      .map((id) => toDataConnectUuid(id))
      .filter((id): id is string => Boolean(id))
  );
  const normalizedSubjectName = normalizeSubjectName(params.subjectName);

  const [plans, decks] = await Promise.all([
    fetchAllPlans(context, deps),
    fetchAllDecks(context, deps),
  ]);

  let deletedTasks = 0;
  let deletedPlans = 0;

  for (const plan of plans) {
    const tasks = plan.tasks ?? [];
    let remainingCount = tasks.length;

    for (const task of tasks) {
      const taskSubjectId = task.subjectId
        ? toDataConnectUuid(task.subjectId)
        : null;
      const taskTopicId = task.topicId ? toDataConnectUuid(task.topicId) : null;
      const matchesSubjectId =
        Boolean(normalizedSubjectId) && taskSubjectId === normalizedSubjectId;
      const matchesTopicId =
        Boolean(taskTopicId) && normalizedTopicIds.has(taskTopicId!);
      const matchesSubjectName =
        Boolean(normalizedSubjectName) &&
        normalizeSubjectName(task.subjectName) === normalizedSubjectName;

      if (matchesSubjectId || matchesTopicId || matchesSubjectName) {
        const taskId = toDataConnectUuid(task.id);
        if (taskId) {
          await deps.deleteMyStudyTask(
            context.dataConnect,
            { id: taskId },
            context.userOptions
          );
          deletedTasks += 1;
          remainingCount -= 1;
        }
      }
    }

    if (remainingCount === 0) {
      const planId = toDataConnectUuid(plan.id);
      if (planId) {
        await deps.deleteMyStudyPlan(
          context.dataConnect,
          { id: planId },
          context.userOptions
        );
        deletedPlans += 1;
      }
    }
  }

  let unlinkedDecks = 0;
  let unlinkedCards = 0;

  for (const deck of decks) {
    for (const card of deck.cards ?? []) {
      const cardTopicId = card.topicId ? toDataConnectUuid(card.topicId) : null;
      if (cardTopicId && normalizedTopicIds.has(cardTopicId)) {
        const cardId = toDataConnectUuid(card.id);
        if (cardId) {
          await deps.updateMyFlashcard(
            context.dataConnect,
            {
              id: cardId,
              topicId: null,
              front: card.front,
              back: card.back,
              reviewStage: card.reviewStage,
              lastReviewedAt: card.lastReviewedAt ?? null,
              nextReviewAt: card.nextReviewAt ?? null,
            },
            context.userOptions
          );
          unlinkedCards += 1;
        }
      }
    }

    const deckSubjectId = deck.subjectId
      ? toDataConnectUuid(deck.subjectId)
      : null;
    const deckTopicId = deck.topicId ? toDataConnectUuid(deck.topicId) : null;
    const clearSubject =
      Boolean(normalizedSubjectId) && deckSubjectId === normalizedSubjectId;
    const clearTopic =
      Boolean(deckTopicId) && normalizedTopicIds.has(deckTopicId!);

    if (clearSubject || clearTopic) {
      const deckId = toDataConnectUuid(deck.id);
      if (deckId) {
        await deps.updateMyFlashcardDeck(
          context.dataConnect,
          {
            id: deckId,
            title: deck.title,
            subjectId: clearSubject ? null : deckSubjectId,
            topicId: clearTopic ? null : deckTopicId,
          },
          context.userOptions
        );
        unlinkedDecks += 1;
      }
    }
  }

  return { deletedTasks, deletedPlans, unlinkedDecks, unlinkedCards };
}

/**
 * Mirrors Prisma topic deletion cleanup for Firebase Data Connect:
 * deletes matching StudyTasks, prunes resulting 0-task StudyPlans,
 * and unlinks FlashcardDeck / Flashcard topicId references.
 */
export async function cascadeDeleteFirebaseTopicDependents(
  context: FirebaseDataConnectContext,
  params: { topicId: string },
  depOverrides?: Partial<FirebaseCascadeDeps>
): Promise<{
  deletedTasks: number;
  deletedPlans: number;
  unlinkedDecks: number;
  unlinkedCards: number;
}> {
  const deps = resolveCascadeDeps(depOverrides);
  const normalizedTopicId = toDataConnectUuid(params.topicId);
  if (!normalizedTopicId) {
    return {
      deletedTasks: 0,
      deletedPlans: 0,
      unlinkedDecks: 0,
      unlinkedCards: 0,
    };
  }

  const [plans, decks] = await Promise.all([
    fetchAllPlans(context, deps),
    fetchAllDecks(context, deps),
  ]);

  let deletedTasks = 0;
  let deletedPlans = 0;

  for (const plan of plans) {
    const tasks = plan.tasks ?? [];
    let remainingCount = tasks.length;

    for (const task of tasks) {
      const taskTopicId = task.topicId ? toDataConnectUuid(task.topicId) : null;
      if (taskTopicId === normalizedTopicId) {
        const taskId = toDataConnectUuid(task.id);
        if (taskId) {
          await deps.deleteMyStudyTask(
            context.dataConnect,
            { id: taskId },
            context.userOptions
          );
          deletedTasks += 1;
          remainingCount -= 1;
        }
      }
    }

    if (remainingCount === 0) {
      const planId = toDataConnectUuid(plan.id);
      if (planId) {
        await deps.deleteMyStudyPlan(
          context.dataConnect,
          { id: planId },
          context.userOptions
        );
        deletedPlans += 1;
      }
    }
  }

  let unlinkedDecks = 0;
  let unlinkedCards = 0;

  for (const deck of decks) {
    for (const card of deck.cards ?? []) {
      const cardTopicId = card.topicId ? toDataConnectUuid(card.topicId) : null;
      if (cardTopicId === normalizedTopicId) {
        const cardId = toDataConnectUuid(card.id);
        if (cardId) {
          await deps.updateMyFlashcard(
            context.dataConnect,
            {
              id: cardId,
              topicId: null,
              front: card.front,
              back: card.back,
              reviewStage: card.reviewStage,
              lastReviewedAt: card.lastReviewedAt ?? null,
              nextReviewAt: card.nextReviewAt ?? null,
            },
            context.userOptions
          );
          unlinkedCards += 1;
        }
      }
    }

    const deckTopicId = deck.topicId ? toDataConnectUuid(deck.topicId) : null;
    if (deckTopicId === normalizedTopicId) {
      const deckId = toDataConnectUuid(deck.id);
      if (deckId) {
        await deps.updateMyFlashcardDeck(
          context.dataConnect,
          {
            id: deckId,
            title: deck.title,
            subjectId: deck.subjectId ? toDataConnectUuid(deck.subjectId) : null,
            topicId: null,
          },
          context.userOptions
        );
        unlinkedDecks += 1;
      }
    }
  }

  return { deletedTasks, deletedPlans, unlinkedDecks, unlinkedCards };
}
