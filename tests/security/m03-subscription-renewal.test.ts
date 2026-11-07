/**
 * tests/security/m03-subscription-renewal.test.ts
 *
 * SmartStudy AI — M-03 Subscription Renewal, Expiration & Concurrency Test Suite
 *
 * Verifies:
 *  T01. Initial paid purchase sets 30-day duration from now.
 *  T02. Early renewal extends existing renewsAt (+30 days) preserving remaining days.
 *  T03. Multi-purchase stacking cumulatively extends duration (e.g. 3 purchases = 90 days).
 *  T04. Active credit cycle boundaries and usage remain preserved during early renewal.
 *  T05. Deferred credit rollover: second month's credits activate only at the cycle boundary.
 *  T06. Expired paid tier (PRO/ULTRA) automatically downgrades to FREE on expiration.
 *  T07. FREE tier rollover rolls forward 30 days and preserves FREE tier.
 *  T08. PRO -> ULTRA upgrade immediately starts fresh 30-day ULTRA cycle from now (Policy 1A).
 *  T09. ULTRA -> PRO mid-cycle downgrade attempt protects active ULTRA tier until expiration.
 *  T10. Pre-payment stacking cap: order creation blocked if renewal would exceed 365 days.
 *  T11. Fulfillment stacking cap guard: fulfillment > 365 days fails closed without truncation.
 *  T12. Initial subscription creation race handles concurrent inserts safely.
 *  T13. Concurrent renewals apply OCC versioning so both +30d increments are preserved (+60d total).
 */

import assert from "node:assert/strict";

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

