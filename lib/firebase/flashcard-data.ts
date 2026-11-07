import {
  createMyFlashcard,
  createMyFlashcardDeck,
  deleteMyFlashcard,
  deleteMyFlashcardDeck,
  getMyFlashcardDecks,
  updateMyFlashcard,
  updateMyFlashcardDeck,
  type GetMyFlashcardDecksData,
} from "../../dataconnect-generated/admin";
import { getAuthenticatedUser } from "./auth-helper";
import {
  getFirebaseDataConnectContext,
  type FirebaseDataConnectContext,
} from "./data-connect";
import { toApiUuid, toDataConnectUuid } from "./subject-data";

type DataConnectDeck = GetMyFlashcardDecksData["flashcardDecks"][number];
type DataConnectCard = DataConnectDeck["cards"][number];

export type FlashcardApiRecord = Omit<
  DataConnectCard,
  "id" | "deckId" | "topicId"
> & {
  id: string;
  deckId: string;
  topicId?: string | null;
};

export type FlashcardDeckApiRecord = Omit<
  DataConnectDeck,
  "id" | "subjectId" | "topicId" | "cards"
> & {
  id: string;
  subjectId?: string | null;
  topicId?: string | null;
  cards: FlashcardApiRecord[];
};

export type FlashcardApiBackend =
  | {
      kind: "firebase";
      context: FirebaseDataConnectContext;
      userId: string;
    }
  | {
      kind: "prisma";
      context: null;
      userId: string;
    }
  | {
      kind: "unauthorized";
      context: null;
      userId: null;
    };

/**
 * SQL Connect remains opt-in until target data, timestamp semantics, and route
 * parity have passed their migration gates. An enabled path accepts Firebase
 * tokens only and never falls back to Supabase authentication.
 */
export function isFirebaseSqlConnectFlashcardsEnabled(): boolean {
  return process.env.FIREBASE_SQL_CONNECT_FLASHCARDS_ENABLED === "true";
}

export async function resolveFlashcardApiBackend(
  request?: Request
): Promise<FlashcardApiBackend> {
  if (isFirebaseSqlConnectFlashcardsEnabled()) {
    const context = await getFirebaseDataConnectContext(request);
    return context
      ? { kind: "firebase", context, userId: context.user.id }
      : { kind: "unauthorized", context: null, userId: null };
  }

  const { user } = await getAuthenticatedUser(request);
  return user
    ? { kind: "prisma", context: null, userId: user.id }
    : { kind: "unauthorized", context: null, userId: null };
}

export function mapFlashcardDataConnectToApi(
  card: DataConnectCard
): FlashcardApiRecord {
  return {
    ...card,
    id: toApiUuid(card.id),
    deckId: toApiUuid(card.deckId),
    topicId: card.topicId == null ? card.topicId : toApiUuid(card.topicId),
  };
}

export function mapFlashcardDeckDataConnectToApi(
  deck: DataConnectDeck
): FlashcardDeckApiRecord {
  return {
    ...deck,
    id: toApiUuid(deck.id),
    subjectId: deck.subjectId == null ? deck.subjectId : toApiUuid(deck.subjectId),
    topicId: deck.topicId == null ? deck.topicId : toApiUuid(deck.topicId),
    cards: deck.cards.map(mapFlashcardDataConnectToApi),
  };
}

/** Fetch every page because Prisma's current endpoint returns every deck without a limit. */
export async function getFirebaseFlashcardDecksForApi(
  context: FirebaseDataConnectContext
): Promise<FlashcardDeckApiRecord[]> {
  const pageSize = 100;
  const decks: DataConnectDeck[] = [];
  let offset = 0;

  while (true) {
    const response = await getMyFlashcardDecks(
      context.dataConnect,
      { limit: pageSize, offset },
      context.userOptions
    );
    decks.push(...response.data.flashcardDecks);
    if (response.data.flashcardDecks.length < pageSize) break;
    offset += response.data.flashcardDecks.length;
  }

  return decks.map(mapFlashcardDeckDataConnectToApi);
}

export async function getFirebaseFlashcardDeckForApi(
  context: FirebaseDataConnectContext,
  id: string
): Promise<FlashcardDeckApiRecord | null> {
  const requestedId = toDataConnectUuid(id);
  if (!requestedId) return null;

  const decks = await getFirebaseFlashcardDecksForApi(context);
  return decks.find((deck) => toDataConnectUuid(deck.id) === requestedId) ?? null;
}

export async function findFirebaseFlashcardForApi(
  context: FirebaseDataConnectContext,
  cardId: string
): Promise<{ card: FlashcardApiRecord; deck: FlashcardDeckApiRecord } | null> {
  const requestedId = toDataConnectUuid(cardId);
  if (!requestedId) return null;

  const decks = await getFirebaseFlashcardDecksForApi(context);
  for (const deck of decks) {
    const card = deck.cards.find((c) => toDataConnectUuid(c.id) === requestedId);
    if (card) return { card, deck };
  }
  return null;
}

