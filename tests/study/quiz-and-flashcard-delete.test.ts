/**
 * tests/study/quiz-and-flashcard-delete.test.ts
 *
 * Verifies:
 * 1. deleteUserQuiz enforces strict userId ownership (returns false cross-user)
 *    and transactionally removes QuizQuestions, QuizAttempts, and the Quiz.
 * 2. deleteUserFlashcardDeck enforces strict userId ownership and deletes all Flashcard rows + deck.
 * 3. deleteUserFlashcardCard enforces parent deck ownership and deletes only the target card.
 * 4. API routes, /quizzes, and /flashcards implement delete controls, ConfirmDeleteModal (no window.confirm),
 *    and omit "earn XP" copy on /quizzes.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  deleteUserFlashcardCard,
  deleteUserFlashcardDeck,
  deleteUserQuiz,
} from "../../lib/study/content-deletion";

function createInMemoryContentDb() {
  let quizzes = [
    { id: "quiz_a", userId: "user_a", title: "DSA Graph" },
    { id: "quiz_b", userId: "user_b", title: "User B Quiz" },
  ];
  let questions = [
    { id: "q1", quizId: "quiz_a" },
    { id: "q2", quizId: "quiz_a" },
    { id: "q3", quizId: "quiz_b" },
  ];
  let attempts = [
    { id: "att1", quizId: "quiz_a", userId: "user_a" },
    { id: "att2", quizId: "quiz_b", userId: "user_b" },
  ];
  let decks = [
    { id: "deck_a", userId: "user_a", title: "KHOP" },
    { id: "deck_b", userId: "user_b", title: "User B Deck" },
  ];
  let cards = [
    { id: "c1", deckId: "deck_a" },
    { id: "c2", deckId: "deck_a" },
    { id: "c3", deckId: "deck_b" },
  ];

  const db: any = {
    quiz: {
      findFirst: async ({ where }: any) =>
        quizzes.find((q) => q.id === where.id && q.userId === where.userId) ?? null,
      delete: async ({ where }: any) => {
        quizzes = quizzes.filter((q) => q.id !== where.id);
        return { id: where.id };
      },
    },
    quizQuestion: {
      deleteMany: async ({ where }: any) => {
        const before = questions.length;
        questions = questions.filter((q) => q.quizId !== where.quizId);
        return { count: before - questions.length };
      },
    },
    quizAttempt: {
      deleteMany: async ({ where }: any) => {
        const before = attempts.length;
        attempts = attempts.filter(
          (a) => !(a.quizId === where.quizId && (!where.userId || a.userId === where.userId))
        );
        return { count: before - attempts.length };
      },
    },
    flashcardDeck: {
      findFirst: async ({ where }: any) =>
        decks.find((d) => d.id === where.id && d.userId === where.userId) ?? null,
      delete: async ({ where }: any) => {
        decks = decks.filter((d) => d.id !== where.id);
        return { id: where.id };
      },
    },
    flashcard: {
      findFirst: async ({ where }: any) =>
        cards.find((c) => {
          if (c.id !== where.id) return false;
          const deck = decks.find((d) => d.id === c.deckId);
          return Boolean(deck && deck.userId === where.deck?.userId);
        }) ?? null,
      delete: async ({ where }: any) => {
        cards = cards.filter((c) => c.id !== where.id);
        return { id: where.id };
      },
      deleteMany: async ({ where }: any) => {
        const before = cards.length;
        cards = cards.filter((c) => c.deckId !== where.deckId);
        return { count: before - cards.length };
      },
    },
    $transaction: async (cb: any) => cb(db),
    counts: () => ({
      quizzes: quizzes.length,
      questions: questions.length,
      attempts: attempts.length,
      decks: decks.length,
      cards: cards.length,
    }),
  };

  return db;
}

async function run() {
  console.log("=== STARTING QUIZ & FLASHCARD DELETE TESTS ===\n");

  // 1. Quiz deletion ownership & cascade cleanup
  {
    const db = createInMemoryContentDb();
    assert.equal(await deleteUserQuiz(db, "quiz_a", "user_b"), false);
    assert.equal(await deleteUserQuiz(db, "missing_quiz", "user_a"), false);
    assert.equal(db.counts().quizzes, 2);
    assert.equal(db.counts().questions, 3);
    assert.equal(db.counts().attempts, 2);

    assert.equal(await deleteUserQuiz(db, "quiz_a", "user_a"), true);
    assert.equal(db.counts().quizzes, 1);
    assert.equal(db.counts().questions, 1, "Remaining question belongs to user_b");
    assert.equal(db.counts().attempts, 1, "Remaining attempt belongs to user_b");
    console.log("TEST [1. Quiz delete enforces userId ownership and removes questions/attempts] ... PASSED");
  }

  // 2. Flashcard deck & card deletion ownership
  {
    const db = createInMemoryContentDb();
    assert.equal(await deleteUserFlashcardCard(db, "c1", "user_b"), false);
    assert.equal(await deleteUserFlashcardDeck(db, "deck_a", "user_b"), false);
    assert.equal(db.counts().decks, 2);
    assert.equal(db.counts().cards, 3);

    // Delete individual card c1
    assert.equal(await deleteUserFlashcardCard(db, "c1", "user_a"), true);
    assert.equal(db.counts().cards, 2);

    // Delete entire deck_a -> deletes remaining card c2 as well
    assert.equal(await deleteUserFlashcardDeck(db, "deck_a", "user_a"), true);
    assert.equal(db.counts().decks, 1);
    assert.equal(db.counts().cards, 1, "Only user_b's card should remain");
    console.log("TEST [2. Flashcard deck & card delete enforce userId ownership and cascade cards] ... PASSED");
  }

  // 3. UI & Route Contracts
  {
    const quizRoute = fs.readFileSync(path.resolve("app/api/quizzes/[id]/route.ts"), "utf8");
    const deckIdRoute = fs.readFileSync(path.resolve("app/api/flashcards/[id]/route.ts"), "utf8");
    const cardIdRoute = fs.readFileSync(path.resolve("app/api/flashcards/cards/[id]/route.ts"), "utf8");
    const quizzesClient = fs.readFileSync(path.resolve("app/(app)/quizzes/quizzes-client.tsx"), "utf8");
    const flashcardsClient = fs.readFileSync(path.resolve("app/(app)/flashcards/flashcards-client.tsx"), "utf8");
    const modalSrc = fs.readFileSync(path.resolve("components/study/confirm-delete-modal.tsx"), "utf8");

    assert.ok(quizRoute.includes("export async function DELETE"));
    assert.ok(quizRoute.includes("Unable to delete quiz right now. Please try again."));
    assert.ok(deckIdRoute.includes("export async function DELETE"));
    assert.ok(deckIdRoute.includes("Unable to delete flashcard deck right now. Please try again."));
    assert.ok(cardIdRoute.includes("Unable to delete flashcard right now. Please try again."));

    assert.ok(!/earn XP/i.test(quizzesClient), "/quizzes must not contain 'earn XP'");
    assert.ok(quizzesClient.includes('aria-label="Delete quiz"'));
    assert.ok(quizzesClient.includes("ConfirmDeleteModal"));
    assert.ok(!quizzesClient.includes("window.confirm"));

    assert.ok(flashcardsClient.includes('aria-label="Delete deck"'));
    assert.ok(flashcardsClient.includes('aria-label="Delete card"'));
    assert.ok(flashcardsClient.includes("ConfirmDeleteModal"));
    assert.ok(!flashcardsClient.includes("window.confirm"));
    assert.ok(!flashcardsClient.includes("alert("));

    assert.ok(modalSrc.includes("bg-[#0d1117]") && modalSrc.includes("border-white/10"));
    assert.ok(modalSrc.includes("Escape"));
    console.log("TEST [3. Quizzes & Flashcards routes, delete UI, and ConfirmDeleteModal contracts] ... PASSED");
  }

  console.log("\n=== ALL QUIZ & FLASHCARD DELETE TESTS PASSED ===");
}

run().catch((err) => {
  console.error("Test failed:", err);
  process.exit(1);
});
