/**
 * tests/security/step3-financial-integrity.test.ts
 *
 * Standalone CI regression tests for FIN-01, FIN-02, and FIN-03:
 * - FIN-01: Two-bucket monthly vs. purchased credit accounting + renewal + refund floor
 * - FIN-02: Conditional PENDING -> FAILED payment guards (cannot downgrade PAID or REFUNDED)
 * - FIN-03: Atomic AI persistence + credit settlement rollback (no free outputs on failed settlement)
 */

import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();

function createMockJwt(payload: Record<string, unknown>): string {
  const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${header}.${body}.sig`;
}

async function run() {
  console.log("==================================================");
  console.log("RUNNING STEP 3 FINANCIAL INTEGRITY TESTS (FIN-01..03)");
  console.log("==================================================\n");

  // -------------------------------------------------------------------------
  // In-memory transactional mock Prisma (with snapshot rollback on throw)
  // -------------------------------------------------------------------------
  interface MockSub {
    id: string;
    userId: string;
    tier: string;
    monthlyCredits: number;
    extraCredits: number;
    pendingCredits: number;
    version: number;
    renewsAt: Date;
    activePaymentId: string | null;
    createdAt: Date;
    updatedAt: Date;
  }
  interface MockRes {
    id: string;
    userId: string;
    modelId: string;
    feature: string;
    creditsReserved: number;
    status: string;
    failureReason: string | null;
    billingCycleStart: Date;
    billingCycleEnd: Date;
    createdAt: Date;
    updatedAt: Date;
    settledAt: Date | null;
    releasedAt: Date | null;
  }
  interface MockPayment {
    id: string;
    userId: string;
    provider: string;
    providerOrderId: string;
    providerPaymentId: string | null;
    amount: number;
    currency: string;
    type: string;
    tier: string | null;
    creditsPurchased: number | null;
    status: string;
    metadata: string | null;
    createdAt: Date;
    updatedAt: Date;
  }

  const subs = new Map<string, MockSub>();
  const reservations = new Map<string, MockRes>();
  const payments = new Map<string, MockPayment>();
  const quizzes = new Map<string, any>();
  const summaries = new Map<string, { creditsUsed: number; requestCount: number }>();
  let unguardedPaymentUpdateCalled = false;
  let flipPaymentBeforeFailUpdate: { paymentId: string; toStatus: string } | null = null;
  let forceReservationReleasedBeforeSettle = false;
  let quizCreateCalls = 0;

  const cloneMap = <T>(m: Map<string, T>) => {
    const out = new Map<string, T>();
    for (const [k, v] of m.entries()) {
      out.set(k, structuredClone(v));
    }
    return out;
  };

  const mockPrisma: any = {
    userSubscription: {
      findUnique: async ({ where }: any) => {
        const s = subs.get(where.userId);
        return s ? { ...s } : null;
      },
      create: async ({ data }: any) => {
        const rec: MockSub = {
          id: `sub_${subs.size + 1}`,
          userId: data.userId,
          tier: data.tier ?? "FREE",
          monthlyCredits: data.monthlyCredits ?? 10,
          extraCredits: data.extraCredits ?? 0,
          pendingCredits: data.pendingCredits ?? 0,
          version: data.version ?? 1,
          renewsAt: new Date(data.renewsAt),
          activePaymentId: data.activePaymentId ?? null,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        subs.set(data.userId, rec);
        return { ...rec };
      },
      update: async ({ where, data }: any) => {
        const s = subs.get(where.userId);
        if (!s) throw new Error("Subscription missing");
        if (data.monthlyCredits !== undefined) s.monthlyCredits = data.monthlyCredits;
        if (typeof data.extraCredits === "number") s.extraCredits = data.extraCredits;
        if (data.pendingCredits?.increment !== undefined) s.pendingCredits += data.pendingCredits.increment;
        else if (typeof data.pendingCredits === "number") s.pendingCredits = data.pendingCredits;
        if (data.version?.increment !== undefined) s.version += data.version.increment;
        s.updatedAt = new Date();
        return { ...s };
      },
      updateMany: async ({ where, data }: any) => {
        const s = subs.get(where.userId);
        if (!s) return { count: 0 };
        if (where.version !== undefined && s.version !== where.version) return { count: 0 };
        if (where.renewsAt?.lte && s.renewsAt.getTime() > new Date(where.renewsAt.lte).getTime()) return { count: 0 };
        if (where.tier?.not && s.tier === where.tier.not) return { count: 0 };
        if (where.tier && typeof where.tier === "string" && s.tier !== where.tier) return { count: 0 };
        if (data.monthlyCredits !== undefined) s.monthlyCredits = data.monthlyCredits;
        if (typeof data.extraCredits === "number") s.extraCredits = data.extraCredits;
        if (data.renewsAt !== undefined) s.renewsAt = new Date(data.renewsAt);
        if (data.tier !== undefined) s.tier = data.tier;
        if (data.activePaymentId !== undefined) s.activePaymentId = data.activePaymentId;
        if (data.version?.increment !== undefined) s.version += data.version.increment;
        s.updatedAt = new Date();
        return { count: 1 };
      },
    },
    aICreditReservation: {
      create: async ({ data }: any) => {
        const rec: MockRes = {
          id: `res_${reservations.size + 1}`,
          userId: data.userId,
          modelId: data.modelId,
          feature: data.feature,
          creditsReserved: data.creditsReserved ?? 0,
          status: data.status ?? "PENDING",
          failureReason: data.failureReason ?? null,
          billingCycleStart: new Date(data.billingCycleStart),
          billingCycleEnd: new Date(data.billingCycleEnd),
          createdAt: new Date(),
          updatedAt: new Date(),
          settledAt: null,
          releasedAt: null,
        };
        reservations.set(rec.id, rec);
        return { ...rec };
      },
      findUnique: async ({ where }: any) => {
        const r = reservations.get(where.id);
        if (!r) return null;
        if (forceReservationReleasedBeforeSettle) {
          return { ...r, status: "RELEASED" };
        }
        return { ...r };
      },
      update: async ({ where, data }: any) => {
        const r = reservations.get(where.id);
        if (!r) throw new Error("Reservation missing");
        if (data.status !== undefined) r.status = data.status;
        if (data.modelId !== undefined) r.modelId = data.modelId;
        if (data.creditsReserved !== undefined) r.creditsReserved = data.creditsReserved;
        if (data.settledAt !== undefined) r.settledAt = data.settledAt;
        if (data.releasedAt !== undefined) r.releasedAt = data.releasedAt;
        if (data.failureReason !== undefined) r.failureReason = data.failureReason;
        r.updatedAt = new Date();
        return { ...r };
      },
      aggregate: async ({ where }: any) => {
        let sum = 0;
        for (const r of reservations.values()) {
          if (where.userId && r.userId !== where.userId) continue;
          if (where.status?.in && !where.status.in.includes(r.status)) continue;
          if (typeof where.status === "string" && r.status !== where.status) continue;
          if (where.billingCycleStart && r.billingCycleStart.getTime() !== new Date(where.billingCycleStart).getTime()) continue;
          if (where.billingCycleEnd && r.billingCycleEnd.getTime() !== new Date(where.billingCycleEnd).getTime()) continue;
          sum += r.creditsReserved;
        }
        return { _sum: { creditsReserved: sum } };
      },
    },
    aIUsageSummary: {
      upsert: async ({ where, create, update }: any) => {
        const k = where.userId_feature_modelId;
        const key = `${k.userId}:${k.feature}:${k.modelId}`;
        const existing = summaries.get(key);
        if (existing) {
          existing.creditsUsed += update.creditsUsed.increment;
          existing.requestCount += update.requestCount.increment;
        } else {
          summaries.set(key, {
            creditsUsed: create.creditsUsed,
            requestCount: create.requestCount,
          });
        }
        return summaries.get(key);
      },
    },
    payment: {
      findFirst: async ({ where }: any) => {
        for (const p of payments.values()) {
          if (where.providerOrderId && p.providerOrderId !== where.providerOrderId) continue;
          if (where.userId && p.userId !== where.userId) continue;
          return { ...p };
        }
        return null;
      },
      update: async () => {
        unguardedPaymentUpdateCalled = true;
        throw new Error("Unguarded prisma.payment.update must NOT be used for FAILED transitions");
      },
      updateMany: async ({ where, data }: any) => {
        const p = payments.get(where.id);
        if (!p) return { count: 0 };
        if (
          flipPaymentBeforeFailUpdate &&
          flipPaymentBeforeFailUpdate.paymentId === where.id &&
          data.status === "FAILED"
        ) {
          p.status = flipPaymentBeforeFailUpdate.toStatus;
          flipPaymentBeforeFailUpdate = null;
        }
        if (where.status && p.status !== where.status) return { count: 0 };
        if (data.status !== undefined) p.status = data.status;
        if (data.providerPaymentId !== undefined) p.providerPaymentId = data.providerPaymentId;
        p.updatedAt = new Date();
        return { count: 1 };
      },
    },
    quiz: {
      create: async ({ data }: any) => {
        quizCreateCalls++;
        const rec = { id: `quiz_${quizzes.size + 1}`, ...data };
        quizzes.set(rec.id, rec);
        return rec;
      },
    },
    subject: {
      findFirst: async () => null,
      findMany: async () => [],
    },
    topic: {
      findFirst: async () => null,
    },
    note: {
      findFirst: async () => null,
    },
    $transaction: async (cb: any) => {
      const subsSnap = cloneMap(subs);
      const resSnap = cloneMap(reservations);
      const paySnap = cloneMap(payments);
      const quizSnap = cloneMap(quizzes);
      const sumSnap = cloneMap(summaries);
      try {
        return await cb(mockPrisma);
      } catch (err) {
        subs.clear(); subsSnap.forEach((v, k) => subs.set(k, v));
        reservations.clear(); resSnap.forEach((v, k) => reservations.set(k, v));
        payments.clear(); paySnap.forEach((v, k) => payments.set(k, v));
        quizzes.clear(); quizSnap.forEach((v, k) => quizzes.set(k, v));
        summaries.clear(); sumSnap.forEach((v, k) => summaries.set(k, v));
        throw err;
      }
    },
  };

  const prevPrisma = (globalThis as any).prisma;
  const prevFetch = globalThis.fetch;
  const prevKeyId = process.env.RAZORPAY_KEY_ID;
  const prevKeySecret = process.env.RAZORPAY_KEY_SECRET;
  const prevGemini = process.env.GEMINI_API_KEY;
  const prevNodeEnv = process.env.NODE_ENV;
  const prevAllowMem = process.env.ALLOW_IN_MEMORY_RATE_LIMIT;

  (globalThis as any).prisma = mockPrisma;
  (process.env as Record<string, string | undefined>).NODE_ENV = "test";
  process.env.ALLOW_IN_MEMORY_RATE_LIMIT = "true";
  process.env.RAZORPAY_KEY_ID = "rzp_test_fin02";
  process.env.RAZORPAY_KEY_SECRET = "fin02_test_secret_key";
  process.env.GEMINI_API_KEY = "mock-gemini-key-fin03";

  const {
    getUserSubscription,
    setUserSubscriptionTier,
    removePurchasedCredits,
  } = await import("../../lib/ai/subscription-engine");
  const {
    validateAndReserveCredit,
    settleCreditReservation,
  } = await import("../../lib/ai/credit-engine");
  const { verifyAndProcessPayment } = await import("../../lib/billing/payment-service");
  const { __setTestTokenVerifier } = await import("../../lib/firebase/admin");
  const { InMemoryRateLimiterStore, __setRateLimiterStore } = await import("../../lib/rate-limiter");
  const quizGenerateRoute = await import("../../app/api/quizzes/generate/route");

  __setRateLimiterStore(new InMemoryRateLimiterStore());
  __setTestTokenVerifier(async () => ({
    uid: "fin03_user",
    email: "fin03@outstand.app",
    email_verified: true,
    aud: "smartstudy-ai",
    auth_time: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 3600,
    iat: Math.floor(Date.now() / 1000),
    iss: "https://securetoken.google.com/smartstudy-ai",
    sub: "fin03_user",
    firebase: { identities: {}, sign_in_provider: "custom" },
  }) as any);

  try {
    // -----------------------------------------------------------------------
    // TEST 1: FIN-01 Two-bucket credit accounting + renewal + refund clamp
    // -----------------------------------------------------------------------
    {
      const uid = "fin01_user";
      const t0 = new Date("2026-03-01T10:00:00.000Z");
      await setUserSubscriptionTier(uid, "FREE", { now: t0 });
      await mockPrisma.userSubscription.update({
        where: { userId: uid },
        data: { extraCredits: 50 },
      });

      // Spend 10 monthly + 33 of 50 extra = 43 total
      const r1 = await validateAndReserveCredit(uid, "fast", null, "TUTOR", {
        now: t0,
        explanationDepth: "advanced", // 4
      });
      assert.equal(r1.allowed, true);
      const s1 = await settleCreditReservation({
        reservationId: r1.reservationId!,
        creditsUsed: 10,
        modelId: "fast",
        options: { now: t0 },
      });
      assert.equal(s1.success, true);
      assert.equal(s1.monthlyCreditsUsed, 10);
      assert.equal(s1.extraCreditsUsed, 0);

      const r2 = await validateAndReserveCredit(uid, "fast", null, "TUTOR", {
        now: t0,
        explanationDepth: "advanced", // reservation hold mocked up via creditsUsed: 33
      });
      assert.equal(r2.allowed, true);
      const s2 = await settleCreditReservation({
        reservationId: r2.reservationId!,
        creditsUsed: 33,
        modelId: "fast",
        options: { now: t0 },
      });
      assert.equal(s2.success, true);
      assert.equal(s2.monthlyCreditsUsed, 0);
      assert.equal(s2.extraCreditsUsed, 33);

      const subAfterSpend = await getUserSubscription(uid, null, { now: t0 });
      assert.equal(subAfterSpend.extraCredits, 17);
      assert.equal(subAfterSpend.creditsUsed, 10);
      assert.equal(subAfterSpend.creditsRemaining, 17);

      // Cycle renewal resets monthlyCredits only; extraCredits stays 17 => 27 total (NOT 60!)
      const tRenewal = new Date("2026-04-05T10:00:00.000Z");
      const subAfterRenewal = await getUserSubscription(uid, null, { now: tRenewal });
      assert.equal(subAfterRenewal.creditsUsed, 0);
      assert.equal(subAfterRenewal.extraCredits, 17);
      assert.equal(subAfterRenewal.creditsRemaining, 27);

      // Refunding original 50-pack clamps unspent 17 -> 0 (leaving 10 monthly)
      const subAfterRefund = await removePurchasedCredits(uid, 50);
      assert.equal(subAfterRefund.extraCredits, 0);
      const subAfterRefundCheck = await getUserSubscription(uid, null, { now: tRenewal });
      assert.equal(subAfterRefundCheck.creditsRemaining, 10);

      console.log("  PASS: 1. FIN-01 Two-bucket settlement (10 monthly + 33/50 extra -> 17 -> 27 on renewal, refund clamp -> 0 extra)");
    }

    // -----------------------------------------------------------------------
    // TEST 2: FIN-01 Single-shot overflow across monthly + extra boundary
    // -----------------------------------------------------------------------
    {
      const uid = "fin01_overflow_user";
      const t0 = new Date("2026-03-01T10:00:00.000Z");
      await setUserSubscriptionTier(uid, "FREE", { now: t0 });
      await mockPrisma.userSubscription.update({
        where: { userId: uid },
        data: { extraCredits: 50 },
      });

      const r = await validateAndReserveCredit(uid, "fast", null, "TUTOR", {
        now: t0,
        explanationDepth: "advanced",
      });
      const s = await settleCreditReservation({
        reservationId: r.reservationId!,
        creditsUsed: 43,
        modelId: "fast",
        options: { now: t0 },
      });
      assert.equal(s.monthlyCreditsUsed, 10);
      assert.equal(s.extraCreditsUsed, 33);

      const post = await getUserSubscription(uid, null, { now: t0 });
      assert.equal(post.creditsRemaining, 17);
      const renewed = await getUserSubscription(uid, null, { now: new Date("2026-04-05T10:00:00.000Z") });
      assert.equal(renewed.creditsRemaining, 27);
      console.log("  PASS: 2. FIN-01 Single-shot overflow splits 43 -> 10 monthly + 33 extra cleanly");
    }

    // -----------------------------------------------------------------------
    // TEST 3: FIN-02 Forged/late verification cannot downgrade PAID or REFUNDED
    // -----------------------------------------------------------------------
    {
      const makePayment = (id: string, status: string) => {
        payments.set(id, {
          id,
          userId: "fin02_user",
          provider: "RAZORPAY",
          providerOrderId: `order_${id}`,
          providerPaymentId: status === "PENDING" ? null : `pay_${id}`,
          amount: 399,
          currency: "INR",
          type: "SUBSCRIPTION",
          tier: "PRO",
          creditsPurchased: 500,
          status,
          metadata: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
      };

      // 3a. Already REFUNDED + forged signature
      makePayment("pmt_refunded", "REFUNDED");
      await assert.rejects(() =>
        verifyAndProcessPayment({
          userId: "fin02_user",
          orderId: "order_pmt_refunded",
          paymentId: "pay_forged",
          signature: "bad_sig",
        })
      );
      assert.equal(payments.get("pmt_refunded")?.status, "REFUNDED");

      // 3b. PENDING races to PAID just before bad-signature conditional update
      makePayment("pmt_race_paid", "PENDING");
      flipPaymentBeforeFailUpdate = { paymentId: "pmt_race_paid", toStatus: "PAID" };
      await assert.rejects(() =>
        verifyAndProcessPayment({
          userId: "fin02_user",
          orderId: "order_pmt_race_paid",
          paymentId: "pay_forged",
          signature: "bad_sig",
        })
      );
      assert.equal(payments.get("pmt_race_paid")?.status, "PAID");

      // 3c. PENDING races to REFUNDED just before DEFINITIVE_MISMATCH conditional update
      makePayment("pmt_race_ref", "PENDING");
      const validSig = crypto
        .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET!)
        .update("order_pmt_race_ref|pay_mismatch")
        .digest("hex");
      globalThis.fetch = (async () =>
        new Response(
          JSON.stringify({
            id: "pay_mismatch",
            status: "authorized",
            amount: 39900,
            currency: "INR",
            order_id: "order_pmt_race_ref",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )) as typeof fetch;
      flipPaymentBeforeFailUpdate = { paymentId: "pmt_race_ref", toStatus: "REFUNDED" };
      await assert.rejects(() =>
        verifyAndProcessPayment({
          userId: "fin02_user",
          orderId: "order_pmt_race_ref",
          paymentId: "pay_mismatch",
          signature: validSig,
        })
      );
      assert.equal(payments.get("pmt_race_ref")?.status, "REFUNDED");

      // 3d. Legitimate PENDING + bad signature transitions to FAILED
      makePayment("pmt_pending_bad", "PENDING");
      await assert.rejects(() =>
        verifyAndProcessPayment({
          userId: "fin02_user",
          orderId: "order_pmt_pending_bad",
          paymentId: "pay_bad",
          signature: "bad_sig",
        })
      );
      assert.equal(payments.get("pmt_pending_bad")?.status, "FAILED");
      assert.equal(unguardedPaymentUpdateCalled, false);

      // Static guard: no unguarded prisma.payment.update for FAILED
      const paymentServiceSrc = fs.readFileSync(path.join(ROOT, "lib/billing/payment-service.ts"), "utf8");
      assert.equal(paymentServiceSrc.includes("prisma.payment.update({"), false);

      console.log("  PASS: 3. FIN-02 Conditional PENDING -> FAILED guards protect PAID and REFUNDED states");
    }

    // -----------------------------------------------------------------------
    // TEST 4: FIN-03 Atomic AI persistence rollback on failed settlement
    // -----------------------------------------------------------------------
    {
      const uid = "fin03_user";
      await setUserSubscriptionTier(uid, "PRO");
      forceReservationReleasedBeforeSettle = true;

      globalThis.fetch = (async () =>
        new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify([
                        {
                          question: "What is 2+2?",
                          type: "MCQ",
                          options: ["3", "4", "5", "6"],
                          answer: "4",
                          explanation: "Basic arithmetic.",
                        },
                      ]),
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )) as typeof fetch;

      const token = createMockJwt({
        iss: "https://securetoken.google.com/smartstudy-ai",
        aud: "smartstudy-ai",
        sub: uid,
        email: "fin03@outstand.app",
        email_verified: true,
      });

      const res = await quizGenerateRoute.POST(
        new Request("https://outstand.app/api/quizzes/generate", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ title: "Atomic Quiz", count: 1, difficulty: "EASY", modelId: "fast" }),
        })
      );

      assert.equal(res.status, 500, "Failed settlement must return HTTP 500");
      assert.equal(quizCreateCalls, 1, "tx.quiz.create must have executed inside the transaction before settlement failed");
      assert.equal(quizzes.size, 0, "Quiz persistence MUST roll back when settlement fails");
      forceReservationReleasedBeforeSettle = false;

      // Static contract: all 5 AI generation routes settle inside tx and check failure
      const aiRoutes = [
        "app/api/ai/generate-plan/route.ts",
        "app/api/flashcards/generate/route.ts",
        "app/api/quizzes/generate/route.ts",
        "app/api/ai/summarize-note/route.ts",
        "app/api/ai/tutor/route.ts",
      ];
      for (const rel of aiRoutes) {
        const src = fs.readFileSync(path.join(ROOT, rel), "utf8");
        const usesAtomicHelper =
          src.includes("settleCreditReservationOrThrow") ||
          (src.includes("if (!settlement.success)") && src.includes("CreditSettlementError"));
        assert.ok(usesAtomicHelper, `${rel} must fail closed on unsuccessful settlement`);
        assert.ok(src.includes("options: { tx }"), `${rel} must run settlement inside enclosing transaction tx`);
      }

      console.log("  PASS: 4. FIN-03 Failed settlement rolls back AI output atomically across all 5 AI routes");
    }

    console.log("\n=== ALL STEP 3 FINANCIAL INTEGRITY TESTS PASSED ===");
  } finally {
    __setTestTokenVerifier(null);
    (globalThis as any).prisma = prevPrisma;
    globalThis.fetch = prevFetch;
    if (prevKeyId === undefined) delete process.env.RAZORPAY_KEY_ID;
    else process.env.RAZORPAY_KEY_ID = prevKeyId;
    if (prevKeySecret === undefined) delete process.env.RAZORPAY_KEY_SECRET;
    else process.env.RAZORPAY_KEY_SECRET = prevKeySecret;
    if (prevGemini === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevGemini;
    if (prevNodeEnv === undefined) delete (process.env as Record<string, string | undefined>).NODE_ENV;
    else (process.env as Record<string, string | undefined>).NODE_ENV = prevNodeEnv;
    if (prevAllowMem === undefined) delete process.env.ALLOW_IN_MEMORY_RATE_LIMIT;
    else process.env.ALLOW_IN_MEMORY_RATE_LIMIT = prevAllowMem;
  }
}

run().catch((err) => {
  console.error("Step 3 financial integrity test failed:", err);
  process.exit(1);
});
