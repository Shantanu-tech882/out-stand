/**
 * tests/security/m03-subscription-renewal.test.ts
 *
 * SmartStudy AI — M-03 Subscription Renewal, Expiration & Concurrency Test Suite
 *
 * Verifies Strict Single-Active Subscription Policy:
 *  T01. Initial paid purchase sets 30-day duration from now and records activePaymentId.
 *  T02. Same-tier renewal is strictly rejected while subscription is active.
 *  T03. Multi-purchase stacking is strictly rejected: duration stays at 30 days.
 *  T04. Active credit cycle boundaries and usage remain preserved; renewal attempts rejected.
 *  T05. Post-expiration reactivation: user on expired plan can subscribe to any tier.
 *  T06. Expired paid tier (PRO/ULTRA) automatically downgrades to FREE on expiration.
 *  T07. FREE tier rollover rolls forward 30 days and preserves FREE tier.
 *  T08. PRO -> ULTRA upgrade is strictly rejected while PRO is active.
 *  T09. ULTRA -> PRO downgrade is strictly rejected while ULTRA is active.
 *  T10. Pre-payment checkout gate blocks subscription order creation while active.
 *  T11. Fulfillment guard fails closed when active subscription exists.
 *  T12. Initial subscription creation race handles concurrent inserts safely.
 *  T13. Concurrent payment fulfillments enforce single active period (no stacking).
 *  T14. Crash recovery after hold acquisition resumes Phase 2 safely.
 *  T15. Multi-factor pre-flight check prevents duplicate refund calls.
 *  T16. Gateway success followed by DB failure reconciles without duplicate refund.
 *  T17. Worker lease contention prevents concurrent refund execution.
 *  T18. Ambiguous gateway timeout transitions to retryable state.
 *  T19. Metadata CAS concurrency rejects stale updates on updatedAt mismatch.
 *  T20. Expiration downgrade racing concurrent renewal yields fresh renewed record.
 *  T21. Credit packs remain purchasable during active subscriptions.
 *  T22. Historical refund does not cancel newer active subscription.
 *  T23. Refund of active payment revokes the current subscription.
 */

import assert from "node:assert/strict";
import crypto from "crypto";

// ---------------------------------------------------------------------------
// In-Memory Mock Database
// ---------------------------------------------------------------------------

