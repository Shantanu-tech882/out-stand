/**
 * tests/security/wave2-hardening.test.ts
 *
 * Verifies Wave 2 production hardening fixes (AUD-11, AUD-14..AUD-19):
 * - AUD-18: Tutor renders sanitized Markdown + KaTeX (no rehype-raw) and cancels in-flight requests via AbortController
 * - AUD-14: /plan maps YYYY-MM-DD task dates strictly in UTC (never local getDay() drift)
 * - AUD-15: PATCH /api/tasks uses ownership-scoped topic updateMany and survives deleted topicId without P2025 500
 * - AUD-11 & AUD-16: JSON, date rollover, bounds, difficulty, rating, and FK ownership checks return 400/404 cleanly before credit reservation
 * - AUD-17: Focus/Notes/Flashcards/Quizzes remove native dialogs & XP alerts and surface HTTP failures accurately
 * - AUD-19: Rate limiting enforced on DELETE /api/auth/session & GET /api/analytics, RSC notes select trimmed, schema indexes present
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { __setTestTokenVerifier } from "../../lib/firebase/admin";
import {
  InMemoryRateLimiterStore,
  __setRateLimiterStore,
} from "../../lib/rate-limiter";
import {
  parseGenerationCount,
  parseQuizDifficulty,
  parseValidDateInput,
  verifyOwnedStudyRefs,
} from "../../lib/validations/api-requests";
import { getUtcDayBucket } from "../../app/(app)/plan/plan-client";

function createMockJwt(payload: Record<string, unknown>): string {
  const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${header}.${body}.sig`;
}

async function main() {
  console.log("==================================================");
  console.log("RUNNING WAVE 2 HARDENING & VALIDATION SUITE");
  console.log("==================================================\n");

  const validToken = createMockJwt({
    iss: "https://securetoken.google.com/smartstudy-ai",
    aud: "smartstudy-ai",
    sub: "wave2_user_1",
    email: "wave2@smartstudy.ai",
    email_verified: true,
  });

  // 1. AUD-18: Safe Markdown + KaTeX component & AbortController cancellation
  {
    const mdSrc = fs.readFileSync(path.resolve("components/study/tutor-markdown.tsx"), "utf8");
    const tutorLayoutSrc = fs.readFileSync(path.resolve("app/(app)/tutor/layout.tsx"), "utf8");
    const tutorSrc = fs.readFileSync(path.resolve("app/(app)/tutor/tutor-client.tsx"), "utf8");

    assert.ok(mdSrc.includes("react-markdown"));
    assert.ok(mdSrc.includes("remark-gfm"));
    assert.ok(mdSrc.includes("remark-math"));
    assert.ok(mdSrc.includes("rehype-katex"));
    assert.ok(tutorLayoutSrc.includes("katex/dist/katex.min.css"));
    assert.ok(!mdSrc.includes("rehype-raw") && !mdSrc.includes("rehypeRaw"), "Raw HTML execution must remain disabled");
    assert.ok(mdSrc.includes("getSafeHref"));

    assert.ok(tutorSrc.includes("<TutorMarkdown content={m.text} />"));
    assert.ok(tutorSrc.includes("new AbortController()"));
    assert.ok(tutorSrc.includes("signal: controller.signal"));
    assert.ok(tutorSrc.includes("cancelInFlightRequest()"));
    console.log("  PASS: 1. AUD-18 Tutor Markdown + KaTeX safety & AbortController cancellation");
  }

  // 2. AUD-14: /plan UTC weekday mapping
  {
    assert.strictEqual(getUtcDayBucket("2026-12-15"), "TUE");
    assert.strictEqual(getUtcDayBucket("2026-12-14"), "MON");
    assert.strictEqual(getUtcDayBucket("2026-12-20"), "SUN");
    assert.strictEqual(getUtcDayBucket("2026-12-15T00:00:00.000Z"), "TUE");

    const planClientSrc = fs.readFileSync(path.resolve("app/(app)/plan/plan-client.tsx"), "utf8");
    assert.ok(!planClientSrc.includes(".getDay()"), "PlanClient must use UTC weekday lookup, not local .getDay()");
    assert.ok(planClientSrc.includes("getUTCDay()"));
    console.log("  PASS: 2. AUD-14 /plan maps task dates in UTC cleanly");
  }

  // 3. AUD-11 & AUD-16: Pure validation helpers
  {
    assert.strictEqual(parseValidDateInput("2026-02-31"), null, "Calendar rollover Feb 31 must be rejected");
    assert.strictEqual(parseValidDateInput("2024-02-29")?.toISOString().slice(0, 10), "2024-02-29");
    assert.strictEqual(parseValidDateInput("2025-02-29"), null, "Non-leap year Feb 29 must be rejected");
    assert.strictEqual(parseValidDateInput("not-a-date"), null);

    assert.deepStrictEqual(parseGenerationCount(undefined, 5), { ok: true, count: 5 });
    assert.deepStrictEqual(parseGenerationCount(200, 5), { ok: true, count: 20 });
    assert.strictEqual(parseGenerationCount(-3, 5).ok, false);
    assert.strictEqual(parseGenerationCount("5", 5).ok, false);

    assert.deepStrictEqual(parseQuizDifficulty("hard"), { ok: true, difficulty: "HARD" });
    assert.strictEqual(parseQuizDifficulty("extreme").ok, false);

    const refMockDb: any = {
      subject: {
        findFirst: async ({ where }: any) =>
          where.id === "sub_owned" && where.userId === "u1"
            ? { id: "sub_owned", name: "Physics" }
            : null,
      },
      topic: {
        findFirst: async ({ where }: any) =>
          where.id === "top_owned" && where.subject?.userId === "u1"
            ? { id: "top_owned", name: "Kinematics", subjectId: "sub_owned" }
            : null,
      },
      note: {
        findFirst: async ({ where }: any) =>
          where.id === "note_owned" && where.userId === "u1"
            ? { id: "note_owned", content: "v = u + at" }
            : null,
      },
    };

    const crossUserNote = await verifyOwnedStudyRefs(refMockDb, "u1", { noteId: "note_other" });
    assert.deepStrictEqual(crossUserNote, {
      ok: false,
      status: 404,
      error: "Note not found or access denied.",
    });

    const crossUserSubj = await verifyOwnedStudyRefs(refMockDb, "u1", { subjectId: "sub_other" });
    assert.strictEqual(crossUserSubj.ok, false);
    assert.strictEqual(crossUserSubj.ok ? 0 : crossUserSubj.status, 404);

    const validRefs = await verifyOwnedStudyRefs(refMockDb, "u1", {
      subjectId: "sub_owned",
      topicId: "top_owned",
      noteId: "note_owned",
    });
    assert.strictEqual(validRefs.ok, true);
    console.log("  PASS: 3. AUD-11 & AUD-16 Pure validators reject invalid dates, counts, difficulties, and foreign IDs");
  }

  // 4. AUD-17: Focus, Notes, Flashcards, Quizzes UI error & dialog cleanup
  {
    const focusSrc = fs.readFileSync(path.resolve("app/(app)/focus/focus-client.tsx"), "utf8");
    const focusProviderSrc = fs.readFileSync(path.resolve("components/providers/focus-timer-provider.tsx"), "utf8");
    const notesSrc = fs.readFileSync(path.resolve("app/(app)/notes/notes-client.tsx"), "utf8");
    const flashSrc = fs.readFileSync(path.resolve("app/(app)/flashcards/flashcards-client.tsx"), "utf8");
    const quizSrc = fs.readFileSync(path.resolve("app/(app)/quizzes/quizzes-client.tsx"), "utf8");

    assert.ok(!focusSrc.includes("alert("), "FocusClient must not use window.alert");
    assert.ok(!focusProviderSrc.includes("alert("), "FocusTimerProvider must not use window.alert");
    assert.ok(!focusSrc.includes("xpAwarded"), "FocusClient must not display XP copy");
    assert.ok(!focusProviderSrc.includes("xpAwarded"), "FocusTimerProvider must not display XP copy");
    assert.ok(focusProviderSrc.includes("Unable to save your focus session right now"));

    assert.ok(!notesSrc.includes("confirm("), "NotesClient must use ConfirmDeleteModal instead of window.confirm");
    assert.ok(notesSrc.includes("<ConfirmDeleteModal"));
    assert.ok(notesSrc.includes("sanitizeNoteClientError"));

    assert.ok(flashSrc.includes("if (!res.ok)") && flashSrc.includes("Unable to save your flashcard review"));
    assert.ok(quizSrc.includes("attemptError"));
    console.log("  PASS: 4. AUD-17 Focus/Notes/Flashcards/Quizzes replace browser dialogs and surface errors cleanly");
  }

  // 5. AUD-19: RSC query trimming & Prisma schema indexes
  {
    const quizzesPage = fs.readFileSync(path.resolve("app/(app)/quizzes/page.tsx"), "utf8");
    const flashcardsPage = fs.readFileSync(path.resolve("app/(app)/flashcards/page.tsx"), "utf8");
    const notesPage = fs.readFileSync(path.resolve("app/(app)/notes/page.tsx"), "utf8");
    const quizzesApi = fs.readFileSync(path.resolve("app/api/quizzes/route.ts"), "utf8");
    const schema = fs.readFileSync(path.resolve("prisma/schema.prisma"), "utf8");

    assert.ok(quizzesPage.includes("select: { id: true, title: true }") && quizzesPage.includes("take: 50"));
    assert.ok(flashcardsPage.includes("select: { id: true, title: true }") && flashcardsPage.includes("take: 50"));
    assert.ok(notesPage.includes("take: 100"));
    assert.ok(quizzesApi.includes("take: 50"));

    assert.ok(schema.includes("@@index([subjectId])"));
    assert.ok(schema.includes("@@index([topicId])"));
    console.log("  PASS: 5. AUD-19 RSC queries trimmed and schema indexes declared");
  }

  // 6. AUD-15, AUD-11, AUD-16, AUD-19: Live route execution tests with mocked Prisma + RateLimiter + Auth
  {
    let reservationAttempts = 0;
    let topicUpdateManyCalled = false;

    const mockPrisma: any = {
      studyTask: {
        findUnique: async ({ where }: any) =>
          where.id === "task_with_deleted_topic" || where.id === "tk_1"
            ? {
                id: where.id,
                topicId: "deleted_topic_id",
                completed: false,
                completedAt: null,
                durationMinutes: 30,
                actualMinutes: 0,
                plan: { userId: "wave2_user_1" },
              }
            : null,
        update: async ({ where, data }: any) => ({ id: where.id, ...data }),
      },
      topic: {
        findFirst: async () => null,
        updateMany: async () => {
          topicUpdateManyCalled = true;
          return { count: 0 };
        },
        update: async () => {
          throw new Error("Should never call unchecked prisma.topic.update");
        },
      },
      subject: {
        findFirst: async () => null,
      },
      note: {
        findFirst: async () => null,
      },
      flashcardDeck: {
        findFirst: async () => null,
      },
      userSubscription: {
        findUnique: async () => ({
          id: "sub_w2",
          userId: "wave2_user_1",
          tier: "FREE",
          monthlyCredits: 10,
          extraCredits: 0,
          pendingCredits: 0,
          version: 1,
          renewsAt: new Date(Date.now() + 86400000),
        }),
      },
      aICreditReservation: {
        create: async () => {
          reservationAttempts++;
          return { id: "res_w2" };
        },
      },
    };

    const prevPrisma = (globalThis as any).prisma;
    const store = new InMemoryRateLimiterStore();
    __setRateLimiterStore(store);
    (globalThis as any).prisma = mockPrisma;
    __setTestTokenVerifier((async () => ({
      uid: "wave2_user_1",
      email: "wave2@smartstudy.ai",
      email_verified: true,
      aud: "smartstudy-ai",
      auth_time: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 3600,
      iat: Math.floor(Date.now() / 1000),
      iss: "https://securetoken.google.com/smartstudy-ai",
      sub: "wave2_user_1",
      firebase: { identities: {}, sign_in_provider: "custom" },
    })) as any);

    try {
      const tasksRoute = await import("../../app/api/tasks/route");
      const quizGenRoute = await import("../../app/api/quizzes/generate/route");
      const flashGenRoute = await import("../../app/api/flashcards/generate/route");
      const summarizeRoute = await import("../../app/api/ai/summarize-note/route");
      const reviewRoute = await import("../../app/api/flashcards/review/route");
      const subjectsRoute = await import("../../app/api/subjects/route");
      const topicsRoute = await import("../../app/api/topics/route");
      const scheduleRoute = await import("../../app/api/schedule/route");
      const rescheduleRoute = await import("../../app/api/tasks/reschedule/route");
      const sessionRoute = await import("../../app/api/auth/session/route");
      const analyticsRoute = await import("../../app/api/analytics/route");

      // AUD-15: Missing topic on task completion must succeed without P2025 500
      const taskPatchRes = await tasksRoute.PATCH(
        new Request("http://localhost/api/tasks", {
          method: "PATCH",
          headers: { Authorization: `Bearer ${validToken}`, "Content-Type": "application/json" },
          body: JSON.stringify({ id: "task_with_deleted_topic", completed: true }),
        })
      );
      assert.strictEqual(taskPatchRes.status, 200);
      assert.strictEqual(topicUpdateManyCalled, false, "When findFirst returns null, update is skipped cleanly");

      // AUD-11: Unowned noteId returns 404 BEFORE credit reservation
      for (const [label, fn, body] of [
        ["quizzes/generate", quizGenRoute.POST, { noteId: "foreign_note", count: 5, difficulty: "MEDIUM" }],
        ["flashcards/generate", flashGenRoute.POST, { topicId: "foreign_topic", count: 5 }],
        ["summarize-note", summarizeRoute.POST, { noteId: "foreign_note", content: "Study notes content" }],
      ] as const) {
        const res = await fn(
          new Request("http://localhost/api/test", {
            method: "POST",
            headers: { Authorization: `Bearer ${validToken}`, "Content-Type": "application/json" },
            body: JSON.stringify(body),
          })
        );
        assert.strictEqual(res.status, 404, `${label} must return 404 for unowned FK`);
      }
      assert.strictEqual(reservationAttempts, 0, "No credits may be reserved on 404 foreign ref check");

      // AUD-16: Malformed JSON -> 400
      const badJsonRes = await quizGenRoute.POST(
        new Request("http://localhost/api/quizzes/generate", {
          method: "POST",
          headers: { Authorization: `Bearer ${validToken}`, "Content-Type": "application/json" },
          body: "{bad",
        })
      );
      assert.strictEqual(badJsonRes.status, 400);

      // Fractional rating rejected
      const badRatingRes = await reviewRoute.POST(
        new Request("http://localhost/api/flashcards/review", {
          method: "POST",
          headers: { Authorization: `Bearer ${validToken}`, "Content-Type": "application/json" },
          body: JSON.stringify({ cardId: "c1", rating: 2.5 }),
        })
      );
      assert.strictEqual(badRatingRes.status, 400);

      // Invalid subject examDate -> 400
      const badDateRes = await subjectsRoute.POST(
        new Request("http://localhost/api/subjects", {
          method: "POST",
          headers: { Authorization: `Bearer ${validToken}`, "Content-Type": "application/json" },
          body: JSON.stringify({ name: "Math", examDate: "2026-02-31" }),
        })
      );
      assert.strictEqual(badDateRes.status, 400);

      // Invalid topic confidence -> 400
      const badTopicRes = await topicsRoute.POST(
        new Request("http://localhost/api/topics", {
          method: "POST",
          headers: { Authorization: `Bearer ${validToken}`, "Content-Type": "application/json" },
          body: JSON.stringify({ subjectId: "sub_1", name: "Graphs", confidence: 9 }),
        })
      );
      assert.strictEqual(badTopicRes.status, 400);

      // Negative schedule minutes -> 400
      const badSchedRes = await scheduleRoute.PATCH(
        new Request("http://localhost/api/schedule", {
          method: "PATCH",
          headers: { Authorization: `Bearer ${validToken}`, "Content-Type": "application/json" },
          body: JSON.stringify({ weekdayMinutes: -45, weekendMinutes: 120 }),
        })
      );
      assert.strictEqual(badSchedRes.status, 400);

      // Calendar rollover reschedule -> 400
      const rolloverRes = await rescheduleRoute.PATCH(
        new Request("http://localhost/api/tasks/reschedule", {
          method: "PATCH",
          headers: { Authorization: `Bearer ${validToken}`, "Content-Type": "application/json" },
          body: JSON.stringify({ taskId: "tk_1", targetDate: "2026-02-31" }),
        })
      );
      assert.strictEqual(rolloverRes.status, 400);

      // AUD-19: DELETE /api/auth/session & GET /api/analytics enforce rate limits (429)
      for (let i = 0; i < 15; i++) {
        const okDel = await sessionRoute.DELETE(
          new Request("http://localhost/api/auth/session", {
            method: "DELETE",
            headers: { "x-real-ip": "198.51.100.42" },
          })
        );
        assert.strictEqual(okDel.status, 200);
      }
      const rateLimitedDel = await sessionRoute.DELETE(
        new Request("http://localhost/api/auth/session", {
          method: "DELETE",
          headers: { "x-real-ip": "198.51.100.42" },
        })
      );
      assert.strictEqual(rateLimitedDel.status, 429);

      // Simulate hitting ANALYTICS_READ (30/min) cleanly
      for (let i = 0; i < 30; i++) {
        await store.increment(`user:wave2_user_1:analytics`, 60_000);
      }
      const rateLimitedAnalytics = await analyticsRoute.GET(
        new Request("http://localhost/api/analytics", {
          headers: { Authorization: `Bearer ${validToken}` },
        })
      );
      assert.strictEqual(rateLimitedAnalytics.status, 429);

      console.log("  PASS: 6. AUD-11/15/16/19 API handlers enforce validation, ownership, missing-topic safety & rate limits");
    } finally {
      (globalThis as any).prisma = prevPrisma;
      __setRateLimiterStore(null);
      __setTestTokenVerifier(null);
    }
  }

  console.log("\n=== ALL WAVE 2 HARDENING TESTS PASSED ===");
}

main().catch((err) => {
  console.error("Wave 2 hardening test failed:", err);
  process.exit(1);
});