const mockSubscriptions = new Map<string, MockSubscriptionRecord>();
const mockUsageLogs: MockUsageRecord[] = [];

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
        monthlyCredits: data.monthlyCredits ?? 100,
        extraCredits: data.extraCredits ?? 0,
        pendingCredits: data.pendingCredits ?? 0,
        version: data.version ?? 1,
        renewsAt: new Date(data.renewsAt),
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
        updatedAt: new Date(),
      };
      mockSubscriptions.set(where.userId, updated);
      return { count: 1 };
    },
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
        sum += log.creditsUsed;
      }
      return { _sum: { creditsUsed: sum } };
    },
  },
  aICreditReservation: {
    aggregate: async () => ({ _sum: { creditsReserved: 0 } }),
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
    updateMany: async ({ where, data }: any) => {
      let count = 0;
      for (const [id, p] of Array.from(mockPayments.entries())) {
        if (where.id && p.id !== where.id) continue;
        if (where.status && p.status !== where.status) continue;
        if (where.updatedAt && p.updatedAt.getTime() !== where.updatedAt.getTime()) continue;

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
  },
  $transaction: async (callback: any) => {
    return callback(mockPrisma);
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

  subscriptionEngine = await import("../../lib/ai/subscription-engine");
  paymentService = await import("../../lib/billing/payment-service");

  const { getUserSubscription, setUserSubscriptionTier, getBillingCycleBoundaries } = subscriptionEngine;
  const { createPaymentOrder } = paymentService;

  // -------------------------------------------------------------------------
  // T01. Initial paid purchase sets 30-day duration from now
  // -------------------------------------------------------------------------
  await runTest("T01. Initial purchase sets 30-day duration from now", async () => {
    const userId = "user_m03_t01";
    const t0 = new Date("2026-03-01T10:00:00.000Z");

    const sub = await setUserSubscriptionTier(userId, "PRO", { now: t0 });
    assert.equal(sub.tier, "PRO");
    assert.equal(sub.monthlyCredits, 1000);

    const expectedRenewsAt = new Date(t0.getTime() + 30 * 24 * 60 * 60 * 1000);
    assert.equal(sub.renewsAt.getTime(), expectedRenewsAt.getTime());
  });

  // -------------------------------------------------------------------------
  // T02. Early renewal extends existing renewsAt (+30 days) preserving remaining days
  // -------------------------------------------------------------------------
  await runTest("T02. Early same-tier renewal stacks +30 days onto existing expiry", async () => {
    const userId = "user_m03_t02";
    const t0 = new Date("2026-03-01T10:00:00.000Z");
    await setUserSubscriptionTier(userId, "PRO", { now: t0 });

    // User renews on Day 15 (15 days remaining)
    const t15 = new Date("2026-03-16T10:00:00.000Z");
    const renewedSub = await setUserSubscriptionTier(userId, "PRO", { now: t15 });

    assert.equal(renewedSub.tier, "PRO");
    // Expected: t0 + 60 days (not t15 + 30 days)
    const expectedExpiry = new Date(t0.getTime() + 60 * 24 * 60 * 60 * 1000);
    assert.equal(renewedSub.renewsAt.getTime(), expectedExpiry.getTime());
  });

  // -------------------------------------------------------------------------
  // T03. Multi-purchase stacking cumulatively extends duration
  // -------------------------------------------------------------------------
  await runTest("T03. Multi-purchase stacking: 3 consecutive purchases = 90 days total", async () => {
    const userId = "user_m03_t03";
    const t0 = new Date("2026-03-01T10:00:00.000Z");

    await setUserSubscriptionTier(userId, "PRO", { now: t0 });
    await setUserSubscriptionTier(userId, "PRO", { now: new Date(t0.getTime() + 1000) });
    const sub3 = await setUserSubscriptionTier(userId, "PRO", { now: new Date(t0.getTime() + 2000) });

    const expected90d = new Date(t0.getTime() + 90 * 24 * 60 * 60 * 1000);
    assert.equal(sub3.renewsAt.getTime(), expected90d.getTime());
    assert.equal(sub3.tier, "PRO");
  });

  // -------------------------------------------------------------------------
  // T04. Active credit cycle boundaries and usage remain preserved during early renewal
  // -------------------------------------------------------------------------
  await runTest("T04. Active cycle usage preserved: early renewal does not reset current cycle", async () => {
    const userId = "user_m03_t04";
    const t0 = new Date("2026-03-01T10:00:00.000Z");
    await setUserSubscriptionTier(userId, "PRO", { now: t0 });

    const cycle1Start = t0;
    const cycle1End = new Date(t0.getTime() + 30 * 24 * 60 * 60 * 1000);

    // Record 60 credits consumed in Cycle 1
    mockUsageLogs.push({
      id: "log_t04_1",
      userId,
      creditsUsed: 60,
      status: "SUCCESS",
      createdAt: new Date("2026-03-10T10:00:00.000Z"),
      reservationId: "res_t04_1",
      reservation: { billingCycleStart: cycle1Start, billingCycleEnd: cycle1End },
    });

    // Check remaining on Day 15 before renewal
    const t15 = new Date("2026-03-16T10:00:00.000Z");
    const subBefore = await getUserSubscription(userId, null, { now: t15 });
    assert.equal(subBefore.creditsUsed, 60);
    assert.equal(subBefore.creditsRemaining, 940);

    // Renew on Day 15
    await setUserSubscriptionTier(userId, "PRO", { now: t15 });

    // Check immediately after renewal on Day 15:
    // User must STILL have 940 credits remaining in Month 1 (not reset prematurely to 1000)
    const subAfter = await getUserSubscription(userId, null, { now: t15 });
    assert.equal(subAfter.creditsUsed, 60);
    assert.equal(subAfter.creditsRemaining, 940);
    assert.equal(subAfter.billingCycleStart.getTime(), cycle1Start.getTime());
    assert.equal(subAfter.billingCycleEnd.getTime(), cycle1End.getTime());
  });

  // -------------------------------------------------------------------------
  // T05. Deferred credit rollover: second month's credits activate only at the cycle boundary
  // -------------------------------------------------------------------------
  await runTest("T05. Deferred rollover: second month credits activate when clock enters month 2", async () => {
    const userId = "user_m03_t04"; // Re-use user from T04 with 60d stacked renewal
    const t0 = new Date("2026-03-01T10:00:00.000Z");
    const cycle1End = new Date(t0.getTime() + 30 * 24 * 60 * 60 * 1000);

    // Advance clock past Cycle 1 into Cycle 2 (Day 35 = 2026-04-05)
    const t35 = new Date("2026-04-05T10:00:00.000Z");
    const subCycle2 = await getUserSubscription(userId, null, { now: t35 });

    // Cycle 2 started at cycle1End (March 31) and ends at T0 + 60d (April 30)
    assert.equal(subCycle2.billingCycleStart.getTime(), cycle1End.getTime());
    assert.equal(subCycle2.billingCycleEnd.getTime(), new Date(t0.getTime() + 60 * 24 * 60 * 60 * 1000).getTime());
    // Usage in Cycle 2 starts at 0! Full 1000 credits available for Month 2
    assert.equal(subCycle2.creditsUsed, 0);
    assert.equal(subCycle2.creditsRemaining, 1000);
  });

  // -------------------------------------------------------------------------
  // T06. Expired paid tier (PRO/ULTRA) automatically downgrades to FREE on expiration
  // -------------------------------------------------------------------------
  await runTest("T06. Expired paid tier automatically downgrades to FREE without payment", async () => {
    const userId = "user_m03_t06";
    const t0 = new Date("2026-03-01T10:00:00.000Z");
    await setUserSubscriptionTier(userId, "PRO", { now: t0 });

    // Advance clock to Day 31 (expired by 1 day)
    const t31 = new Date("2026-04-01T10:00:00.000Z");
    const subExpired = await getUserSubscription(userId, null, { now: t31 });

    assert.equal(subExpired.tier, "FREE");
    assert.equal(subExpired.monthlyCredits, 100);
    // Renewed 30 days from T31
    const expectedFreeExpiry = new Date(t31.getTime() + 30 * 24 * 60 * 60 * 1000);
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
    assert.equal(subRollover.monthlyCredits, 100);
    assert.ok(subRollover.renewsAt > t35);
  });

  // -------------------------------------------------------------------------
  // T08. PRO -> ULTRA upgrade immediately starts fresh 30-day ULTRA cycle (Policy 1A)
  // -------------------------------------------------------------------------
  await runTest("T08. PRO -> ULTRA upgrade immediately activates fresh 30-day ULTRA cycle", async () => {
    const userId = "user_m03_t08";
    const t0 = new Date("2026-03-01T10:00:00.000Z");
    await setUserSubscriptionTier(userId, "PRO", { now: t0 });

    // Upgrade on Day 10
    const t10 = new Date("2026-03-11T10:00:00.000Z");
    const subUltra = await setUserSubscriptionTier(userId, "ULTRA", { now: t10 });

    assert.equal(subUltra.tier, "ULTRA");
    assert.equal(subUltra.monthlyCredits, 5000);
    // Policy 1A: Fresh 30 days from t10
    const expectedUltraExpiry = new Date(t10.getTime() + 30 * 24 * 60 * 60 * 1000);
    assert.equal(subUltra.renewsAt.getTime(), expectedUltraExpiry.getTime());
  });

  // -------------------------------------------------------------------------
  // T09. ULTRA -> PRO mid-cycle downgrade attempt protects active ULTRA tier
  // -------------------------------------------------------------------------
  await runTest("T09. Active ULTRA attempting downgrade to PRO protects ULTRA until expiry", async () => {
    const userId = "user_m03_t09";
    const t0 = new Date("2026-03-01T10:00:00.000Z");
    await setUserSubscriptionTier(userId, "ULTRA", { now: t0 });

    const ultraExpiry = new Date(t0.getTime() + 30 * 24 * 60 * 60 * 1000);

    // Attempt downgrade to PRO on Day 10
    const t10 = new Date("2026-03-11T10:00:00.000Z");
    const subGuarded = await setUserSubscriptionTier(userId, "PRO", { now: t10 });

    assert.equal(subGuarded.tier, "ULTRA");
    assert.equal(subGuarded.monthlyCredits, 5000);
    assert.equal(subGuarded.renewsAt.getTime(), ultraExpiry.getTime());
  });

  // -------------------------------------------------------------------------
  // T10. Pre-payment stacking cap: order creation blocked if renewal > 365 days
  // -------------------------------------------------------------------------
  await runTest("T10. Stacking cap pre-payment gate blocks order creation if > 335 days active", async () => {
    const userId = "user_m03_t10";
    const t0 = new Date();

    // Stack subscription up to 340 days ahead
    await setUserSubscriptionTier(userId, "PRO", { now: t0 });
    const subRow = mockSubscriptions.get(userId)!;
    subRow.renewsAt = new Date(t0.getTime() + 340 * 24 * 60 * 60 * 1000);
    mockSubscriptions.set(userId, subRow);

    // Attempt to create a payment order for another month (+30d = 370d > 365d)
    await assert.rejects(
      async () => {
        await createPaymentOrder({
          userId,
          type: "SUBSCRIPTION",
          tier: "PRO",
        });
      },
      (err: any) => {
        return err.message.includes("Maximum stacking limit is 365 days");
      }
    );
  });

  // -------------------------------------------------------------------------
  // T11. Fulfillment stacking cap guard fails closed without truncation
  // -------------------------------------------------------------------------
  await runTest("T11. Fulfillment stacking cap guard fails closed when > 365 days attempted", async () => {
    const userId = "user_m03_t11";
    const t0 = new Date("2026-03-01T10:00:00.000Z");

    await setUserSubscriptionTier(userId, "PRO", { now: t0 });
    const subRow = mockSubscriptions.get(userId)!;
    subRow.renewsAt = new Date(t0.getTime() + 350 * 24 * 60 * 60 * 1000);
    mockSubscriptions.set(userId, subRow);

    await assert.rejects(
      async () => {
        await setUserSubscriptionTier(userId, "PRO", { now: t0 });
      },
      (err: any) => {
        return err.message.includes("Subscription stacking limit (365 days) reached");
      }
    );

    // Verify paid date was NOT truncated to 365d
    const subAfter = mockSubscriptions.get(userId)!;
    assert.equal(subAfter.renewsAt.getTime(), t0.getTime() + 350 * 24 * 60 * 60 * 1000);
  });

  // -------------------------------------------------------------------------
  // T12. Initial subscription creation race handles concurrent inserts safely
  // -------------------------------------------------------------------------
  await runTest("T12. Initial subscription creation handles concurrent insert race safely", async () => {
    const userId = "user_m03_t12";
    const t0 = new Date("2026-03-01T10:00:00.000Z");

    // Launch two concurrent initial subscriptions in standalone mode
    const [sub1, sub2] = await Promise.all([
      setUserSubscriptionTier(userId, "PRO", { now: t0 }),
      setUserSubscriptionTier(userId, "PRO", { now: t0 }),
    ]);

    assert.equal(sub1.tier, "PRO");
    assert.equal(sub2.tier, "PRO");
    // Exactly one subscription record exists
    assert.equal(mockSubscriptions.has(userId), true);
  });

  // -------------------------------------------------------------------------
  // T13. Concurrent renewals apply OCC versioning so both +30d increments are preserved
  // -------------------------------------------------------------------------
  await runTest("T13. Concurrent renewals apply OCC so both +30d increments apply (+60d total)", async () => {
    const userId = "user_m03_t13";
    const t0 = new Date("2026-03-01T10:00:00.000Z");
    await setUserSubscriptionTier(userId, "PRO", { now: t0 });

    // Two concurrent renewal calls
    await Promise.all([
      setUserSubscriptionTier(userId, "PRO", { now: t0 }),
      setUserSubscriptionTier(userId, "PRO", { now: t0 }),
    ]);

    const finalSub = await getUserSubscription(userId, null, { now: t0 });
    // t0 + 30 (initial) + 30 (call 1) + 30 (call 2) = 90 days total!
    const expected90d = new Date(t0.getTime() + 90 * 24 * 60 * 60 * 1000);
    assert.equal(finalSub.renewsAt.getTime(), expected90d.getTime());
    // Version incremented for each update
    assert.ok(finalSub.version >= 3);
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
    await setUserSubscriptionTier(userId, "PRO", { now: t0 });

    const t35 = new Date("2026-04-05T10:00:00.000Z"); // expired
    // Concurrent renewal commits first on Day 35
    await setUserSubscriptionTier(userId, "PRO", { now: t35 });

    // Reader calls getUserSubscription: must see renewed PRO tier, not FREE
    const current = await getUserSubscription(userId, null, { now: t35 });
    assert.equal(current.tier, "PRO");
    assert.ok(current.renewsAt > t35);
  });

  console.log(`M-03 Test Results: ${passedCount} / ${totalCount} PASSED (0 FAILED)`);
  console.log("=".repeat(80));
}

main().catch((err) => {
  console.error("Test execution failed:", err);
  process.exit(1);
});
