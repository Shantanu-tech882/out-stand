/**
 * tests/security/quiz-score-validation.test.ts
 *
 * Security Regression Test Suite: Server-Side Quiz Score Calculation
 *
 * Verifies that:
 * 1. Unauthenticated requests to POST /api/quizzes/[id]/attempt are rejected with 401.
 * 2. Attempts on non-existent or other user's quizzes return 404.
 * 3. Missing answers payload (empty body) is rejected with 400.
 * 4. Forged client score without answers ({ score: 10 }) is rejected with 400.
 * 5. Primitive/invalid answers payload ({ answers: "all correct" }) is rejected with 400.
 * 6. Forged client score alongside empty answers ({ answers: {}, score: 10 }) is IGNORED, returning score 0.
 * 7. Empty answers ({}) calculates score 0.
 * 8. All correct answers calculates full score (score === totalQuestions).
 * 9. Partial correct answers calculates exact match count.
 * 10. All incorrect answers calculates score 0.
 * 11. Answers are evaluated case-insensitively with leading/trailing whitespace trimmed.
 * 12. Array answer format (['ans1', 'ans2']) calculates accurately.
 * 13. Index-keyed object format ({ 0: 'ans1', 1: 'ans2' }) calculates accurately.
 * 14. Question-ID keyed object format ({ [q.id]: 'ans1' }) calculates accurately.
 * 15. Attempt record is returned with canonical shape and 60 Gamification XP awarded.
 */

import assert from "node:assert/strict";
import { POST as recordQuizAttempt } from "../../app/api/quizzes/[id]/attempt/route";
import { prisma } from "../../lib/prisma";

let passedTests = 0;
let totalTests = 0;

async function runTest(name: string, fn: () => void | Promise<void>): Promise<void> {
  totalTests++;
  try {
    await fn();
    console.log(`  ✓ PASS: ${name}`);
    passedTests++;
  } catch (err) {
    console.error(`  ✗ FAIL: ${name}`);
    console.error(err);
    throw err;
  }
}

function createAuthOptions(userId: string) {
  return {
    authOptions: {
      verifyFirebaseIdToken: async () => ({
        uid: userId,
        email: `${userId}@test.smartstudy.ai`,
      }),
    },
  };
}