interface MockSubscriptionRecord {
  id: string;
  userId: string;
  tier: string;
  monthlyCredits: number;
  extraCredits: number;
  pendingCredits: number;
  version: number;
  renewsAt: Date;
  activePaymentId?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

interface MockUsageRecord {
  id: string;
  userId: string;
  creditsUsed: number;
  status: string;
  createdAt: Date;
  reservationId?: string | null;
  reservation?: {
    billingCycleStart: Date;
    billingCycleEnd: Date;
  };
}


interface MockPaymentRecord {
  id: string;
  userId: string;
  provider: string;
  providerPaymentId?: string | null;
  providerOrderId?: string | null;
  amount: number;
  currency: string;
  type: string;
  tier?: string | null;
  creditsPurchased?: number | null;
  status: string;
  metadata?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const mockPayments = new Map<string, MockPaymentRecord>();

interface MockSettledReservation {
  id: string;
  userId: string;
  creditsReserved: number;
  status: string;
  billingCycleStart: Date;
  billingCycleEnd: Date;
}

const mockSubscriptions = new Map<string, MockSubscriptionRecord>();
const mockUsageLogs: MockUsageRecord[] = [];
const mockSettledReservations: MockSettledReservation[] = [];

const mockPrisma: any = {
  userSubscription: {
    findUnique: async ({ where }: any) => {
      const sub = mockSubscriptions.get(where.userId);
      return sub ? { ...sub } : null;
    },
    create: async ({ data }: any) => {
      if (mockSubscriptions.has(data.userId)) {
        const err: any = new Error("Unique constraint failed on the fields: (`userId`)");
        err.code = "P2002";
        throw err;
      }
      const rec: MockSubscriptionRecord = {
        id: `sub_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        userId: data.userId,
        tier: data.tier || "FREE",
        monthlyCredits: data.monthlyCredits ?? 10,
        extraCredits: data.extraCredits ?? 0,
        pendingCredits: data.pendingCredits ?? 0,
        version: data.version ?? 1,
        renewsAt: new Date(data.renewsAt),
        activePaymentId: data.activePaymentId ?? null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      mockSubscriptions.set(data.userId, rec);
      return { ...rec };
    },
    update: async ({ where, data }: any) => {
      const sub = mockSubscriptions.get(where.userId);
      if (!sub) throw new Error("Record to update not found.");
      const updated: MockSubscriptionRecord = {
        ...sub,
        ...data,
        version: data.version?.increment ? sub.version + data.version.increment : (data.version ?? sub.version + 1),
        renewsAt: data.renewsAt ? new Date(data.renewsAt) : sub.renewsAt,
        activePaymentId: data.activePaymentId !== undefined ? data.activePaymentId : sub.activePaymentId,
        updatedAt: new Date(),
      };
      mockSubscriptions.set(where.userId, updated);
      return { ...updated };
    },
    updateMany: async ({ where, data }: any) => {
      const sub = mockSubscriptions.get(where.userId);
      if (!sub) return { count: 0 };
      if (where.version !== undefined && sub.version !== where.version) return { count: 0 };
      if (where.renewsAt?.lte && sub.renewsAt.getTime() > where.renewsAt.lte.getTime()) return { count: 0 };
      if (where.tier?.not && sub.tier === where.tier.not) return { count: 0 };
      if (where.tier && typeof where.tier === "string" && sub.tier !== where.tier) return { count: 0 };

      const updated: MockSubscriptionRecord = {
        ...sub,
        ...data,
        version: data.version?.increment ? sub.version + data.version.increment : (data.version ?? sub.version + 1),
        renewsAt: data.renewsAt ? new Date(data.renewsAt) : sub.renewsAt,
        activePaymentId: data.activePaymentId !== undefined ? data.activePaymentId : sub.activePaymentId,
        updatedAt: new Date(),
      };
      mockSubscriptions.set(where.userId, updated);
      return { count: 1 };
    },
    deleteMany: async () => ({ count: 0 }),
  },
  aIUsageLog: {
    aggregate: async ({ where }: any) => {
      let sum = 0;
      for (const log of mockUsageLogs) {
        if (log.userId !== where.userId) continue;
        if (where.status && log.status !== where.status) continue;
        if (where.reservationId === null && log.reservationId !== null) continue;
        if (where.reservationId && where.reservationId.not === null && !log.reservationId) continue;
        if (where.reservation?.billingCycleStart) {
          if (
            !log.reservation ||
            log.reservation.billingCycleStart.getTime() !== where.reservation.billingCycleStart.getTime()
          ) {
            continue;
          }
        }
        if (where.createdAt?.gte && log.createdAt < where.createdAt.gte) continue;
        if (where.createdAt?.lt && log.createdAt >= where.createdAt.lt) continue;
        sum += log.creditsUsed;
      }
      return { _sum: { creditsUsed: sum } };
    },
  },
  aICreditReservation: {
    aggregate: async ({ where }: any) => {
      let sum = 0;
      for (const r of mockSettledReservations) {
        if (where?.userId && r.userId !== where.userId) continue;
        if (where?.status && r.status !== where.status) continue;
        if (where?.billingCycleStart && r.billingCycleStart.getTime() !== new Date(where.billingCycleStart).getTime()) continue;
        if (where?.billingCycleEnd && r.billingCycleEnd.getTime() !== new Date(where.billingCycleEnd).getTime()) continue;
        sum += r.creditsReserved;
      }
      return { _sum: { creditsReserved: sum } };
    },
  },
  payment: {
    findUnique: async ({ where }: any) => {
      if (where.id) {
        const p = mockPayments.get(where.id);
        return p ? { ...p } : null;
      }
      if (where.providerOrderId) {
        for (const p of Array.from(mockPayments.values())) {
          if (p.providerOrderId === where.providerOrderId) return { ...p };
        }
      }
      return null;
    },
    findFirst: async ({ where }: any) => {
      for (const p of Array.from(mockPayments.values())) {
        if (where.id && p.id !== where.id) continue;
        if (where.userId && p.userId !== where.userId) continue;
        if (where.providerOrderId && p.providerOrderId !== where.providerOrderId) continue;
        if (where.providerPaymentId && p.providerPaymentId !== where.providerPaymentId) continue;
        return { ...p };
      }
      return null;
    },
    findMany: async ({ where, take }: any) => {
      const results: any[] = [];
      for (const p of Array.from(mockPayments.values())) {
        if (where?.status && p.status !== where.status) continue;
        if (where?.createdAt?.lte && p.createdAt > where.createdAt.lte) continue;
        results.push({ ...p });
        if (take && results.length >= take) break;
      }
      return results;
    },
    create: async ({ data }: any) => {
      const id = data.id || "pmt_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7);
      const rec: MockPaymentRecord = {
        id,
        userId: data.userId,
        provider: data.provider || "RAZORPAY",
        providerPaymentId: data.providerPaymentId || null,
        providerOrderId: data.providerOrderId || null,
        amount: data.amount,
        currency: data.currency || "INR",
        type: data.type,
        tier: data.tier || null,
        creditsPurchased: data.creditsPurchased ?? 0,
        status: data.status || "PENDING",
        metadata: data.metadata || null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      mockPayments.set(id, rec);
      return { ...rec };
    },
    update: async ({ where, data }: any) => {
      let found: any = null;
      for (const [id, p] of Array.from(mockPayments.entries())) {
        if (where.id && p.id === where.id) {
          found = { ...p, ...data, updatedAt: new Date() };
          mockPayments.set(id, found);
          break;
        }
      }
      return found;
    },
    updateMany: async ({ where, data }: any) => {
      let count = 0;
      for (const [id, p] of Array.from(mockPayments.entries())) {
        if (where.id && p.id !== where.id) continue;
        if (where.status && p.status !== where.status) continue;
        if (where.updatedAt && p.updatedAt.getTime() !== where.updatedAt.getTime()) continue;
        if (where.providerPaymentId === null && p.providerPaymentId !== null) continue;

        const updated = {
          ...p,
          ...data,
          updatedAt: data.updatedAt ? new Date(data.updatedAt) : new Date(),
        };
        mockPayments.set(id, updated);
        count++;
      }
      return { count };
    },
    deleteMany: async () => ({ count: 0 }),
  },
  $transaction: async (callback: any) => {
    if (typeof callback === "function") {
      // Transaction snapshot for ACID rollback emulation on abort
      const paymentsSnapshot = new Map(
        Array.from(mockPayments.entries()).map(([k, v]) => [k, { ...v }])
      );
      const subsSnapshot = new Map(
        Array.from(mockSubscriptions.entries()).map(([k, v]) => [k, { ...v }])
      );
      try {
        return await callback(mockPrisma);
      } catch (txErr) {
        // Rollback all in-memory mutations on transaction failure
        mockPayments.clear();
        paymentsSnapshot.forEach((v, k) => mockPayments.set(k, v));
        mockSubscriptions.clear();
        subsSnapshot.forEach((v, k) => mockSubscriptions.set(k, v));
        throw txErr;
      }
    }
    return Promise.all(callback);
  },
};

// Set global prisma before importing subscription-engine
(globalThis as any).prisma = mockPrisma;

let subscriptionEngine: typeof import("../../lib/ai/subscription-engine");
let paymentService: typeof import("../../lib/billing/payment-service");

// ---------------------------------------------------------------------------
// Test Runner
// ---------------------------------------------------------------------------

let passedCount = 0;
let totalCount = 0;

async function runTest(name: string, fn: () => Promise<void>) {
  totalCount++;
  process.stdout.write(`TEST [${name}] ... `);
  try {
    await fn();
    passedCount++;
    console.log("PASSED");
  } catch (err: any) {
    console.log("FAILED");
    console.error(`\n--- FAILURE in [${name}] ---`);
    console.error(err);
    throw err;
  }
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

async function main() {
  console.log("=".repeat(80));
  console.log("SmartStudy AI — M-03 Subscription Renewal & Lifecycle Security Suite");
  console.log("=".repeat(80));
  console.log();

  process.env.RAZORPAY_KEY_ID = 'rzp_test_mock_valid_key';
  process.env.RAZORPAY_KEY_SECRET = 'test_razorpay_secret_key_123456789';
  process.env.RAZORPAY_WEBHOOK_SECRET = 'test_webhook_secret_m03_suite';

  subscriptionEngine = await import("../../lib/ai/subscription-engine");
  paymentService = await import("../../lib/billing/payment-service");
  const webhookModule = await import("../../app/api/billing/webhook/route");
  const webhookHandler = webhookModule.POST;

  const {
    getUserSubscription,
    setUserSubscriptionTier,
    downgradeSubscriptionToFree,
    getBillingCycleBoundaries,
    addOneMonth,
    SUBSCRIPTION_ERROR_CODES,
    SubscriptionDatabaseError,
  } = subscriptionEngine;
  const { createPaymentOrder, verifyAndProcessPayment } = paymentService;

  function createWebhookRequest(body: any): Request {
    const rawBody = JSON.stringify(body);
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET!;
    const signature = crypto
      .createHmac("sha256", secret)
      .update(rawBody)
      .digest("hex");

    return new Request("https://smartstudy.ai/api/billing/webhook", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-razorpay-signature": signature,
      },
      body: rawBody,
    });
  }

  // Global default mock fetch for Razorpay order creation
  const defaultFetch = global.fetch;
  global.fetch = (async (url: any, init: any) => {
    const urlStr = String(url);
    if (urlStr.includes("/v1/orders")) {
      const parsedBody = init?.body ? JSON.parse(init.body) : {};
      return {
        ok: true,
        json: async () => ({
          id: "order_mock_" + Date.now(),
          amount: parsedBody.amount || 99900,
          currency: parsedBody.currency || "INR",
          status: "created",
        }),
      } as any;
    }
    throw new Error(`Unmocked external fetch blocked in test: ${urlStr}`);
  }) as any;

  // -------------------------------------------------------------------------
  // T01. Initial paid purchase sets 30-day duration from now and records activePaymentId
  // -------------------------------------------------------------------------
  await runTest("T01. Initial purchase sets 30-day duration from now", async () => {
    const userId = "user_m03_t01";
    const t0 = new Date("2026-03-01T10:00:00.000Z");

    const sub = await setUserSubscriptionTier(userId, "PRO", { now: t0, paymentId: "pmt_t01" });
    assert.equal(sub.tier, "PRO");
    assert.equal(sub.monthlyCredits, 500);
    assert.equal(sub.activePaymentId, "pmt_t01");

    const expectedRenewsAt = addOneMonth(t0);
    assert.equal(sub.renewsAt.getTime(), expectedRenewsAt.getTime());
  });

  // -------------------------------------------------------------------------
  // T02. Same-tier renewal is strictly rejected while subscription is active
  // -------------------------------------------------------------------------
  await runTest("T02. Same-tier renewal is strictly rejected while subscription is active", async () => {
    const userId = "user_m03_t02";
    const t0 = new Date("2026-03-01T10:00:00.000Z");
    const sub0 = await setUserSubscriptionTier(userId, "PRO", { now: t0, paymentId: "pmt_t02_init" });
    assert.equal(sub0.tier, "PRO");

    // User attempts to renew on Day 15 while active
    const t15 = new Date("2026-03-16T10:00:00.000Z");
    await assert.rejects(
      async () => {
        await setUserSubscriptionTier(userId, "PRO", { now: t15, paymentId: "pmt_t02_renew" });
      },
      (err: any) => {
        return (
          err.name === "SubscriptionDatabaseError" &&
          err.code === SUBSCRIPTION_ERROR_CODES.ACTIVE_SUBSCRIPTION_EXISTS &&
          err.message.includes("already has an active PRO subscription") &&
          err.message.includes("Subscriptions cannot be renewed, stacked, upgraded, or downgraded while active")
        );
      }
    );

    // Verify subscription was NOT extended or modified
    const current = await getUserSubscription(userId, null, { now: t15 });
    const expectedExpiry = addOneMonth(t0);
    assert.equal(current.renewsAt.getTime(), expectedExpiry.getTime());
    assert.equal(current.activePaymentId, "pmt_t02_init");
  });

  // -------------------------------------------------------------------------
  // T03. Multi-purchase stacking is strictly rejected: duration stays at 30 days
  // -------------------------------------------------------------------------
  await runTest("T03. Multi-purchase stacking is strictly rejected: cannot extend beyond 30 days", async () => {
    const userId = "user_m03_t03";
    const t0 = new Date("2026-03-01T10:00:00.000Z");

    const sub1 = await setUserSubscriptionTier(userId, "PRO", { now: t0, paymentId: "pmt_t03_1" });
    const expected30d = addOneMonth(t0);
    assert.equal(sub1.renewsAt.getTime(), expected30d.getTime());

    // 2nd purchase attempt while active must reject
    await assert.rejects(
      async () => {
        await setUserSubscriptionTier(userId, "PRO", { now: new Date(t0.getTime() + 1000), paymentId: "pmt_t03_2" });
      },
      (err: any) => err.name === "SubscriptionDatabaseError"
    );

    // 3rd purchase attempt while active must reject
    await assert.rejects(
      async () => {
        await setUserSubscriptionTier(userId, "PRO", { now: new Date(t0.getTime() + 2000), paymentId: "pmt_t03_3" });
      },
      (err: any) => err.name === "SubscriptionDatabaseError"
    );

    const finalSub = await getUserSubscription(userId, null, { now: t0 });
    assert.equal(finalSub.renewsAt.getTime(), expected30d.getTime(), "Expiry must remain exactly 30 days");
    assert.equal(finalSub.activePaymentId, "pmt_t03_1");
  });

  // -------------------------------------------------------------------------
  // T04. Active credit cycle boundaries and usage remain preserved; renewal attempts rejected
  // -------------------------------------------------------------------------
  await runTest("T04. Active cycle usage preserved: renewal attempt rejected while active", async () => {
    const userId = "user_m03_t04";
    const t0 = new Date("2026-03-01T10:00:00.000Z");
    await setUserSubscriptionTier(userId, "PRO", { now: t0, paymentId: "pmt_t04_init" });

    const cycle1Start = t0;
    const cycle1End = addOneMonth(t0);

    // Record 60 credits consumed in Cycle 1 (settled reservation)
    mockSettledReservations.push({
      id: "res_t04_1",
      userId,
      creditsReserved: 60,
      status: "SETTLED",
      billingCycleStart: cycle1Start,
      billingCycleEnd: cycle1End,
    });

    // Check remaining on Day 15 before renewal attempt
    const t15 = new Date("2026-03-16T10:00:00.000Z");
    const subBefore = await getUserSubscription(userId, null, { now: t15 });
    assert.equal(subBefore.creditsUsed, 60);
    assert.equal(subBefore.creditsRemaining, 440);

    // Renewal attempt on Day 15 MUST REJECT
    await assert.rejects(
      async () => {
        await setUserSubscriptionTier(userId, "PRO", { now: t15, paymentId: "pmt_t04_renew" });
      },
      (err: any) => err.name === "SubscriptionDatabaseError"
    );

    // Check after rejected renewal attempt on Day 15:
    // User must STILL have 440 credits remaining in Month 1, untouched cycle boundaries
    const subAfter = await getUserSubscription(userId, null, { now: t15 });
    assert.equal(subAfter.creditsUsed, 60);
    assert.equal(subAfter.creditsRemaining, 440);
    assert.equal(subAfter.billingCycleStart.getTime(), cycle1Start.getTime());
    assert.equal(subAfter.billingCycleEnd.getTime(), cycle1End.getTime());
    assert.equal(subAfter.activePaymentId, "pmt_t04_init");
  });

  // -------------------------------------------------------------------------
  // T05. Post-expiration reactivation: user on expired plan can subscribe to any tier
  // -------------------------------------------------------------------------
  await runTest("T05. Post-expiration reactivation: user on expired plan can subscribe to any tier", async () => {
    const userId = "user_m03_t05";
    const t0 = new Date("2026-03-01T10:00:00.000Z");
    await setUserSubscriptionTier(userId, "PRO", { now: t0, paymentId: "pmt_t05_pro" });

    // Advance clock to Day 35 (expired by 5 days)
    const t35 = new Date("2026-04-05T10:00:00.000Z");
    const expiredSub = await getUserSubscription(userId, null, { now: t35 });
    assert.equal(expiredSub.tier, "FREE");
    assert.equal(expiredSub.activePaymentId, null);

    // After expiration, user can activate ULTRA!
    const subUltra = await setUserSubscriptionTier(userId, "ULTRA", { now: t35, paymentId: "pmt_t05_ultra" });
    assert.equal(subUltra.tier, "ULTRA");
    assert.equal(subUltra.monthlyCredits, 1000);
    assert.equal(subUltra.activePaymentId, "pmt_t05_ultra");
    const expectedExpiry = addOneMonth(t35);
    assert.equal(subUltra.renewsAt.getTime(), expectedExpiry.getTime());
  });

  // -------------------------------------------------------------------------
  // T06. Expired paid tier (PRO/ULTRA) automatically downgrades to FREE on expiration
  // -------------------------------------------------------------------------
  await runTest("T06. Expired paid tier automatically downgrades to FREE without payment", async () => {
    const userId = "user_m03_t06";
    const t0 = new Date("2026-03-01T10:00:00.000Z");
    await setUserSubscriptionTier(userId, "PRO", { now: t0, paymentId: "pmt_t06" });

    // Advance clock to Day 35 (expired by 5 days)
    const t35 = new Date("2026-04-05T10:00:00.000Z");
    const subExpired = await getUserSubscription(userId, null, { now: t35 });

    assert.equal(subExpired.tier, "FREE");
    assert.equal(subExpired.monthlyCredits, 10);
    assert.equal(subExpired.activePaymentId, null);
    // Renewed 1 month from T35
    const expectedFreeExpiry = addOneMonth(t35);
    assert.equal(subExpired.renewsAt.getTime(), expectedFreeExpiry.getTime());
  });

  // -------------------------------------------------------------------------
  // T07. FREE tier rollover rolls forward 30 days and preserves FREE tier
  // -------------------------------------------------------------------------
  await runTest("T07. FREE tier rollover rolls forward 30 days and remains FREE", async () => {
    const userId = "user_m03_t07";
    const t0 = new Date("2026-03-01T10:00:00.000Z");
    await setUserSubscriptionTier(userId, "FREE", { now: t0 });

    // Advance clock past 30 days
    const t35 = new Date("2026-04-05T10:00:00.000Z");
    const subRollover = await getUserSubscription(userId, null, { now: t35 });

    assert.equal(subRollover.tier, "FREE");
    assert.equal(subRollover.monthlyCredits, 10);
    assert.ok(subRollover.renewsAt > t35);
  });

  // -------------------------------------------------------------------------
  // T08. PRO -> ULTRA upgrade is strictly rejected while PRO is active
  // -------------------------------------------------------------------------
  await runTest("T08. PRO -> ULTRA upgrade is strictly rejected while PRO is active", async () => {
    const userId = "user_m03_t08";
    const t0 = new Date("2026-03-01T10:00:00.000Z");
    await setUserSubscriptionTier(userId, "PRO", { now: t0, paymentId: "pmt_t08_pro" });

    // Upgrade attempt on Day 10 while active
    const t10 = new Date("2026-03-11T10:00:00.000Z");
    await assert.rejects(
      async () => {
        await setUserSubscriptionTier(userId, "ULTRA", { now: t10, paymentId: "pmt_t08_ultra" });
      },
      (err: any) => {
        return (
          err.name === "SubscriptionDatabaseError" &&
          err.code === SUBSCRIPTION_ERROR_CODES.ACTIVE_SUBSCRIPTION_EXISTS &&
          err.message.includes("already has an active PRO subscription") &&
          err.message.includes("Subscriptions cannot be renewed, stacked, upgraded, or downgraded while active")
        );
      }
    );

    // Verify subscription remains PRO, expiry unchanged
    const current = await getUserSubscription(userId, null, { now: t10 });
    assert.equal(current.tier, "PRO");
    assert.equal(current.monthlyCredits, 500);
    const expectedExpiry = addOneMonth(t0);
    assert.equal(current.renewsAt.getTime(), expectedExpiry.getTime());
    assert.equal(current.activePaymentId, "pmt_t08_pro");
  });

  // -------------------------------------------------------------------------
  // T09. ULTRA -> PRO downgrade is strictly rejected while ULTRA is active
  // -------------------------------------------------------------------------
  await runTest("T09. ULTRA -> PRO downgrade is strictly rejected while ULTRA is active", async () => {
    const userId = "user_m03_t09";
    const t0 = new Date("2026-03-01T10:00:00.000Z");
    await setUserSubscriptionTier(userId, "ULTRA", { now: t0, paymentId: "pmt_t09_ultra" });

    const ultraExpiry = addOneMonth(t0);

    // Attempt downgrade to PRO on Day 10 while active
    const t10 = new Date("2026-03-11T10:00:00.000Z");
    await assert.rejects(
      async () => {
        await setUserSubscriptionTier(userId, "PRO", { now: t10, paymentId: "pmt_t09_pro" });
      },
      (err: any) => {
        return (
          err.name === "SubscriptionDatabaseError" &&
          err.code === SUBSCRIPTION_ERROR_CODES.ACTIVE_SUBSCRIPTION_EXISTS &&
          err.message.includes("already has an active ULTRA subscription") &&
          err.message.includes("Subscriptions cannot be renewed, stacked, upgraded, or downgraded while active")
        );
      }
    );

    // Verify subscription remains ULTRA with original expiry
    const current = await getUserSubscription(userId, null, { now: t10 });
    assert.equal(current.tier, "ULTRA");
    assert.equal(current.monthlyCredits, 1000);
    assert.equal(current.renewsAt.getTime(), ultraExpiry.getTime());
    assert.equal(current.activePaymentId, "pmt_t09_ultra");
  });

  // -------------------------------------------------------------------------
  // T10. Pre-payment checkout gate blocks subscription order creation while active
  // -------------------------------------------------------------------------
  await runTest("T10. Pre-payment checkout gate blocks subscription order creation while active", async () => {
    const userId = "user_m03_t10";
    const t0 = new Date();

    await setUserSubscriptionTier(userId, "PRO", { now: t0, paymentId: "pmt_t10_init" });

    // Attempt to create a payment order for PRO while active
    await assert.rejects(
      async () => {
        await createPaymentOrder({
          userId,
          type: "SUBSCRIPTION",
          tier: "PRO",
        });
      },
      (err: any) => {
        return err.message.includes("Subscriptions cannot be renewed, stacked, upgraded, or downgraded until your current plan expires.");
      }
    );

    // Attempt to create a payment order for ULTRA while active
    await assert.rejects(
      async () => {
        await createPaymentOrder({
          userId,
          type: "SUBSCRIPTION",
          tier: "ULTRA",
        });
      },
      (err: any) => {
        return err.message.includes("Subscriptions cannot be renewed, stacked, upgraded, or downgraded until your current plan expires.");
      }
    );
  });

  // -------------------------------------------------------------------------
  // T11. Fulfillment guard fails closed when active subscription exists
  // -------------------------------------------------------------------------
  await runTest("T11. Fulfillment guard fails closed when active subscription exists", async () => {
    const userId = "user_m03_t11";
    const t0 = new Date("2026-03-01T10:00:00.000Z");

    await setUserSubscriptionTier(userId, "PRO", { now: t0, paymentId: "pmt_t11_active" });
    const expectedExpiry = addOneMonth(t0);

    // Fulfillment attempt while active fails closed
    await assert.rejects(
      async () => {
        await setUserSubscriptionTier(userId, "PRO", { now: t0, paymentId: "pmt_t11_second" });
      },
      (err: any) => err.name === "SubscriptionDatabaseError"
    );

    // Verify existing subscription was NOT modified
    const subAfter = mockSubscriptions.get(userId)!;
    assert.equal(subAfter.renewsAt.getTime(), expectedExpiry.getTime());
    assert.equal(subAfter.activePaymentId, "pmt_t11_active");
  });

  // -------------------------------------------------------------------------
  // T12. Initial subscription creation race handles concurrent inserts safely
  // -------------------------------------------------------------------------
  await runTest("T12. Initial subscription creation handles concurrent insert race safely", async () => {
    const userId = "user_m03_t12";
    const t0 = new Date("2026-03-01T10:00:00.000Z");

    // Launch two concurrent initial subscriptions in standalone mode
    const results = await Promise.allSettled([
      setUserSubscriptionTier(userId, "PRO", { now: t0, paymentId: "pmt_t12_a" }),
      setUserSubscriptionTier(userId, "PRO", { now: t0, paymentId: "pmt_t12_b" }),
    ]);

    const fulfilled = results.filter((r) => r.status === "fulfilled");
    assert.ok(fulfilled.length >= 1, "At least one call must succeed");

    // Exactly one subscription record exists
    assert.equal(mockSubscriptions.has(userId), true);
    const sub = mockSubscriptions.get(userId)!;
    assert.equal(sub.tier, "PRO");
    const expectedExpiry = addOneMonth(t0);
    assert.equal(sub.renewsAt.getTime(), expectedExpiry.getTime());
  });

  // -------------------------------------------------------------------------
  // T13. Concurrent renewals apply OCC and are strictly rejected (no stacking)
  // -------------------------------------------------------------------------
  await runTest("T13. Concurrent renewals apply OCC and are strictly rejected (no stacking)", async () => {
    const userId = "user_m03_t13";
    const t0 = new Date("2026-03-01T10:00:00.000Z");
    await setUserSubscriptionTier(userId, "PRO", { now: t0, paymentId: "pmt_t13_init" });

    // Two concurrent renewal calls while subscription is active
    const results = await Promise.allSettled([
      setUserSubscriptionTier(userId, "PRO", { now: t0, paymentId: "pmt_t13_call1" }),
      setUserSubscriptionTier(userId, "PRO", { now: t0, paymentId: "pmt_t13_call2" }),
    ]);

    // Both must be rejected because subscription is active
    for (const res of results) {
      assert.equal(res.status, "rejected");
      assert.ok(
        (res as PromiseRejectedResult).reason?.message?.includes("already has an active PRO subscription")
      );
    }

    const finalSub = await getUserSubscription(userId, null, { now: t0 });
    // Expiry remains exactly t0 + 1 month (NEVER 2 or 3 months)
    const expected30d = addOneMonth(t0);
    assert.equal(finalSub.renewsAt.getTime(), expected30d.getTime());
    assert.equal(finalSub.activePaymentId, "pmt_t13_init");
  });

  console.log();
  console.log("=".repeat(80));
  
  // -------------------------------------------------------------------------
  // T14. Crash recovery after hold acquisition resumes Phase 2 and completes refund safely
  // -------------------------------------------------------------------------
  await runTest("T14. Crash recovery after hold acquisition resumes Phase 2 safely", async () => {
    const paymentId = "pmt_t14_crash";
    const payId = "pay_t14_rzp";
    mockPayments.set(paymentId, {
      id: paymentId,
      userId: "user_m03_t14",
      provider: "RAZORPAY",
      providerPaymentId: payId,
      providerOrderId: "order_t14",
      amount: 499,
      currency: "INR",
      type: "SUBSCRIPTION",
      tier: "PRO",
      status: "PENDING",
      metadata: JSON.stringify({
        holdReason: "STACKING_CAP_EXCEEDED",
        refundStatus: "HOLD_ACQUIRED",
        heldAt: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
        refundReceipt: "rfnd_stack_" + paymentId,
      }),
      createdAt: new Date(Date.now() - 30 * 60 * 1000),
      updatedAt: new Date(Date.now() - 30 * 60 * 1000),
    });

    // Mock fetch for Razorpay preflight & refund
    const originalFetch = global.fetch;
    let refundPostCalled = false;
    global.fetch = (async (url: any, init: any) => {
      const urlStr = String(url);
      if (urlStr.includes("/refunds")) {
        return { ok: true, json: async () => ({ items: [] }) } as any;
      }
      if (urlStr.includes("/refund") && init?.method === "POST") {
        refundPostCalled = true;
        return { ok: true, json: async () => ({ id: "rfnd_t14_success", status: "processed" }) } as any;
      }
      return { ok: false, status: 404, json: async () => ({}) } as any;
    }) as any;

    try {
      const results = await paymentService.reconcileHeldPayments(mockPrisma, { maxAgeMs: 15 * 60 * 1000 });
      assert.equal(results.length, 1);
      assert.equal(results[0].outcome, "SUCCESS");
      assert.equal(refundPostCalled, true);

      const pAfter = mockPayments.get(paymentId)!;
      assert.equal(pAfter.status, "REFUNDED");
      const metaAfter = JSON.parse(pAfter.metadata!);
      assert.equal(metaAfter.refundStatus, "PROCESSED");
      assert.equal(metaAfter.refundId, "rfnd_t14_success");
    } finally {
      global.fetch = originalFetch;
    }
  });

  // -------------------------------------------------------------------------
  // T15. Multi-factor pre-flight check prevents duplicate refund when gateway already processed it
  // -------------------------------------------------------------------------
  await runTest("T15. Multi-factor pre-flight check prevents duplicate refund calls", async () => {
    const paymentId = "pmt_t15_preflight";
    const payId = "pay_t15_rzp";
    const expectedReceipt = "rfnd_stack_" + paymentId;

    const originalFetch = global.fetch;
    let postCallCount = 0;

    global.fetch = (async (url: any, init: any) => {
      const urlStr = String(url);
      if (urlStr.includes("/refunds")) {
        // Return existing refund matching receipt and amount
        return {
          ok: true,
          json: async () => ({
            items: [
              {
                id: "rfnd_t15_existing",
                payment_id: payId,
                amount: 49900,
                receipt: expectedReceipt,
                status: "processed",
              },
            ],
          }),
        } as any;
      }
      if (urlStr.includes("/refund") && init?.method === "POST") {
        postCallCount++;
        return { ok: true, json: async () => ({ id: "rfnd_duplicate", status: "processed" }) } as any;
      }
      return { ok: false, status: 404, json: async () => ({}) } as any;
    }) as any;

    try {
      const res = await paymentService.refundRazorpayPayment({
        paymentId: payId,
        amountInPaise: 49900,
        receipt: expectedReceipt,
      });

      assert.equal(res.success, true);
      assert.equal(res.isAlreadyRefunded, true);
      assert.equal(res.refundId, "rfnd_t15_existing");
      assert.equal(postCallCount, 0, "Expected ZERO POST calls when pre-flight discovers matching refund");
    } finally {
      global.fetch = originalFetch;
    }
  });

  // -------------------------------------------------------------------------
  // T16. Gateway success followed by DB failure crash window reconciles cleanly
  // -------------------------------------------------------------------------
  await runTest("T16. Gateway success followed by DB failure reconciles without duplicate refund", async () => {
    const paymentId = "pmt_t16_crash";
    const payId = "pay_t16_rzp";
    const expectedReceipt = "rfnd_stack_" + paymentId;

    // Simulate record where refund succeeded on gateway, but local DB remained PENDING
    mockPayments.set(paymentId, {
      id: paymentId,
      userId: "user_m03_t16",
      provider: "RAZORPAY",
      providerPaymentId: payId,
      amount: 499,
      currency: "INR",
      type: "SUBSCRIPTION",
      tier: "PRO",
      status: "PENDING",
      metadata: JSON.stringify({
        holdReason: "STACKING_CAP_EXCEEDED",
        refundStatus: "HOLD_ACQUIRED",
        refundReceipt: expectedReceipt,
      }),
      createdAt: new Date(Date.now() - 30 * 60 * 1000),
      updatedAt: new Date(Date.now() - 30 * 60 * 1000),
    });

    const originalFetch = global.fetch;
    let postCallCount = 0;

    global.fetch = (async (url: any, init: any) => {
      const urlStr = String(url);
      if (urlStr.includes("/refunds")) {
        return {
          ok: true,
          json: async () => ({
            items: [
              {
                id: "rfnd_t16_gateway_found",
                payment_id: payId,
                amount: 49900,
                receipt: expectedReceipt,
                status: "processed",
              },
            ],
          }),
        } as any;
      }
      if (urlStr.includes("/refund") && init?.method === "POST") {
        postCallCount++;
        return { ok: true, json: async () => ({}) } as any;
      }
      return { ok: false, status: 404 } as any;
    }) as any;

    try {
      const results = await paymentService.reconcileHeldPayments(mockPrisma, { maxAgeMs: 15 * 60 * 1000 });
      assert.equal(results.length, 1);
      assert.equal(results[0].outcome, "SUCCESS");
      assert.equal(postCallCount, 0, "No duplicate POST should be made when gateway already has refund");

      const pAfter = mockPayments.get(paymentId)!;
      assert.equal(pAfter.status, "REFUNDED");
      const metaAfter = JSON.parse(pAfter.metadata!);
      assert.equal(metaAfter.refundId, "rfnd_t16_gateway_found");
    } finally {
      global.fetch = originalFetch;
    }
  });

  // -------------------------------------------------------------------------
  // T17. Worker lease contention prevents concurrent workers from double-executing refunds
  // -------------------------------------------------------------------------
  await runTest("T17. Worker lease contention prevents concurrent refund execution", async () => {
    const paymentId = "pmt_t17_lease";
    const payId = "pay_t17_rzp";
    // Active lease held by worker_A until now + 5 minutes
    mockPayments.set(paymentId, {
      id: paymentId,
      userId: "user_m03_t17",
      provider: "RAZORPAY",
      providerPaymentId: payId,
      amount: 499,
      currency: "INR",
      type: "SUBSCRIPTION",
      status: "PENDING",
      metadata: JSON.stringify({
        holdReason: "STACKING_CAP_EXCEEDED",
        refundStatus: "HOLD_ACQUIRED",
        claimLeaseExpiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
        claimedByWorkerId: "worker_A",
      }),
      createdAt: new Date(Date.now() - 30 * 60 * 1000),
      updatedAt: new Date(),
    });

    // Worker B attempts to reconcile
    const results = await paymentService.reconcileHeldPayments(mockPrisma, {
      maxAgeMs: 15 * 60 * 1000,
      workerId: "worker_B",
    });

    // Should skip payment because worker_A holds active lease
    assert.equal(results.length, 0);
  });

  // -------------------------------------------------------------------------
  // T18. Ambiguous gateway timeout transitions to retryable state
  // -------------------------------------------------------------------------
  await runTest("T18. Ambiguous gateway timeout transitions to retryable state", async () => {
    const payId = "pay_t18_timeout";
    const originalFetch = global.fetch;

    global.fetch = (async (url: any) => {
      const urlStr = String(url);
      if (urlStr.includes("/refunds")) {
        return { ok: true, json: async () => ({ items: [] }) } as any;
      }
      const err: any = new Error("Gateway connection aborted");
      err.name = "AbortError";
      throw err;
    }) as any;

    try {
      const res = await paymentService.refundRazorpayPayment({
        paymentId: payId,
        amountInPaise: 49900,
      });

      assert.equal(res.success, false);
      assert.equal(res.isRetryable, true);
      assert.ok(res.error?.includes("timed out"));
    } finally {
      global.fetch = originalFetch;
    }
  });

  // -------------------------------------------------------------------------
  // T19. Metadata CAS concurrency rejects stale updates on updatedAt mismatch
  // -------------------------------------------------------------------------
  await runTest("T19. Metadata CAS concurrency rejects stale updates on updatedAt mismatch", async () => {
    const paymentId = "pmt_t19_cas";
    const tOld = new Date("2026-03-01T10:00:00.000Z");
    mockPayments.set(paymentId, {
      id: paymentId,
      userId: "user_m03_t19",
      provider: "RAZORPAY",
      amount: 499,
      currency: "INR",
      type: "SUBSCRIPTION",
      status: "PENDING",
      metadata: "{}",
      createdAt: tOld,
      updatedAt: tOld,
    });

    // Worker 1 succeeds with tOld
    const res1 = await mockPrisma.payment.updateMany({
      where: { id: paymentId, status: "PENDING", updatedAt: tOld },
      data: { metadata: '{"w":1}', updatedAt: new Date("2026-03-01T10:00:01.000Z") },
    });
    assert.equal(res1.count, 1);

    // Worker 2 attempts update using stale tOld snapshot: fails CAS!
    const res2 = await mockPrisma.payment.updateMany({
      where: { id: paymentId, status: "PENDING", updatedAt: tOld },
      data: { metadata: '{"w":2}', updatedAt: new Date("2026-03-01T10:00:02.000Z") },
    });
    assert.equal(res2.count, 0, "Stale updatedAt must match 0 rows");
  });

  // -------------------------------------------------------------------------
  // T20. Expiration downgrade racing concurrent renewal yields fresh renewed record
  // -------------------------------------------------------------------------
  await runTest("T20. Expiration downgrade racing concurrent renewal yields fresh renewed record", async () => {
    const userId = "user_m03_t20";
    const t0 = new Date("2026-03-01T10:00:00.000Z");
    await setUserSubscriptionTier(userId, "PRO", { now: t0, paymentId: "pmt_t20_init" });

    const t35 = new Date("2026-04-05T10:00:00.000Z"); // expired
    // Concurrent renewal commits first on Day 35
    await setUserSubscriptionTier(userId, "PRO", { now: t35, paymentId: "pmt_t20_renew" });

    // Reader calls getUserSubscription: must see renewed PRO tier, not FREE
    const current = await getUserSubscription(userId, null, { now: t35 });
    assert.equal(current.tier, "PRO");
    assert.equal(current.activePaymentId, "pmt_t20_renew");
    assert.ok(current.renewsAt > t35);
  });

  // -------------------------------------------------------------------------
  // T21. Credit packs remain purchasable during active subscriptions
  // -------------------------------------------------------------------------
  await runTest("T21. Credit packs remain purchasable during active subscriptions", async () => {
    const userId = "user_m03_t21";
    const t0 = new Date();
    await setUserSubscriptionTier(userId, "PRO", { now: t0, paymentId: "pmt_t21_sub" });

    // User with active PRO subscription orders a credit pack
    const order = await createPaymentOrder({
      userId,
      type: "CREDIT_PACK",
      creditPackId: "pack-500",
    });

    assert.ok(order.orderId);
    assert.equal(order.currency, "INR");
    assert.equal(order.amount, 800);
    assert.equal(order.credits, 500);
  });

  // -------------------------------------------------------------------------
  // T22. Historical refund does not cancel newer active subscription
  // -------------------------------------------------------------------------
  await runTest("T22. Historical refund does not cancel newer active subscription", async () => {
    const userId = "user_m03_t22";
    const t0 = new Date("2026-01-01T10:00:00.000Z");
    const tExpired = new Date("2026-02-05T10:00:00.000Z");

    // 1. Historical payment activated first subscription
    const pmtHistoricalId = "pmt_t22_hist";
    const payHistoricalId = "pay_t22_hist";
    const orderHistoricalId = "order_t22_hist";
    mockPayments.set(pmtHistoricalId, {
      id: pmtHistoricalId,
      userId,
      provider: "RAZORPAY",
      providerPaymentId: payHistoricalId,
      providerOrderId: orderHistoricalId,
      amount: 499,
      currency: "INR",
      type: "SUBSCRIPTION",
      tier: "PRO",
      status: "PAID",
      createdAt: t0,
      updatedAt: t0,
    });

    // Sub 1 was active
    await setUserSubscriptionTier(userId, "PRO", { now: t0, paymentId: pmtHistoricalId });

    // 2. Sub 1 expires at tExpired, user purchases new plan with pmtNewer
    const pmtNewerId = "pmt_t22_newer";
    const payNewerId = "pay_t22_newer";
    const orderNewerId = "order_t22_newer";
    mockPayments.set(pmtNewerId, {
      id: pmtNewerId,
      userId,
      provider: "RAZORPAY",
      providerPaymentId: payNewerId,
      providerOrderId: orderNewerId,
      amount: 499,
      currency: "INR",
      type: "SUBSCRIPTION",
      tier: "PRO",
      status: "PAID",
      createdAt: tExpired,
      updatedAt: tExpired,
    });

    // Activate newer subscription
    const subNewer = await setUserSubscriptionTier(userId, "PRO", { now: tExpired, paymentId: pmtNewerId });
    assert.equal(subNewer.activePaymentId, pmtNewerId);

    // 3. Historical refund arrives for pmtHistorical
    const webhookReq = createWebhookRequest({
      event: "refund.processed",
      payload: {
        payment: {
          entity: {
            id: payHistoricalId,
            order_id: orderHistoricalId,
            amount: 49900,
            amount_refunded: 49900,
            refund_status: "full",
            status: "refunded",
          },
        },
        refund: {
          entity: {
            id: "rfnd_t22_hist",
            payment_id: payHistoricalId,
            amount: 49900,
            status: "processed",
          },
        },
      },
    });

    const res = await webhookHandler(webhookReq);
    assert.equal(res.status, 200);

    // Verify historical payment is marked REFUNDED
    const histPmtAfter = mockPayments.get(pmtHistoricalId)!;
    assert.equal(histPmtAfter.status, "REFUNDED");

    // CRITICAL: Current active subscription must REMAIN PRO with pmtNewerId
    const currentSub = await getUserSubscription(userId, null, { now: tExpired });
    assert.equal(currentSub.tier, "PRO");
    assert.equal(currentSub.activePaymentId, pmtNewerId);
    assert.equal(currentSub.renewsAt.getTime(), subNewer.renewsAt.getTime());

    // Invariant: Newer payment status must remain PAID
    const newerPmtAfter = mockPayments.get(pmtNewerId)!;
    assert.equal(newerPmtAfter.status, "PAID", "Newer payment status must remain PAID");
  });

  // -------------------------------------------------------------------------
  // T23. Refund of active payment revokes the current subscription
  // -------------------------------------------------------------------------
  await runTest("T23. Refund of active payment revokes the current subscription", async () => {
    const userId = "user_m03_t23";
    const t0 = new Date("2026-03-01T10:00:00.000Z");

    const pmtActiveId = "pmt_t23_active";
    const payActiveId = "pay_t23_active";
    const orderActiveId = "order_t23_active";
    mockPayments.set(pmtActiveId, {
      id: pmtActiveId,
      userId,
      provider: "RAZORPAY",
      providerPaymentId: payActiveId,
      providerOrderId: orderActiveId,
      amount: 499,
      currency: "INR",
      type: "SUBSCRIPTION",
      tier: "PRO",
      status: "PAID",
      createdAt: t0,
      updatedAt: t0,
    });

    // Activate subscription with pmtActiveId
    const subActive = await setUserSubscriptionTier(userId, "PRO", { now: t0, paymentId: pmtActiveId });
    assert.equal(subActive.activePaymentId, pmtActiveId);

    // Refund webhook arrives for active payment
    const webhookReq = createWebhookRequest({
      event: "refund.processed",
      payload: {
        payment: {
          entity: {
            id: payActiveId,
            order_id: orderActiveId,
            amount: 49900,
            amount_refunded: 49900,
            refund_status: "full",
            status: "refunded",
          },
        },
        refund: {
          entity: {
            id: "rfnd_t23_active",
            payment_id: payActiveId,
            amount: 49900,
            status: "processed",
          },
        },
      },
    });

    const res = await webhookHandler(webhookReq);
    assert.equal(res.status, 200);

    // Payment is REFUNDED
    const pmtAfter = mockPayments.get(pmtActiveId)!;
    assert.equal(pmtAfter.status, "REFUNDED");

    // Subscription is revoked and downgraded to FREE, activePaymentId cleared
    const currentSub = await getUserSubscription(userId, null, { now: t0 });
    assert.equal(currentSub.tier, "FREE");
    assert.equal(currentSub.activePaymentId, null);
  });

  // -------------------------------------------------------------------------
  // T24. Pure typed ACTIVE_SUBSCRIPTION_EXISTS enters hold & automatic refund
  // -------------------------------------------------------------------------
  await runTest("T24. Pure typed ACTIVE_SUBSCRIPTION_EXISTS enters hold & automatic refund", async () => {
    const userId = "user_m03_t24";
    const now = new Date();

    const pmtInitialId = "pmt_t24_initial";
    mockPayments.set(pmtInitialId, {
      id: pmtInitialId,
      userId,
      provider: "RAZORPAY",
      providerPaymentId: "pay_t24_initial",
      providerOrderId: "order_t24_initial",
      amount: 499,
      currency: "INR",
      type: "SUBSCRIPTION",
      tier: "PRO",
      status: "PAID",
      createdAt: now,
      updatedAt: now,
    });

    // 1. User has active PRO subscription valid through now + 30 days
    await setUserSubscriptionTier(userId, "PRO", { now, paymentId: pmtInitialId });

    // 2. Incoming captured payment for an unauthorized second subscription attempt
    const pmtSecondId = "pmt_t24_conflict";
    const paySecondId = "pay_t24_conflict";
    const orderSecondId = "order_t24_conflict";
    mockPayments.set(pmtSecondId, {
      id: pmtSecondId,
      userId,
      provider: "RAZORPAY",
      providerPaymentId: paySecondId,
      providerOrderId: orderSecondId,
      amount: 499,
      currency: "INR",
      type: "SUBSCRIPTION",
      tier: "PRO",
      status: "PENDING",
      createdAt: now,
      updatedAt: now,
    });

    const origFetch = global.fetch;
    global.fetch = (async (url: any, init: any) => {
      const urlStr = String(url);
      if (urlStr.includes("/refunds")) {
        return { ok: true, json: async () => ({ items: [] }) } as any;
      }
      if (urlStr.includes("/refund")) {
        return { ok: true, json: async () => ({ id: "rfnd_mock_24", status: "processed" }) } as any;
      }
      throw new Error(`Unmocked external fetch blocked in test: ${urlStr}`);
    }) as any;

    try {
      const webhookReq = createWebhookRequest({
        event: "payment.captured",
        payload: {
          payment: {
            entity: {
              id: paySecondId,
              order_id: orderSecondId,
              amount: 49900,
              currency: "INR",
              status: "captured",
            },
          },
        },
      });

      const res = await webhookHandler(webhookReq);
      assert.equal(res.status, 200);
      const json = await res.json();
      assert.equal(json.held, true);
      assert.equal(json.holdReason, "ACTIVE_SUBSCRIPTION_EXISTS");

      const heldPayment = mockPayments.get(pmtSecondId)!;
      const meta = JSON.parse(heldPayment.metadata || "{}");
      assert.equal(meta.holdReason, "ACTIVE_SUBSCRIPTION_EXISTS");
      assert.equal(heldPayment.status, "REFUNDED", "Unauthorized payment must be REFUNDED");

      // Invariant: Initial active subscription payment remains PAID (NOT refunded!)
      const initialPmt = mockPayments.get(pmtInitialId)!;
      assert.equal(initialPmt.status, "PAID", "Initial subscription payment must remain strictly PAID");

      // Invariant: Existing active subscription remains PRO and bound to pmtInitialId
      const currentSub = await getUserSubscription(userId, null, { now });
      assert.equal(currentSub.tier, "PRO", "Existing subscription tier must remain PRO");
      assert.equal(currentSub.activePaymentId, pmtInitialId, "activePaymentId must still be pmtInitialId");
    } finally {
      global.fetch = origFetch;
    }
  });

  // -------------------------------------------------------------------------
  // T25. Unrelated error with similar text is NOT classified as subscription conflict
  // -------------------------------------------------------------------------
  await runTest("T25. Unrelated error with similar text is NOT classified as subscription conflict", async () => {
    const userId = "user_m03_t25";
    const now = new Date();

    const pmtId = "pmt_t25_other";
    const payId = "pay_t25_other";
    const orderId = "order_t25_other";
    mockPayments.set(pmtId, {
      id: pmtId,
      userId,
      provider: "RAZORPAY",
      providerPaymentId: payId,
      providerOrderId: orderId,
      amount: 499,
      currency: "INR",
      type: "SUBSCRIPTION",
      tier: "PRO",
      status: "PENDING",
      createdAt: now,
      updatedAt: now,
    });

    // Simulate an unexpected error with spoofed message wording but a non-conflict error code
    const originalFindUnique = mockPrisma.userSubscription.findUnique;
    mockPrisma.userSubscription.findUnique = async () => {
      const err: any = new Error("User already has an active PRO subscription error message spoof");
      err.code = "CUSTOM_NON_CONFLICT_CODE";
      throw err;
    };

    try {
      const webhookReq = createWebhookRequest({
        event: "payment.captured",
        payload: {
          payment: {
            entity: {
              id: payId,
              order_id: orderId,
              amount: 49900,
              currency: "INR",
              status: "captured",
            },
          },
        },
      });

      const res = await webhookHandler(webhookReq);
      // Must NOT return held: true! Must fail (500) because error code is not ACTIVE_SUBSCRIPTION_EXISTS
      assert.equal(res.status, 500);

      const pmt = mockPayments.get(pmtId)!;
      const meta = JSON.parse(pmt.metadata || "{}");
      assert.notEqual(meta.holdReason, "ACTIVE_SUBSCRIPTION_EXISTS");
    } finally {
      mockPrisma.userSubscription.findUnique = originalFindUnique;
    }
  });

  // -------------------------------------------------------------------------
  // T26. Unrelated database error does not enter automatic hold/refund path
  // -------------------------------------------------------------------------
  await runTest("T26. Unrelated database error does not enter automatic hold/refund path", async () => {
    const userId = "user_m03_t26";
    const now = new Date();

    const pmtId = "pmt_t26_db_err";
    const payId = "pay_t26_db_err";
    const orderId = "order_t26_db_err";
    mockPayments.set(pmtId, {
      id: pmtId,
      userId,
      provider: "RAZORPAY",
      providerPaymentId: payId,
      providerOrderId: orderId,
      amount: 499,
      currency: "INR",
      type: "SUBSCRIPTION",
      tier: "PRO",
      status: "PENDING",
      createdAt: now,
      updatedAt: now,
    });

    const originalFindUnique = mockPrisma.userSubscription.findUnique;
    mockPrisma.userSubscription.findUnique = async () => {
      throw new SubscriptionDatabaseError(
        "PostgreSQL connection timeout",
        undefined,
        SUBSCRIPTION_ERROR_CODES.DATABASE_UNAVAILABLE
      );
    };

    try {
      const webhookReq = createWebhookRequest({
        event: "payment.captured",
        payload: {
          payment: {
            entity: {
              id: payId,
              order_id: orderId,
              amount: 49900,
              currency: "INR",
              status: "captured",
            },
          },
        },
      });

      const res = await webhookHandler(webhookReq);
      // Fails with 500 for retry, does NOT place into active subscription refund hold
      assert.equal(res.status, 500);

      const pmt = mockPayments.get(pmtId)!;
      const meta = JSON.parse(pmt.metadata || "{}");
      assert.notEqual(meta.holdReason, "ACTIVE_SUBSCRIPTION_EXISTS");
    } finally {
      mockPrisma.userSubscription.findUnique = originalFindUnique;
    }
  });

  // -------------------------------------------------------------------------
  // T27. Refund downgrade semantics: preserves renewsAt, clears activePaymentId, clamps credit quota
  // -------------------------------------------------------------------------
  await runTest("T27. Refund downgrade semantics: preserves renewsAt, clears activePaymentId, clamps credit quota", async () => {
    const userId = "user_m03_t27";
    const now = new Date();

    // 1. Activate PRO subscription (500 credits) valid for 1 month from now
    await setUserSubscriptionTier(userId, "PRO", { now, paymentId: "pmt_t27" });
    const expectedRenewsAt = addOneMonth(now);

    // 2. Simulate 150 credits committed usage in cycle
    mockUsageLogs.push({
      id: "log_t27",
      userId,
      creditsUsed: 150,
      status: "SUCCESS",
      createdAt: new Date(now.getTime() + 5 * 1000), // Within current cycle
      reservationId: null,
    });

    // 3. Process refund downgrade
    await downgradeSubscriptionToFree(userId);

    // 4. Verify post-downgrade status
    const postSub = await getUserSubscription(userId, null, { now });
    assert.equal(postSub.tier, "FREE");
    assert.equal(postSub.activePaymentId, null, "activePaymentId must be cleared");
    assert.equal(postSub.renewsAt.getTime(), expectedRenewsAt.getTime(), "renewsAt MUST be preserved");
    assert.equal(postSub.monthlyCredits, 10);
    // Total allowed = 10, creditsUsed = 150 -> creditsRemaining must be clamped to 0
    assert.equal(postSub.creditsUsed, 150);
    assert.equal(postSub.creditsRemaining, 0);
  });

  // -------------------------------------------------------------------------
  // T28. Expiration downgrade semantics: resets renewsAt = 1 month from now, clears activePaymentId
  // -------------------------------------------------------------------------
  await runTest("T28. Expiration downgrade semantics: resets renewsAt = now + 30 days, clears activePaymentId", async () => {
    const userId = "user_m03_t28";
    const t0 = new Date("2026-01-01T10:00:00.000Z");
    const tExpired = new Date("2026-02-05T10:00:00.000Z"); // > t0 + 1 month

    // Activate PRO subscription expiring on Feb 1
    await setUserSubscriptionTier(userId, "PRO", { now: t0, paymentId: "pmt_t28" });

    // User visits app after expiration
    const postExpirySub = await getUserSubscription(userId, null, { now: tExpired });
    assert.equal(postExpirySub.tier, "FREE");
    assert.equal(postExpirySub.activePaymentId, null, "activePaymentId must be cleared on expiration");
    const expectedNewExpiry = addOneMonth(tExpired);
    assert.equal(postExpirySub.renewsAt.getTime(), expectedNewExpiry.getTime(), "renewsAt must reset to 1 month from now");
    assert.equal(postExpirySub.monthlyCredits, 10);
  });

  // -------------------------------------------------------------------------
  // T29. FREE user quota rollover advances renewsAt in 1-month blocks and resets credits
  // -------------------------------------------------------------------------
  await runTest("T29. FREE user quota rollover advances renewsAt in 30-day blocks and resets credits", async () => {
    const userId = "user_m03_t29";
    const t0 = new Date("2026-01-01T10:00:00.000Z");
    const tRollover = new Date("2026-02-05T10:00:00.000Z");

    // Initialize FREE user with renewsAt = Feb 1
    await setUserSubscriptionTier(userId, "FREE", { now: t0 });

    const postRolloverSub = await getUserSubscription(userId, null, { now: tRollover });
    assert.equal(postRolloverSub.tier, "FREE");
    assert.ok(postRolloverSub.renewsAt.getTime() > tRollover.getTime(), "nextRenewsAt must be in future");
    assert.equal(postRolloverSub.monthlyCredits, 10);
  });

  // -------------------------------------------------------------------------
  // T30. verifyAndProcessPayment typed conflict detection and error propagation
  // -------------------------------------------------------------------------
  await runTest("T30. verifyAndProcessPayment typed conflict detection and error propagation", async () => {
    const userId = "user_m03_t30";
    const now = new Date();

    // 1. User has active PRO subscription
    const pmtInitialId = "pmt_t30_init";
    mockPayments.set(pmtInitialId, {
      id: pmtInitialId,
      userId,
      provider: "RAZORPAY",
      providerPaymentId: "pay_t30_init",
      providerOrderId: "order_t30_init",
      amount: 499,
      currency: "INR",
      type: "SUBSCRIPTION",
      tier: "PRO",
      status: "PAID",
      createdAt: now,
      updatedAt: now,
    });
    await setUserSubscriptionTier(userId, "PRO", { now, paymentId: pmtInitialId });

    // 2. Second payment created in PENDING for unauthorized subscription attempt
    const pmtSecondId = "pmt_t30_second";
    const orderSecondId = "order_t30_second";
    const paySecondId = "pay_t30_second";
    mockPayments.set(pmtSecondId, {
      id: pmtSecondId,
      userId,
      provider: "RAZORPAY",
      providerPaymentId: null,
      providerOrderId: orderSecondId,
      amount: 499,
      currency: "INR",
      type: "SUBSCRIPTION",
      tier: "PRO",
      status: "PENDING",
      createdAt: now,
      updatedAt: now,
    });

    const origFetch = global.fetch;
    global.fetch = (async (url: any, init: any) => {
      const urlStr = String(url);
      if (urlStr.includes("/v1/payments/" + paySecondId)) {
        return {
          ok: true,
          json: async () => ({
            id: paySecondId,
            order_id: orderSecondId,
            amount: 49900,
            currency: "INR",
            status: "captured",
          }),
        } as any;
      }
      throw new Error(`Unmocked external fetch blocked in test: ${urlStr}`);
    }) as any;

    const secret = process.env.RAZORPAY_KEY_SECRET!;
    const validSignature = crypto
      .createHmac("sha256", secret)
      .update(`${orderSecondId}|${paySecondId}`)
      .digest("hex");

    try {
      // 3. Attempt client-side verification for conflicting payment
      await assert.rejects(
        async () => {
          await verifyAndProcessPayment({
            userId,
            orderId: orderSecondId,
            paymentId: paySecondId,
            signature: validSignature,
          });
        },
        (err: any) => {
          return err.message.includes("Active subscription already exists. Your payment has been safely placed on hold");
        }
      );

      // 4. Verify held payment metadata in database
      const heldPayment = mockPayments.get(pmtSecondId)!;
      assert.equal(heldPayment.status, "PENDING"); // Stays pending under hold
      const meta = JSON.parse(heldPayment.metadata || "{}");
      assert.equal(meta.holdReason, "ACTIVE_SUBSCRIPTION_EXISTS");
      assert.equal(meta.refundStatus, "HOLD_ACQUIRED");

      // 5. Invariant: Initial active subscription and payment remain untouched
      const initialPmt = mockPayments.get(pmtInitialId)!;
      assert.equal(initialPmt.status, "PAID", "Initial payment must remain strictly PAID");
      const currentSub = await getUserSubscription(userId, null, { now });
      assert.equal(currentSub.tier, "PRO", "Existing subscription tier must remain PRO");
      assert.equal(currentSub.activePaymentId, pmtInitialId, "activePaymentId must still be pmtInitialId");
    } finally {
      global.fetch = origFetch;
    }
  });

  console.log(`M-03 Test Results: ${passedCount} / ${totalCount} PASSED (0 FAILED)`);
  console.log("=".repeat(80));
}

main().catch((err) => {
  console.error("Test execution failed:", err);
  process.exit(1);
});
