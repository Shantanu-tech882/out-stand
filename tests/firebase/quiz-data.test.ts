import assert from "node:assert/strict";
import {
  isFirebaseSqlConnectQuizzesEnabled,
  mapQuizDataConnectToApi,
  resolveQuizApiBackend,
} from "../../lib/firebase/quiz-data";
import { toApiUuid } from "../../lib/firebase/subject-data";

async function main() {
  const previousFlag = process.env.FIREBASE_SQL_CONNECT_QUIZZES_ENABLED;
  try {
    delete process.env.FIREBASE_SQL_CONNECT_QUIZZES_ENABLED;
    assert.equal(isFirebaseSqlConnectQuizzesEnabled(), false);

    // Default path (Prisma) when unauthorized
    const defaultBackend = await resolveQuizApiBackend();
    assert.equal(defaultBackend.kind, "unauthorized");

    process.env.FIREBASE_SQL_CONNECT_QUIZZES_ENABLED = "true";
    assert.equal(isFirebaseSqlConnectQuizzesEnabled(), true);

    // Firebase path when unauthorized
    const firebaseBackend = await resolveQuizApiBackend();
    assert.equal(firebaseBackend.kind, "unauthorized");

    process.env.FIREBASE_SQL_CONNECT_QUIZZES_ENABLED = "TRUE";
    assert.equal(isFirebaseSqlConnectQuizzesEnabled(), false);
  } finally {
    if (previousFlag === undefined) {
      delete process.env.FIREBASE_SQL_CONNECT_QUIZZES_ENABLED;
    } else {
      process.env.FIREBASE_SQL_CONNECT_QUIZZES_ENABLED = previousFlag;
    }
  }

  const quizId = "1234567890abcdef1234567890abcdef";
  const questionId = "2234567890abcdef1234567890abcdef";
  const attemptId = "3234567890abcdef1234567890abcdef";
  const quiz = {
    id: quizId,
    userId: "unchanged-firebase-uid",
    subjectId: null,
    topicId: null,
    noteId: null,
    title: "Practice",
    difficulty: "MEDIUM",
    createdAt: "2026-10-16T00:00:00.000Z",
    questions: [{
      id: questionId,
      quizId,
      question: "Question",
      type: "MCQ",
      options: "[]",
      answer: "A",
      explanation: "Reason",
    }],
    attempts: [{
      id: attemptId,
      userId: "unchanged-firebase-uid",
      quizId,
      score: 1,
      totalQuestions: 1,
      createdAt: "2026-10-16T00:00:00.000Z",
    }],
  } as unknown as Parameters<typeof mapQuizDataConnectToApi>[0];

  const mapped = mapQuizDataConnectToApi(quiz);
  assert.equal(mapped.id, toApiUuid(quizId));
  assert.equal(mapped.subjectId, null);
  assert.equal(mapped.questions[0]?.id, toApiUuid(questionId));
  assert.equal(mapped.questions[0]?.quizId, toApiUuid(quizId));
  assert.equal(mapped.attempts[0]?.id, toApiUuid(attemptId));
  assert.equal(mapped.attempts[0]?.quizId, toApiUuid(quizId));
  assert.equal(mapped.userId, "unchanged-firebase-uid");

  console.log("PASS: Quiz route and page default-off gate, backend resolver, and Prisma-compatible UUID response mapping.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});