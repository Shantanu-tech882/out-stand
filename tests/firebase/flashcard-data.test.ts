import assert from "node:assert/strict";
import {
  isFirebaseSqlConnectFlashcardsEnabled,
  mapFlashcardDataConnectToApi,
  mapFlashcardDeckDataConnectToApi,
} from "../../lib/firebase/flashcard-data";
import { toApiUuid, toDataConnectUuid } from "../../lib/firebase/subject-data";

const previousFlag = process.env.FIREBASE_SQL_CONNECT_FLASHCARDS_ENABLED;
try {
  delete process.env.FIREBASE_SQL_CONNECT_FLASHCARDS_ENABLED;
  assert.equal(isFirebaseSqlConnectFlashcardsEnabled(), false);
  process.env.FIREBASE_SQL_CONNECT_FLASHCARDS_ENABLED = "true";
  assert.equal(isFirebaseSqlConnectFlashcardsEnabled(), true);
  process.env.FIREBASE_SQL_CONNECT_FLASHCARDS_ENABLED = "TRUE";
  assert.equal(isFirebaseSqlConnectFlashcardsEnabled(), false);
} finally {
  if (previousFlag === undefined) {
    delete process.env.FIREBASE_SQL_CONNECT_FLASHCARDS_ENABLED;
  } else {
    process.env.FIREBASE_SQL_CONNECT_FLASHCARDS_ENABLED = previousFlag;
  }
}

const deckId = "1234567890abcdef1234567890abcdef";
const cardId = "2234567890abcdef1234567890abcdef";
const subjectId = "3234567890abcdef1234567890abcdef";
const topicId = "4234567890abcdef1234567890abcdef";
const userId = "unchanged-firebase-uid";

const sampleDeck = {
  id: deckId,
  userId,
  subjectId,
  topicId,
  title: "Biology Basics",
  createdAt: "2026-10-16T00:00:00.000Z",
  cards: [
    {
      id: cardId,
      deckId,
      topicId,
      front: "What is mitochondria?",
      back: "Powerhouse of the cell",
      reviewStage: 1,
      lastReviewedAt: "2026-10-16T10:00:00.000Z",
      nextReviewAt: "2026-10-17T10:00:00.000Z",
      createdAt: "2026-10-16T00:00:00.000Z",
      updatedAt: "2026-10-16T10:00:00.000Z",
    },
  ],
} as unknown as Parameters<typeof mapFlashcardDeckDataConnectToApi>[0];

const mappedDeck = mapFlashcardDeckDataConnectToApi(sampleDeck);
assert.equal(mappedDeck.id, toApiUuid(deckId));
assert.equal(mappedDeck.subjectId, toApiUuid(subjectId));
assert.equal(mappedDeck.topicId, toApiUuid(topicId));
assert.equal(mappedDeck.userId, userId);
assert.equal(mappedDeck.title, "Biology Basics");
assert.equal(mappedDeck.cards.length, 1);

const mappedCard = mappedDeck.cards[0]!;
assert.equal(mappedCard.id, toApiUuid(cardId));
assert.equal(mappedCard.deckId, toApiUuid(deckId));
assert.equal(mappedCard.topicId, toApiUuid(topicId));
assert.equal(mappedCard.front, "What is mitochondria?");
assert.equal(mappedCard.back, "Powerhouse of the cell");
assert.equal(mappedCard.reviewStage, 1);

// Test nullable relationship mapping
const nullRelationsDeck = {
  id: deckId,
  userId,
  subjectId: null,
  topicId: null,
  title: "General Trivia",
  createdAt: "2026-10-16T00:00:00.000Z",
  cards: [
    {
      id: cardId,
      deckId,
      topicId: null,
      front: "Capital of France?",
      back: "Paris",
      reviewStage: 0,
      lastReviewedAt: null,
      nextReviewAt: null,
      createdAt: "2026-10-16T00:00:00.000Z",
      updatedAt: "2026-10-16T00:00:00.000Z",
    },
  ],
} as unknown as Parameters<typeof mapFlashcardDeckDataConnectToApi>[0];

const mappedNullDeck = mapFlashcardDeckDataConnectToApi(nullRelationsDeck);
assert.equal(mappedNullDeck.subjectId, null);
assert.equal(mappedNullDeck.topicId, null);
assert.equal(mappedNullDeck.cards[0]?.topicId, null);
assert.equal(mappedNullDeck.cards[0]?.lastReviewedAt, null);
assert.equal(mappedNullDeck.cards[0]?.nextReviewAt, null);

// UUID normalizer tests
const hyphenated = "12345678-90ab-cdef-1234-567890abcdef";
const compact = "1234567890abcdef1234567890abcdef";
assert.equal(toDataConnectUuid(hyphenated), compact);
assert.equal(toApiUuid(compact), hyphenated);

console.log("PASS: Flashcards API default-off gate, UUID format, and deck/card response mapping.");