export async function createFirebaseFlashcardDeckForApi(
  context: FirebaseDataConnectContext,
  input: {
    title: string;
    subjectId?: string | null;
    topicId?: string | null;
  }
): Promise<FlashcardDeckApiRecord | null> {
  const title = input.title.trim();
  if (!title) return null;

  const subjectId = input.subjectId ? toDataConnectUuid(input.subjectId) : null;
  const topicId = input.topicId ? toDataConnectUuid(input.topicId) : null;

  try {
    const created = await createMyFlashcardDeck(
      context.dataConnect,
      {
        title,
        subjectId,
        topicId,
      },
      context.userOptions
    );

    return getFirebaseFlashcardDeckForApi(
      context,
      created.data.flashcardDeck_insert.id
    );
  } catch {
    return null;
  }
}

export async function updateFirebaseFlashcardDeckForApi(
  context: FirebaseDataConnectContext,
  id: string,
  input: {
    title: string;
    subjectId?: string | null;
    topicId?: string | null;
  }
): Promise<FlashcardDeckApiRecord | null> {
  const normalizedId = toDataConnectUuid(id);
  if (!normalizedId) return null;

  const deck = await getFirebaseFlashcardDeckForApi(context, normalizedId);
  if (!deck) return null;

  const title = input.title.trim();
  if (!title) return null;

  const subjectId = input.subjectId ? toDataConnectUuid(input.subjectId) : null;
  const topicId = input.topicId ? toDataConnectUuid(input.topicId) : null;

  try {
    const updated = await updateMyFlashcardDeck(
      context.dataConnect,
      {
        id: normalizedId,
        title,
        subjectId,
        topicId,
      },
      context.userOptions
    );

    if (!updated.data.flashcardDeck_update) return null;
    return getFirebaseFlashcardDeckForApi(context, normalizedId);
  } catch {
    return null;
  }
}

export async function deleteFirebaseFlashcardDeckForApi(
  context: FirebaseDataConnectContext,
  id: string
): Promise<boolean> {
  const normalizedId = toDataConnectUuid(id);
  if (!normalizedId) return false;

  const deck = await getFirebaseFlashcardDeckForApi(context, normalizedId);
  if (!deck) return false;

  try {
    const response = await deleteMyFlashcardDeck(
      context.dataConnect,
      { id: normalizedId },
      context.userOptions
    );

    return Boolean(response.data.flashcardDeck_delete);
  } catch {
    return false;
  }
}

export async function createFirebaseFlashcardForApi(
  context: FirebaseDataConnectContext,
  input: {
    deckId: string;
    front: string;
    back: string;
    topicId?: string | null;
  }
): Promise<FlashcardApiRecord | null> {
  const normalizedDeckId = toDataConnectUuid(input.deckId);
  if (!normalizedDeckId) return null;

  const deck = await getFirebaseFlashcardDeckForApi(context, normalizedDeckId);
  if (!deck) return null;

  const front = input.front.trim();
  const back = input.back.trim();
  if (!front || !back) return null;

  const topicId = input.topicId ? toDataConnectUuid(input.topicId) : null;

  try {
    const created = await createMyFlashcard(
      context.dataConnect,
      {
        deckId: normalizedDeckId,
        front,
        back,
        topicId,
      },
      context.userOptions
    );

    const cardId = created.data.flashcard_insert.id;
    const reloaded = await findFirebaseFlashcardForApi(context, cardId);
    return reloaded?.card ?? null;
  } catch {
    return null;
  }
}

export async function updateFirebaseFlashcardForApi(
  context: FirebaseDataConnectContext,
  id: string,
  input: {
    front: string;
    back: string;
    reviewStage: number;
    topicId?: string | null;
    lastReviewedAt?: string | null;
    nextReviewAt?: string | null;
  }
): Promise<FlashcardApiRecord | null> {
  const normalizedId = toDataConnectUuid(id);
  if (!normalizedId) return null;

  const found = await findFirebaseFlashcardForApi(context, normalizedId);
  if (!found) return null;

  const front = input.front.trim();
  const back = input.back.trim();
  if (!front || !back) return null;

  const topicId = input.topicId ? toDataConnectUuid(input.topicId) : null;

  try {
    const updated = await updateMyFlashcard(
      context.dataConnect,
      {
        id: normalizedId,
        front,
        back,
        reviewStage: input.reviewStage,
        topicId,
        lastReviewedAt: input.lastReviewedAt ?? null,
        nextReviewAt: input.nextReviewAt ?? null,
      },
      context.userOptions
    );

    if (!updated.data.flashcard_update) return null;
    const refreshed = await findFirebaseFlashcardForApi(context, normalizedId);
    return refreshed?.card ?? null;
  } catch {
    return null;
  }
}

export async function deleteFirebaseFlashcardForApi(
  context: FirebaseDataConnectContext,
  id: string
): Promise<boolean> {
  const normalizedId = toDataConnectUuid(id);
  if (!normalizedId) return false;

  const found = await findFirebaseFlashcardForApi(context, normalizedId);
  if (!found) return false;

  try {
    const response = await deleteMyFlashcard(
      context.dataConnect,
      { id: normalizedId },
      context.userOptions
    );

    return Boolean(response.data.flashcard_delete);
  } catch {
    return false;
  }
}