function createMockRequest(url: string, method: string, body?: unknown, userId?: string): Request {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (userId) {
    const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
    const payload = Buffer.from(
      JSON.stringify({
        iss: "https://securetoken.google.com/smartstudy-ai",
        aud: "smartstudy-ai",
        sub: userId,
      })
    ).toString("base64url");
    headers["Authorization"] = `Bearer ${header}.${payload}.mock_sig`;
  }

  return new Request(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

async function runAllTests(): Promise<void> {
  console.log("\n========================================================");
  console.log("SERVER-SIDE QUIZ SCORE CALCULATION SECURITY TESTS");
  console.log("========================================================\n");

  const USER_STUDENT = "student_user_123";
  const QUIZ_ID = "quiz_geo_101";

  // Test questions
  const QUESTIONS = [
    { id: "q1", quizId: QUIZ_ID, question: "Capital of France?", answer: "Paris" },
    { id: "q2", quizId: QUIZ_ID, question: "Most abundant gas in atmosphere?", answer: "Nitrogen" },
    { id: "q3", quizId: QUIZ_ID, question: "Chemical symbol for Gold?", answer: "Au" },
  ];

  const MOCK_QUIZ = {
    id: QUIZ_ID,
    userId: USER_STUDENT,
    title: "General Knowledge Quiz",
    questions: QUESTIONS,
  };

  // Preserve original prisma methods
  const originalQuizFindFirst = prisma.quiz.findFirst;
  const originalAttemptCreate = prisma.quizAttempt.create;
  const originalGamificationProfileFindUnique = prisma.gamificationProfile.findUnique;
  const originalGamificationProfileUpsert = prisma.gamificationProfile.upsert;
  const originalUserAchievementFindMany = prisma.userAchievement.findMany;

  let xpAwarded: { userId: string; xp: number; action: string } | null = null;
  let lastAttemptSaved: any = null;

  try {
    (prisma.quiz as any).findFirst = async (args: any) => {
      const { id, userId } = args.where;
      if (id === MOCK_QUIZ.id && userId === MOCK_QUIZ.userId) {
        return MOCK_QUIZ;
      }
      return null;
    };

    (prisma.quizAttempt as any).create = async (args: any) => {
      lastAttemptSaved = {
        id: "attempt_" + Date.now(),
        ...args.data,
        createdAt: new Date(),
      };
      return lastAttemptSaved;
    };

    (prisma.gamificationProfile as any).findUnique = async () => ({
      id: "prof_1",
      userId: USER_STUDENT,
      xp: 0,
      level: 1,
      streakDays: 1,
      lastStudyDate: new Date(),
    });

    (prisma.gamificationProfile as any).upsert = async (args: any) => {
      xpAwarded = { userId: args.where.userId, xp: args.update.xp, action: "QUIZ_COMPLETED" };
      return { id: "prof_1", userId: args.where.userId, ...args.update };
    };

    (prisma.userAchievement as any).findMany = async () => [];

    // -------------------------------------------------------------------------
    // GROUP 1: Authentication & Route Protection
    // -------------------------------------------------------------------------
    console.log("[Group 1] Route Authentication & Ownership:");

    await runTest("1.1 Unauthenticated attempt is rejected with 401", async () => {
      const req = createMockRequest(`http://localhost:3000/api/quizzes/${QUIZ_ID}/attempt`, "POST", {
        answers: ["Paris"],
      });
      const res = await recordQuizAttempt(req, { params: Promise.resolve({ id: QUIZ_ID }) });
      assert.strictEqual(res.status, 401);
      const body = await res.json();
      assert.strictEqual(body.error, "Unauthorized");
    });

    await runTest("1.2 Attempt on non-existent or other user's quiz returns 404", async () => {
      const req = createMockRequest(
        "http://localhost:3000/api/quizzes/non_existent_quiz/attempt",
        "POST",
        { answers: ["Paris"] },
        USER_STUDENT
      );
      const res = await recordQuizAttempt(
        req,
        { params: Promise.resolve({ id: "non_existent_quiz" }) },
        createAuthOptions(USER_STUDENT)
      );
      assert.strictEqual(res.status, 404);
      const body = await res.json();
      assert.strictEqual(body.error, "Quiz not found");
    });

    // -------------------------------------------------------------------------
    // GROUP 2: Missing or Forged Payload Rejection
    // -------------------------------------------------------------------------
    console.log("\n[Group 2] Missing & Forged Payload Rejection:");

    await runTest("2.1 Missing answers payload (empty body) returns 400", async () => {
      const req = createMockRequest(
        `http://localhost:3000/api/quizzes/${QUIZ_ID}/attempt`,
        "POST",
        {},
        USER_STUDENT
      );
      const res = await recordQuizAttempt(
        req,
        { params: Promise.resolve({ id: QUIZ_ID }) },
        createAuthOptions(USER_STUDENT)
      );
      assert.strictEqual(res.status, 400);
      const body = await res.json();
      assert.strictEqual(body.error, "Valid answers payload is required to record a quiz attempt.");
    });

    await runTest("2.2 Forged client score without answers ({ score: 3 }) is rejected with 400", async () => {
      const req = createMockRequest(
        `http://localhost:3000/api/quizzes/${QUIZ_ID}/attempt`,
        "POST",
        { score: 3 },
        USER_STUDENT
      );
      const res = await recordQuizAttempt(
        req,
        { params: Promise.resolve({ id: QUIZ_ID }) },
        createAuthOptions(USER_STUDENT)
      );
      assert.strictEqual(res.status, 400);
      const body = await res.json();
      assert.strictEqual(body.error, "Valid answers payload is required to record a quiz attempt.");
    });

    await runTest("2.3 Primitive answers ({ answers: 'Paris' }) is rejected with 400", async () => {
      const req = createMockRequest(
        `http://localhost:3000/api/quizzes/${QUIZ_ID}/attempt`,
        "POST",
        { answers: "Paris" },
        USER_STUDENT
      );
      const res = await recordQuizAttempt(
        req,
        { params: Promise.resolve({ id: QUIZ_ID }) },
        createAuthOptions(USER_STUDENT)
      );
      assert.strictEqual(res.status, 400);
      const body = await res.json();
      assert.strictEqual(body.error, "Valid answers payload is required to record a quiz attempt.");
    });

    await runTest("2.4 Forged score alongside empty answers is completely ignored (computes 0)", async () => {
      const req = createMockRequest(
        `http://localhost:3000/api/quizzes/${QUIZ_ID}/attempt`,
        "POST",
        { answers: {}, score: 999 },
        USER_STUDENT
      );
      const res = await recordQuizAttempt(
        req,
        { params: Promise.resolve({ id: QUIZ_ID }) },
        createAuthOptions(USER_STUDENT)
      );
      assert.strictEqual(res.status, 200);
      const body = await res.json();
      assert.strictEqual(body.score, 0, "Forged score must be completely ignored");
      assert.strictEqual(body.totalQuestions, 3);
    });

    // -------------------------------------------------------------------------
    // GROUP 3: Authoritative Server-Side Scoring
    // -------------------------------------------------------------------------
    console.log("\n[Group 3] Authoritative Server Scoring Invariants:");

    await runTest("3.1 All correct answers calculates full score (3/3)", async () => {
      const req = createMockRequest(
        `http://localhost:3000/api/quizzes/${QUIZ_ID}/attempt`,
        "POST",
        { answers: ["Paris", "Nitrogen", "Au"] },
        USER_STUDENT
      );
      const res = await recordQuizAttempt(
        req,
        { params: Promise.resolve({ id: QUIZ_ID }) },
        createAuthOptions(USER_STUDENT)
      );
      assert.strictEqual(res.status, 200);
      const body = await res.json();
      assert.strictEqual(body.score, 3);
      assert.strictEqual(body.totalQuestions, 3);
    });

    await runTest("3.2 Partial correct answers calculates exact match count (2/3)", async () => {
      const req = createMockRequest(
        `http://localhost:3000/api/quizzes/${QUIZ_ID}/attempt`,
        "POST",
        { answers: ["Paris", "Oxygen", "Au"] }, // Oxygen is wrong
        USER_STUDENT
      );
      const res = await recordQuizAttempt(
        req,
        { params: Promise.resolve({ id: QUIZ_ID }) },
        createAuthOptions(USER_STUDENT)
      );
      assert.strictEqual(res.status, 200);
      const body = await res.json();
      assert.strictEqual(body.score, 2);
    });

    await runTest("3.3 All incorrect answers calculates score 0", async () => {
      const req = createMockRequest(
        `http://localhost:3000/api/quizzes/${QUIZ_ID}/attempt`,
        "POST",
        { answers: ["London", "Carbon", "Ag"] },
        USER_STUDENT
      );
      const res = await recordQuizAttempt(
        req,
        { params: Promise.resolve({ id: QUIZ_ID }) },
        createAuthOptions(USER_STUDENT)
      );
      assert.strictEqual(res.status, 200);
      const body = await res.json();
      assert.strictEqual(body.score, 0);
    });

    await runTest("3.4 Case-insensitive and trimmed whitespace comparison matches", async () => {
      const req = createMockRequest(
        `http://localhost:3000/api/quizzes/${QUIZ_ID}/attempt`,
        "POST",
        { answers: ["  PARIS  ", "  nitrogen ", "  AU  "] },
        USER_STUDENT
      );
      const res = await recordQuizAttempt(
        req,
        { params: Promise.resolve({ id: QUIZ_ID }) },
        createAuthOptions(USER_STUDENT)
      );
      assert.strictEqual(res.status, 200);
      const body = await res.json();
      assert.strictEqual(body.score, 3);
    });

    await runTest("3.5 Question-ID keyed object format calculates accurately", async () => {
      const req = createMockRequest(
        `http://localhost:3000/api/quizzes/${QUIZ_ID}/attempt`,
        "POST",
        {
          answers: {
            q1: "Paris",
            q2: "Nitrogen",
            q3: "Wrong",
          },
        },
        USER_STUDENT
      );
      const res = await recordQuizAttempt(
        req,
        { params: Promise.resolve({ id: QUIZ_ID }) },
        createAuthOptions(USER_STUDENT)
      );
      assert.strictEqual(res.status, 200);
      const body = await res.json();
      assert.strictEqual(body.score, 2);
    });

    await runTest("3.6 Index-keyed object format ({ 0: 'Paris', 1: 'Nitrogen' }) calculates accurately", async () => {
      // Matches web client quizzes-client.tsx selectedAnswers payload structure
      const req = createMockRequest(
        `http://localhost:3000/api/quizzes/${QUIZ_ID}/attempt`,
        "POST",
        {
          answers: {
            0: "Paris",
            1: "Nitrogen",
            2: "Au",
          },
          score: 100, // Forged client score must be ignored
        },
        USER_STUDENT
      );
      const res = await recordQuizAttempt(
        req,
        { params: Promise.resolve({ id: QUIZ_ID }) },
        createAuthOptions(USER_STUDENT)
      );
      assert.strictEqual(res.status, 200);
      const body = await res.json();
      assert.strictEqual(body.score, 3);
      assert.strictEqual(body.userId, USER_STUDENT);
      assert.strictEqual(body.quizId, QUIZ_ID);
    });

    await runTest("3.7 Successful attempt awards 60 Gamification XP", async () => {
      xpAwarded = null;
      const req = createMockRequest(
        `http://localhost:3000/api/quizzes/${QUIZ_ID}/attempt`,
        "POST",
        { answers: ["Paris"] },
        USER_STUDENT
      );
      await recordQuizAttempt(req, { params: Promise.resolve({ id: QUIZ_ID }) }, createAuthOptions(USER_STUDENT));
      assert.ok(xpAwarded, "XP must be awarded");
      const awarded = xpAwarded as { userId: string; xp: number; action: string };
      assert.strictEqual(awarded.userId, USER_STUDENT);
      assert.strictEqual(awarded.xp, 60);
      assert.strictEqual(awarded.action, "QUIZ_COMPLETED");
    });

    console.log("\n========================================================");
    console.log(`ALL QUIZ SCORE VALIDATION TESTS PASSED: ${passedTests}/${totalTests}`);
    console.log("========================================================\n");
  } finally {
    prisma.quiz.findFirst = originalQuizFindFirst;
    prisma.quizAttempt.create = originalAttemptCreate;
    prisma.gamificationProfile.findUnique = originalGamificationProfileFindUnique;
    prisma.gamificationProfile.upsert = originalGamificationProfileUpsert;
    prisma.userAchievement.findMany = originalUserAchievementFindMany;
  }
}

runAllTests().catch((err) => {
  console.error("Test execution failed:", err);
  process.exit(1);
});
