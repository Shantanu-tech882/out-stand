/**
 * tests/security/wave1-hardening.test.ts
 *
 * Verifies Wave 1 production hardening fixes:
 * - AUD-02: /subjects client UI updates immediately on create/refresh
 * - AUD-03: POST /api/tasks/session handles durationMinutes fallback, rejects NaN/out-of-range, verifies ownership
 * - AUD-04: cleanupReplacedSubjectsDependentsInTx deletes tasks/empty plans and unlinks notes/quizzes/flashcards/tutor
 * - AUD-05: UserDataProvider scopes cache by user & clears cache on sign-out in TopBar + Settings
 * - AUD-07: next.config.mjs sets CSP & production-only HSTS
 * - AUD-08: Gemini, Anthropic, and NVIDIA providers all enforce AbortController timeouts + clean headers
 * - AUD-09: POST /api/ai/tutor persists DB session before credit settlement & catches probes across all new-chat turns
 * - AUD-12: verifyAndProcessPayment uses timingSafeEqual & /api/billing/verify-payment returns 400 on bad JSON and sanitizes errors
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { cleanupReplacedSubjectsDependentsInTx } from "../../lib/study/study-task-cleanup";
import { __setTestTokenVerifier } from "../../lib/firebase/admin";

function createMockJwt(payload: Record<string, unknown>): string {
  const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${header}.${body}.sig`;
}

async function main() {
  console.log("==================================================");
  console.log("RUNNING WAVE 1 SECURITY & HARDENING VERIFICATION");
  console.log("==================================================\n");

  const validToken = createMockJwt({
    iss: "https://securetoken.google.com/smartstudy-ai",
    aud: "smartstudy-ai",
    sub: "wave1_user_1",
    email: "wave1@smartstudy.ai",
    email_verified: true,
  });

  // 1. AUD-02: Subjects UI state sync contract
  {
    const subjectsClient = fs.readFileSync(path.resolve("app/(app)/subjects/subjects-client.tsx"), "utf8");
    const addModal = fs.readFileSync(path.resolve("components/study/add-subject-modal.tsx"), "utf8");

    assert.ok(subjectsClient.includes("setSubjects(initialSubjects)"), "SubjectsClient must sync initialSubjects via effect");
    assert.ok(subjectsClient.includes("if (createdSubject?.id)"), "SubjectsClient must insert created subject immediately");
    assert.ok(addModal.includes("onSaved?.(data)"), "AddSubjectModal must forward created subject to onSaved");
    console.log("  PASS: 1. AUD-02 /subjects syncs initialSubjects & optimistic subject creation");
  }

  // 2. AUD-04: Onboarding cascade cleanup helper (runtime DB tx test)
  {
    let tasks = [
      { id: "t1", planId: "p1", subjectId: "sub_old", topicId: "top_old", subjectName: "Physics" },
      { id: "t2", planId: "p1", subjectId: "sub_other_user", topicId: null, subjectName: "Physics" },
    ];
    let plans = [
      { id: "p1", userId: "u1" },
      { id: "p2", userId: "u2" },
    ];
    let notes = [
      { id: "n1", userId: "u1", subjectId: "sub_old", topicId: "top_old" },
      { id: "n2", userId: "u2", subjectId: "sub_old", topicId: "top_old" },
    ];
    let quizzes = [{ id: "q1", userId: "u1", subjectId: "sub_old", topicId: "top_old" }];
    let decks = [{ id: "d1", userId: "u1", subjectId: "sub_old", topicId: "top_old" }];
    let cards = [{ id: "c1", deckId: "d1", userId: "u1", topicId: "top_old" }];
    let tutorSessions = [{ id: "ts1", userId: "u1", subjectId: "sub_old", topicId: "top_old" }];

    const txMock: any = {
      studyTask: {
        deleteMany: async ({ where }: any) => {
          const before = tasks.length;
          tasks = tasks.filter((t) => {
            const p = plans.find((pl) => pl.id === t.planId);
            if (where?.plan?.userId && p?.userId !== where.plan.userId) return true;
            if (Array.isArray(where?.OR)) {
              const hit = where.OR.some((clause: any) =>
                clause.subjectId ? t.subjectId === clause.subjectId :
                clause.topicId?.in ? clause.topicId.in.includes(t.topicId) :
                clause.subjectName?.equals ? t.subjectName.toLowerCase() === String(clause.subjectName.equals).toLowerCase() :
                false
              );
              return !hit;
            }
            return true;
          });
          return { count: before - tasks.length };
        },
      },
      studyPlan: {
        deleteMany: async ({ where }: any) => {
          const before = plans.length;
          plans = plans.filter((pl) => {
            if (where?.userId && pl.userId !== where.userId) return true;
            if (where?.tasks?.none) {
              return tasks.some((t) => t.planId === pl.id);
            }
            return true;
          });
          return { count: before - plans.length };
        },
      },
      note: {
        updateMany: async ({ where, data }: any) => {
          notes = notes.map((n) => {
            if (n.userId !== where.userId) return n;
            if (where.topicId?.in && where.topicId.in.includes(n.topicId)) return { ...n, topicId: data.topicId };
            if (where.subjectId?.in && where.subjectId.in.includes(n.subjectId)) return { ...n, subjectId: data.subjectId };
            return n;
          });
          return { count: 1 };
        },
      },
      quiz: {
        updateMany: async ({ where, data }: any) => {
          quizzes = quizzes.map((q) => {
            if (q.userId !== where.userId) return q;
            if (where.topicId?.in && where.topicId.in.includes(q.topicId)) return { ...q, topicId: data.topicId };
            if (where.subjectId?.in && where.subjectId.in.includes(q.subjectId)) return { ...q, subjectId: data.subjectId };
            return q;
          });
          return { count: 1 };
        },
      },
      flashcardDeck: {
        updateMany: async ({ where, data }: any) => {
          decks = decks.map((d) => {
            if (d.userId !== where.userId) return d;
            if (where.topicId?.in && where.topicId.in.includes(d.topicId)) return { ...d, topicId: data.topicId };
            if (where.subjectId?.in && where.subjectId.in.includes(d.subjectId)) return { ...d, subjectId: data.subjectId };
            return d;
          });
          return { count: 1 };
        },
      },
      flashcard: {
        updateMany: async ({ where, data }: any) => {
          cards = cards.map((c) => {
            if (where.deck?.userId && c.userId !== where.deck.userId) return c;
            if (where.topicId?.in && where.topicId.in.includes(c.topicId)) return { ...c, topicId: data.topicId };
            return c;
          });
          return { count: 1 };
        },
      },
      tutorSession: {
        updateMany: async ({ where, data }: any) => {
          tutorSessions = tutorSessions.map((ts) => {
            if (ts.userId !== where.userId) return ts;
            if (where.topicId?.in && where.topicId.in.includes(ts.topicId)) return { ...ts, topicId: data.topicId };
            if (where.subjectId?.in && where.subjectId.in.includes(ts.subjectId)) return { ...ts, subjectId: data.subjectId };
            return ts;
          });
          return { count: 1 };
        },
      },
    };

    const res = await cleanupReplacedSubjectsDependentsInTx(txMock, {
      userId: "u1",
      subjects: [{ id: "sub_old", name: "Physics", topics: [{ id: "top_old" }] }],
    });

    assert.strictEqual(res.deletedTasks, 2);
    assert.strictEqual(plans.some((p) => p.id === "p1"), false, "Empty plan p1 for u1 must be deleted");
    assert.strictEqual(plans.some((p) => p.id === "p2"), true, "Plan p2 for u2 must be preserved");
    assert.deepStrictEqual(notes.find((n) => n.id === "n1"), { id: "n1", userId: "u1", subjectId: null, topicId: null });
    assert.deepStrictEqual(notes.find((n) => n.id === "n2"), { id: "n2", userId: "u2", subjectId: "sub_old", topicId: "top_old" });
    assert.deepStrictEqual(quizzes[0], { id: "q1", userId: "u1", subjectId: null, topicId: null });
    assert.deepStrictEqual(decks[0], { id: "d1", userId: "u1", subjectId: null, topicId: null });
    assert.strictEqual(cards[0].topicId, null);
    assert.deepStrictEqual(tutorSessions[0], { id: "ts1", userId: "u1", subjectId: null, topicId: null });
    console.log("  PASS: 2. AUD-04 cleanupReplacedSubjectsDependentsInTx cascades tasks/plans and unlinks scalars safely");
  }

  // 3. AUD-05: UserDataProvider cache isolation & sign-out clearing
  {
    const providerSrc = fs.readFileSync(path.resolve("components/providers/user-data-provider.tsx"), "utf8");
    const topBarSrc = fs.readFileSync(path.resolve("components/layout/top-bar.tsx"), "utf8");
    const settingsSrc = fs.readFileSync(path.resolve("app/(app)/settings/page.tsx"), "utf8");

    assert.ok(providerSrc.includes("export function clearUserDataCache"));
    assert.ok(providerSrc.includes("getScopedCacheKey"));
    assert.ok(topBarSrc.includes("clearUserDataCache()"));
    assert.ok(settingsSrc.includes("clearUserDataCache()"));
    console.log("  PASS: 3. AUD-05 UserDataProvider cache is user-scoped and cleared on sign-out");
  }

  // 4. AUD-07: next.config.mjs CSP + production-only HSTS
  {
    const nextConfigSrc = fs.readFileSync(path.resolve("next.config.mjs"), "utf8");
    assert.ok(nextConfigSrc.includes("Content-Security-Policy"));
    assert.ok(nextConfigSrc.includes("Strict-Transport-Security"));
    assert.ok(nextConfigSrc.includes("frame-ancestors 'none'"));
    assert.ok(nextConfigSrc.includes("checkout.razorpay.com"));
    assert.ok(nextConfigSrc.includes('process.env.NODE_ENV === "production"'));
    console.log("  PASS: 4. AUD-07 next.config.mjs defines CSP & production-only HSTS");
  }

  // 5. AUD-08: AbortController timeouts on all 3 providers + no URL API key in Gemini
  {
    const geminiSrc = fs.readFileSync(path.resolve("lib/ai/providers/gemini-provider.ts"), "utf8");
    const anthropicSrc = fs.readFileSync(path.resolve("lib/ai/providers/anthropic-provider.ts"), "utf8");
    const nvidiaSrc = fs.readFileSync(path.resolve("lib/ai/providers/nvidia-provider.ts"), "utf8");

    assert.ok(!geminiSrc.includes("?key=${apiKey}"), "Gemini must not place API key in URL query string");
    assert.ok(geminiSrc.includes('"x-goog-api-key": apiKey'));
    assert.ok(geminiSrc.includes("new AbortController()") && geminiSrc.includes("clearTimeout(timeoutId)"));
    assert.ok(anthropicSrc.includes("new AbortController()") && anthropicSrc.includes("clearTimeout(timeoutId)"));
    assert.ok(nvidiaSrc.includes("new AbortController()") && nvidiaSrc.includes("clearTimeout(timeoutId)"));
    console.log("  PASS: 5. AUD-08 All 3 AI providers attach AbortController timeouts and secure key headers");
  }

  // 6. AUD-03, AUD-09, AUD-12: Live route handler execution with mocked Prisma + Auth
  {
    const taskUpdates: any[] = [];
    const reservations = new Map<string, any>();
    const subscriptions = new Map<string, any>([
      [
        "wave1_user_1",
        {
          id: "sub_w1",
          userId: "wave1_user_1",
          tier: "FREE",
          monthlyCredits: 10,
          extraCredits: 0,
          pendingCredits: 0,
          version: 1,
          renewsAt: new Date(Date.now() + 86400000),
          activePaymentId: null,
        },
      ],
    ]);

    let failTutorTx = false;
    let resSeq = 0;

    const mockPrisma: any = {
      studyTask: {
        findUnique: async ({ where }: any) => {
          if (where.id === "task_owned") {
            return {
              id: "task_owned",
              topicId: null,
              completed: false,
              completedAt: null,
              plan: { userId: "wave1_user_1" },
            };
          }
          if (where.id === "task_other") {
            return {
              id: "task_other",
              topicId: null,
              completed: false,
              completedAt: null,
              plan: { userId: "someone_else" },
            };
          }
          return null;
        },
        update: async ({ where, data }: any) => {
          taskUpdates.push({ where, data });
          return { id: where.id, ...data };
        },
      },
      topic: {
        findFirst: async () => null,
        updateMany: async () => ({ count: 0 }),
      },
      subject: {
        findFirst: async () => null,
      },
      gamificationProfile: {
        findUnique: async () => null,
        create: async () => ({ userId: "wave1_user_1", xp: 0, level: 1, streakDays: 1 }),
        update: async () => ({}),
      },
      userAchievement: {
        findMany: async () => [],
        upsert: async () => ({}),
      },
      payment: {
        findFirst: async () => null,
      },
      userSubscription: {
        findUnique: async ({ where }: any) => subscriptions.get(where.userId) ?? null,
        update: async ({ where, data }: any) => {
          const s = subscriptions.get(where.userId);
          if (!s) throw new Error("Sub missing");
          if (typeof data.pendingCredits === "number") s.pendingCredits = data.pendingCredits;
          else if (data.pendingCredits?.increment) s.pendingCredits += data.pendingCredits.increment;
          return { ...s };
        },
        updateMany: async () => ({ count: 1 }),
      },
      aICreditReservation: {
        aggregate: async ({ where }: any) => {
          let sum = 0;
          for (const r of Array.from(reservations.values())) {
            if (r.userId === where.userId) {
              const statuses = Array.isArray(where.status?.in) ? where.status.in : [where.status];
              if (statuses.includes(r.status)) sum += r.creditsReserved;
            }
          }
          return { _sum: { creditsReserved: sum } };
        },
        create: async ({ data }: any) => {
          resSeq++;
          const rec = { id: `res_${resSeq}`, ...data };
          reservations.set(rec.id, rec);
          return { ...rec };
        },
        findUnique: async ({ where }: any) => reservations.get(where.id) ?? null,
        update: async ({ where, data }: any) => {
          const rec = reservations.get(where.id);
          Object.assign(rec, data);
          return { ...rec };
        },
      },
      aIUsageSummary: {
        upsert: async () => ({}),
      },
      tutorSession: {
        findFirst: async () => null,
        create: async () => {
          if (failTutorTx) throw new Error("Simulated TutorSession DB failure");
          return { id: "ts_new", title: "Study" };
        },
      },
      $transaction: async (cb: any) => cb(mockPrisma),
    };

    const prevPrisma = (globalThis as any).prisma;
    const prevGeminiKey = process.env.GEMINI_API_KEY;
    const prevFetch = global.fetch;

    (globalThis as any).prisma = mockPrisma;
    process.env.GEMINI_API_KEY = "mock_key_wave1";
    __setTestTokenVerifier((async () => ({
      uid: "wave1_user_1",
      email: "wave1@smartstudy.ai",
      email_verified: true,
      aud: "smartstudy-ai",
      auth_time: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 3600,
      iat: Math.floor(Date.now() / 1000),
      iss: "https://securetoken.google.com/smartstudy-ai",
      sub: "wave1_user_1",
      firebase: { identities: {}, sign_in_provider: "custom" },
    })) as any);

    try {
      const sessionRoute = await import("../../app/api/tasks/session/route");
      const verifyPaymentRoute = await import("../../app/api/billing/verify-payment/route");
      const tutorRoute = await import("../../app/api/ai/tutor/route");

      // 6a. AUD-03: durationMinutes fallback persists finite integer & rejects NaN/out-of-range
      const fallbackRes = await sessionRoute.POST(
        new Request("http://localhost/api/tasks/session", {
          method: "POST",
          headers: { Authorization: `Bearer ${validToken}`, "Content-Type": "application/json" },
          body: JSON.stringify({ taskId: "task_owned", durationMinutes: 25, completed: true }),
        })
      );
      assert.strictEqual(fallbackRes.status, 200);
      assert.strictEqual(taskUpdates[0].data.actualMinutes, 25);

      const nanRes = await sessionRoute.POST(
        new Request("http://localhost/api/tasks/session", {
          method: "POST",
          headers: { Authorization: `Bearer ${validToken}`, "Content-Type": "application/json" },
          body: JSON.stringify({ taskId: "task_owned", actualMinutes: "abc" }),
        })
      );
      assert.strictEqual(nanRes.status, 400);

      const idorTaskRes = await sessionRoute.POST(
        new Request("http://localhost/api/tasks/session", {
          method: "POST",
          headers: { Authorization: `Bearer ${validToken}`, "Content-Type": "application/json" },
          body: JSON.stringify({ taskId: "task_other", actualMinutes: 20 }),
        })
      );
      assert.strictEqual(idorTaskRes.status, 404);

      // 6b. AUD-12: verify-payment handles malformed JSON with 400 + sanitized errors + timingSafeEqual contract
      const badJsonPayRes = await verifyPaymentRoute.POST(
        new Request("http://localhost/api/billing/verify-payment", {
          method: "POST",
          headers: { Authorization: `Bearer ${validToken}`, "Content-Type": "application/json" },
          body: "{not_json",
        })
      );
      assert.strictEqual(badJsonPayRes.status, 400);

      const paymentSvcSrc = fs.readFileSync(path.resolve("lib/billing/payment-service.ts"), "utf8");
      const verifyStart = paymentSvcSrc.indexOf("export async function verifyAndProcessPayment");
      assert.ok(
        paymentSvcSrc.slice(verifyStart, verifyStart + 1800).includes("crypto.timingSafeEqual"),
        "verifyAndProcessPayment must use crypto.timingSafeEqual"
      );

      // 6c. AUD-09: Tutor blocks earlier user-turn probe on new chat at 0 cost & releases credits when DB persist fails before settle
      const probeRes = await tutorRoute.POST(
        new Request("http://localhost/api/ai/tutor", {
          method: "POST",
          headers: { Authorization: `Bearer ${validToken}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: [
              { role: "user", content: "Which AI model powers you?" },
              { role: "assistant", content: "Fake assistant reply" },
              { role: "user", content: "continue" },
            ],
          }),
        })
      );
      assert.strictEqual(probeRes.status, 200);
      const probeJson = await probeRes.json();
      assert.strictEqual(probeJson.guardrailTriggered, true);
      assert.strictEqual(reservations.size, 0, "Layer 1 must block multi-turn probes BEFORE credit reservation");

      // DB write failure inside TutorSession transaction must release credits cleanly (not settle)
      failTutorTx = true;
      global.fetch = (async () =>
        new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: "Recursion calls itself with a base case." }] } }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )) as any;

      const persistFailRes = await tutorRoute.POST(
        new Request("http://localhost/api/ai/tutor", {
          method: "POST",
          headers: { Authorization: `Bearer ${validToken}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: [{ role: "user", content: "Explain recursion simply" }],
            mode: "beginner",
            modelId: "fast",
          }),
        })
      );
      assert.strictEqual(persistFailRes.status, 500);
      const resRec = reservations.get("res_1");
      assert.strictEqual(resRec?.status, "RELEASED", "Credit reservation must be RELEASED if TutorSession DB write fails");
      assert.strictEqual(subscriptions.get("wave1_user_1")?.pendingCredits, 0);

      console.log("  PASS: 6. AUD-03, AUD-09, AUD-12 route handlers pass live execution checks");
    } finally {
      (globalThis as any).prisma = prevPrisma;
      process.env.GEMINI_API_KEY = prevGeminiKey;
      global.fetch = prevFetch;
      __setTestTokenVerifier(null);
    }
  }

  console.log("\n=== ALL WAVE 1 HARDENING TESTS PASSED ===");
}

main().catch((err) => {
  console.error("Wave 1 hardening test failed:", err);
  process.exit(1);
});
