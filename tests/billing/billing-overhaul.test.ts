/**
 * tests/billing/billing-overhaul.test.ts
 *
 * Comprehensive integration and unit test suite verifying:
 * 1. Single source of truth for subscription plans (FREE=10, PRO=500/₹399, ULTRA=1000/₹899)
 *    and quick credit top-up packs (50/₹100, 100/₹200, 200/₹350, 500/₹800).
 * 2. Exact monthly anniversary calendar math (addOneMonth / subtractOneMonth) with month-end clamping.
 * 3. Monthly anniversary resets (no daily reset / no daily refill).
 * 4. Preservation of extraCredits across monthly rollovers.
 * 5. Automatic migration and clamping of legacy FREE users (100 -> 10 credits).
 * 6. Server-authoritative Razorpay order creation in paise.
 */

import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import nextConfig from "../../next.config.mjs";
import {
  SUBSCRIPTION_ENTITLEMENTS,
  CREDIT_PACKS,
  SubscriptionTier,
} from "@smartstudy/shared";

// ─────────────────────────────────────────────────────────────────────────────
// In-Memory Mock Database for ACID Serializable Emulation
// ─────────────────────────────────────────────────────────────────────────────

interface MockSub {
  id: string;
  userId: string;
  tier: SubscriptionTier;
  monthlyCredits: number;
  extraCredits: number;
  pendingCredits: number;
  renewsAt: Date;
  version: number;
  activePaymentId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

interface MockUsage {
  id: string;
  userId: string;
  creditsUsed: number;
  status: string;
  createdAt: Date;
  reservationId: string | null;
  reservation?: {
    billingCycleStart: Date;
    billingCycleEnd: Date;
  };
}

interface MockPayment {
  id: string;
  userId: string;
  provider: string;
  providerPaymentId: string | null;
  providerOrderId: string | null;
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

interface MockSettledReservation {
  id: string;
  userId: string;
  creditsReserved: number;
  status: string;
  billingCycleStart: Date;
  billingCycleEnd: Date;
}

const mockSubs = new Map<string, MockSub>();
const mockUsages: MockUsage[] = [];
const mockSettledReservations: MockSettledReservation[] = [];
const mockPayments = new Map<string, MockPayment>();

const mockDb: any = {
  userSubscription: {
    findUnique: async ({ where }: any) => {
      const s = mockSubs.get(where.userId);
      return s ? { ...s } : null;
    },
    create: async ({ data }: any) => {
      const s: MockSub = {
        id: `sub_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        userId: data.userId,
        tier: data.tier || "FREE",
        monthlyCredits: data.monthlyCredits ?? 10,
        extraCredits: data.extraCredits ?? 0,
        pendingCredits: data.pendingCredits ?? 0,
        renewsAt: new Date(data.renewsAt),
        version: data.version ?? 1,
        activePaymentId: data.activePaymentId ?? null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      mockSubs.set(data.userId, s);
      return { ...s };
    },
    update: async ({ where, data }: any) => {
      const s = mockSubs.get(where.userId);
      if (!s) throw new Error("Record not found");
      const updated: MockSub = {
        ...s,
        ...data,
        version: data.version?.increment ? s.version + data.version.increment : (data.version ?? s.version + 1),
        renewsAt: data.renewsAt ? new Date(data.renewsAt) : s.renewsAt,
        monthlyCredits: data.monthlyCredits !== undefined ? data.monthlyCredits : s.monthlyCredits,
        extraCredits: data.extraCredits?.increment !== undefined
          ? s.extraCredits + data.extraCredits.increment
          : (data.extraCredits ?? s.extraCredits),
        updatedAt: new Date(),
      };
      mockSubs.set(where.userId, updated);
      return { ...updated };
    },
    updateMany: async ({ where, data }: any) => {
      let count = 0;
      for (const [uid, s] of Array.from(mockSubs.entries())) {
        if (where.userId && uid !== where.userId) continue;
        if (where.version !== undefined && s.version !== where.version) continue;
        if (where.renewsAt?.lte && s.renewsAt > where.renewsAt.lte) continue;
        if (where.tier?.not && s.tier === where.tier.not) continue;

        const updated: MockSub = {
          ...s,
          ...data,
          version: data.version?.increment ? s.version + data.version.increment : (data.version ?? s.version + 1),
          renewsAt: data.renewsAt ? new Date(data.renewsAt) : s.renewsAt,
          monthlyCredits: data.monthlyCredits !== undefined ? data.monthlyCredits : s.monthlyCredits,
          updatedAt: new Date(),
        };
        mockSubs.set(uid, updated);
        count++;
      }
      return { count };
    },
    upsert: async ({ where, update, create }: any) => {
      const existing = mockSubs.get(where.userId);
      if (existing) {
        return mockDb.userSubscription.update({ where, data: update });
      }
      return mockDb.userSubscription.create({ data: create });
    },
  },
  aIUsageLog: {
    aggregate: async ({ where }: any) => {
      let sum = 0;
      let count = 0;
      for (const u of mockUsages) {
        if (where.userId && u.userId !== where.userId) continue;
        if (where.status && u.status !== where.status) continue;
        if (where.reservationId === null && u.reservationId !== null) continue;
        if (where.reservationId && where.reservationId.not !== undefined && u.reservationId === null) continue;
        if (where.reservation) {
          if (!u.reservation) continue;
          if (u.reservation.billingCycleStart.getTime() !== where.reservation.billingCycleStart.getTime()) continue;
          if (u.reservation.billingCycleEnd.getTime() !== where.reservation.billingCycleEnd.getTime()) continue;
        }
        if (where.createdAt?.gte && u.createdAt < where.createdAt.gte) continue;
        if (where.createdAt?.lt && u.createdAt >= where.createdAt.lt) continue;

        sum += u.creditsUsed;
        count++;
      }
      return { _sum: { creditsUsed: sum }, _count: { id: count } };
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
    findUnique: async () => null,
  },
  payment: {
    create: async ({ data }: any) => {
      const p: MockPayment = {
        id: `pmt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        userId: data.userId,
        provider: data.provider || "RAZORPAY",
        providerPaymentId: data.providerPaymentId || null,
        providerOrderId: data.providerOrderId || null,
        amount: data.amount,
        currency: data.currency,
        type: data.type,
        tier: data.tier || null,
        creditsPurchased: data.creditsPurchased || null,
        status: data.status,
        metadata: data.metadata || null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      mockPayments.set(p.id, p);
      return { ...p };
    },
    findUnique: async ({ where }: any) => {
      for (const p of Array.from(mockPayments.values())) {
        if (where.id && p.id === where.id) return { ...p };
        if (where.providerOrderId && p.providerOrderId === where.providerOrderId) return { ...p };
      }
      return null;
    },
    findFirst: async ({ where }: any) => {
      for (const p of Array.from(mockPayments.values())) {
        if (where?.providerOrderId && p.providerOrderId !== where.providerOrderId) continue;
        if (where?.userId && p.userId !== where.userId) continue;
        if (where?.providerPaymentId && p.providerPaymentId !== where.providerPaymentId) continue;
        return { ...p };
      }
      return null;
    },
  },
  $transaction: async (cb: any) => cb(mockDb),
};

// Test helper
let testsPassed = 0;
async function test(title: string, fn: () => Promise<void>) {
  process.stdout.write(`• ${title} ... `);
  try {
    await fn();
    testsPassed++;
    console.log("PASSED");
  } catch (err: any) {
    console.log("FAILED");
    console.error(err);
    throw err;
  }
}

async function runAll() {
  const prevPrisma = (globalThis as any).prisma;
  (globalThis as any).prisma = mockDb;

  const {
    addOneMonth,
    subtractOneMonth,
    getBillingCycleBoundaries,
    getUserSubscription,
    setUserSubscriptionTier,
    addPurchasedCredits,
  } = await import("@/lib/ai/subscription-engine");
  const {
    createPaymentOrder,
    verifyAndProcessPayment,
    isRazorpayKeyPlaceholder,
    hasValidRazorpayCredentials,
  } = await import("@/lib/billing/payment-service");
  const { POST: webhookPost } = await import("../../app/api/billing/webhook/route");

  try {
  console.log("================================================================================");
  console.log("SMARTSTUDY AI — BILLING & SUBSCRIPTION OVERHAUL TEST SUITE");
  console.log("================================================================================");
  console.log();

  // ───────────────────────────────────────────────────────────────────────────
  // PART 1: Single Source of Truth
  // ───────────────────────────────────────────────────────────────────────────
  await test("1.1 Single Source of Truth: Subscription plans pricing and credits", async () => {
    // FREE Tier
    assert.equal(SUBSCRIPTION_ENTITLEMENTS.FREE.monthlyCredits, 10);
    assert.equal(SUBSCRIPTION_ENTITLEMENTS.FREE.priceInr, 0);
    assert.equal(SUBSCRIPTION_ENTITLEMENTS.FREE.pricePaise, 0);
    assert.ok(SUBSCRIPTION_ENTITLEMENTS.FREE.features.some((f) => f.includes("10 AI Credits")));
    assert.ok(SUBSCRIPTION_ENTITLEMENTS.FREE.features.includes("Access to Fast model"));

    // PRO Tier
    assert.equal(SUBSCRIPTION_ENTITLEMENTS.PRO.monthlyCredits, 500);
    assert.equal(SUBSCRIPTION_ENTITLEMENTS.PRO.priceInr, 399);
    assert.equal(SUBSCRIPTION_ENTITLEMENTS.PRO.pricePaise, 39900);
    assert.ok(SUBSCRIPTION_ENTITLEMENTS.PRO.features.some((f) => f.includes("500 AI Credits")));
    assert.ok(SUBSCRIPTION_ENTITLEMENTS.PRO.features.includes("Access to Advance model"));

    // ULTRA Tier
    assert.equal(SUBSCRIPTION_ENTITLEMENTS.ULTRA.monthlyCredits, 1000);
    assert.equal(SUBSCRIPTION_ENTITLEMENTS.ULTRA.priceInr, 899);
    assert.equal(SUBSCRIPTION_ENTITLEMENTS.ULTRA.pricePaise, 89900);
    assert.ok(SUBSCRIPTION_ENTITLEMENTS.ULTRA.features.some((f) => f.includes("1,000 AI Credits")));
    assert.ok(SUBSCRIPTION_ENTITLEMENTS.ULTRA.features.includes("Access to Thinking model"));
  });

  await test("1.2 Single Source of Truth: 4 Quick Top-Up Credit Packs", async () => {
    assert.equal(CREDIT_PACKS.length, 4);

    const p50 = CREDIT_PACKS.find((p) => p.id === "pack-50")!;
    assert.ok(p50);
    assert.equal(p50.credits, 50);
    assert.equal(p50.priceInr, 100);
    assert.equal(p50.pricePaise, 10000);

    const p100 = CREDIT_PACKS.find((p) => p.id === "pack-100")!;
    assert.ok(p100);
    assert.equal(p100.credits, 100);
    assert.equal(p100.priceInr, 200);
    assert.equal(p100.pricePaise, 20000);

    const p200 = CREDIT_PACKS.find((p) => p.id === "pack-200")!;
    assert.ok(p200);
    assert.equal(p200.credits, 200);
    assert.equal(p200.priceInr, 350);
    assert.equal(p200.pricePaise, 35000);
    assert.equal(p200.popular, true);

    const p500 = CREDIT_PACKS.find((p) => p.id === "pack-500")!;
    assert.ok(p500);
    assert.equal(p500.credits, 500);
    assert.equal(p500.priceInr, 800);
    assert.equal(p500.pricePaise, 80000);
  });

  // ───────────────────────────────────────────────────────────────────────────
  // PART 2: Calendar Month Date Math & Clamping
  // ───────────────────────────────────────────────────────────────────────────
  await test("2.1 Monthly Anniversary Math: addOneMonth standard month intervals", async () => {
    const march1 = new Date("2026-03-01T12:00:00.000Z");
    const april1 = addOneMonth(march1);
    assert.equal(april1.toISOString(), "2026-04-01T12:00:00.000Z");

    const may15 = new Date("2026-05-15T09:30:00.000Z");
    const june15 = addOneMonth(may15);
    assert.equal(june15.toISOString(), "2026-06-15T09:30:00.000Z");
  });

  await test("2.2 Monthly Anniversary Math: addOneMonth month-end clamping (28/29/30/31 days)", async () => {
    // Jan 31 in non-leap year -> Feb 28
    const jan31_2026 = new Date("2026-01-31T12:00:00.000Z");
    const feb28_2026 = addOneMonth(jan31_2026);
    assert.equal(feb28_2026.toISOString(), "2026-02-28T12:00:00.000Z");

    // Jan 31 in leap year -> Feb 29
    const jan31_2024 = new Date("2024-01-31T12:00:00.000Z");
    const feb29_2024 = addOneMonth(jan31_2024);
    assert.equal(feb29_2024.toISOString(), "2024-02-29T12:00:00.000Z");

    // Aug 31 -> Sep 30
    const aug31 = new Date("2026-08-31T12:00:00.000Z");
    const sep30 = addOneMonth(aug31);
    assert.equal(sep30.toISOString(), "2026-09-30T12:00:00.000Z");

    // Dec 31 -> Jan 31 of next year
    const dec31 = new Date("2025-12-31T12:00:00.000Z");
    const jan31_next = addOneMonth(dec31);
    assert.equal(jan31_next.toISOString(), "2026-01-31T12:00:00.000Z");
  });

  await test("2.3 Monthly Anniversary Math: subtractOneMonth standard & boundary", async () => {
    const april1 = new Date("2026-04-01T12:00:00.000Z");
    const march1 = subtractOneMonth(april1);
    assert.equal(march1.toISOString(), "2026-03-01T12:00:00.000Z");

    const march31 = new Date("2026-03-31T12:00:00.000Z");
    const feb28 = subtractOneMonth(march31);
    assert.equal(feb28.toISOString(), "2026-02-28T12:00:00.000Z");
  });

  // ───────────────────────────────────────────────────────────────────────────
  // PART 3: Monthly Anniversary Resets (No Daily Reset) & Extra Credits Rollover
  // ───────────────────────────────────────────────────────────────────────────
  await test("3.1 Free User: Initial 10 credits allowance on signup with 1-month renewsAt", async () => {
    const userId = "free_user_initial";
    const t0 = new Date("2026-03-15T10:00:00.000Z");

    const sub = await getUserSubscription(userId, null, { now: t0, tx: mockDb });
    assert.equal(sub.tier, "FREE");
    assert.equal(sub.monthlyCredits, 10);
    assert.equal(sub.extraCredits, 0);
    assert.equal(sub.creditsUsed, 0);
    assert.equal(sub.creditsRemaining, 10);
    assert.equal(sub.renewsAt.toISOString(), "2026-04-15T10:00:00.000Z");
  });

  await test("3.2 Free User: NO daily reset (usage persists at 1, 5, 20 days)", async () => {
    const userId = "free_user_no_daily";
    const t0 = new Date("2026-03-01T10:00:00.000Z");
    const sub0 = await getUserSubscription(userId, null, { now: t0, tx: mockDb });

    // Commit 4 credits usage on Day 2 (settled reservation)
    mockSettledReservations.push({
      id: "res_day2",
      userId,
      creditsReserved: 4,
      status: "SETTLED",
      billingCycleStart: sub0.billingCycleStart,
      billingCycleEnd: sub0.billingCycleEnd,
    });

    // Check on Day 3: credits remaining must be 6 (NOT reset to 10!)
    const t3 = new Date("2026-03-03T10:00:00.000Z");
    const subDay3 = await getUserSubscription(userId, null, { now: t3, tx: mockDb });
    assert.equal(subDay3.creditsUsed, 4);
    assert.equal(subDay3.creditsRemaining, 6);

    // Check on Day 20: credits remaining must STILL be 6 (NO daily refill)
    const t20 = new Date("2026-03-20T10:00:00.000Z");
    const subDay20 = await getUserSubscription(userId, null, { now: t20, tx: mockDb });
    assert.equal(subDay20.creditsUsed, 4);
    assert.equal(subDay20.creditsRemaining, 6);
  });

  await test("3.3 Free User: Monthly anniversary rollover resets usage and advances 1 month", async () => {
    const userId = "free_user_rollover";
    const t0 = new Date("2026-03-01T10:00:00.000Z");
    const sub0 = await getUserSubscription(userId, null, { now: t0, tx: mockDb });

    // User consumed 8 credits during Month 1 (settled reservation)
    mockSettledReservations.push({
      id: "res_m1",
      userId,
      creditsReserved: 8,
      status: "SETTLED",
      billingCycleStart: sub0.billingCycleStart,
      billingCycleEnd: sub0.billingCycleEnd,
    });

    // Add 50 purchased extra credits in Month 1
    await addPurchasedCredits(userId, 50, { now: t0, tx: mockDb });

    const beforeRoll = await getUserSubscription(userId, null, { now: new Date("2026-03-25T10:00:00.000Z"), tx: mockDb });
    assert.equal(beforeRoll.extraCredits, 50);
    assert.equal(beforeRoll.creditsRemaining, 52); // (10 + 50) - 8 = 52

    // Advance clock past 1 month to April 2 (Month 2)
    const tMonth2 = new Date("2026-04-02T10:00:00.000Z");
    const afterRoll = await getUserSubscription(userId, null, { now: tMonth2, tx: mockDb });

    // In Month 2: monthly credits reset to 10, creditsUsed for new cycle is 0, extraCredits strictly preserved!
    assert.equal(afterRoll.tier, "FREE");
    assert.equal(afterRoll.monthlyCredits, 10);
    assert.equal(afterRoll.extraCredits, 50, "Extra credits MUST NOT be wiped on monthly reset");
    assert.equal(afterRoll.creditsUsed, 0, "Usage must reset to 0 in new monthly cycle");
    assert.equal(afterRoll.creditsRemaining, 60, "Remaining must be 10 free + 50 extra = 60");
    assert.equal(afterRoll.renewsAt.toISOString(), "2026-05-01T10:00:00.000Z", "renewsAt advanced by 1 month to May 1");
  });

  // ───────────────────────────────────────────────────────────────────────────
  // PART 4: Auto-Clamp & Migration of Legacy FREE Users (100 -> 10 credits)
  // ───────────────────────────────────────────────────────────────────────────
  await test("4.1 Legacy Migration: Existing FREE user with 100 credits auto-clamps to 10 in DB", async () => {
    const userId = "legacy_free_user";
    const now = new Date("2026-03-10T12:00:00.000Z");
    const renewsAt = addOneMonth(now);

    // Seed legacy record directly in DB with monthlyCredits = 100 and extraCredits = 25
    mockSubs.set(userId, {
      id: "legacy_sub_1",
      userId,
      tier: "FREE",
      monthlyCredits: 100,
      extraCredits: 25,
      pendingCredits: 0,
      renewsAt,
      version: 1,
      activePaymentId: null,
      createdAt: now,
      updatedAt: now,
    });

    // Call getUserSubscription
    const sub = await getUserSubscription(userId, null, { now, tx: mockDb });

    // Assert in-memory returned entitlement
    assert.equal(sub.monthlyCredits, 10, "monthlyCredits must be clamped to 10");
    assert.equal(sub.extraCredits, 25, "extraCredits must remain untouched (25)");
    assert.equal(sub.creditsRemaining, 35, "creditsRemaining must be 10 + 25 = 35");

    // Assert underlying DB record was migrated and version incremented
    const dbSub = mockSubs.get(userId)!;
    assert.equal(dbSub.monthlyCredits, 10, "Database record must be migrated to 10");
    assert.equal(dbSub.extraCredits, 25, "Database extraCredits must be preserved");
    assert.equal(dbSub.version, 2, "Database version must be incremented on migration");
  });

  await test("4.2 Legacy Migration: Overdraft clamping when user consumed >10 credits under legacy limit", async () => {
    const userId = "legacy_overdraft_user";
    const now = new Date("2026-03-10T12:00:00.000Z");
    const renewsAt = addOneMonth(now);

    mockSubs.set(userId, {
      id: "legacy_sub_2",
      userId,
      tier: "FREE",
      monthlyCredits: 100,
      extraCredits: 0,
      pendingCredits: 0,
      renewsAt,
      version: 1,
      activePaymentId: null,
      createdAt: now,
      updatedAt: now,
    });

    const boundaries = getBillingCycleBoundaries(renewsAt, now);

    // Simulate 35 credits used in this cycle (settled reservation)
    mockSettledReservations.push({
      id: "res_overdraft",
      userId,
      creditsReserved: 35,
      status: "SETTLED",
      billingCycleStart: boundaries.cycleStart,
      billingCycleEnd: boundaries.cycleEnd,
    });

    const sub = await getUserSubscription(userId, null, { now, tx: mockDb });
    assert.equal(sub.monthlyCredits, 10);
    assert.equal(sub.creditsUsed, 35);
    // Math.max(0, 10 - 35) = 0 (cleanly clamped to 0, no negative balance crash)
    assert.equal(sub.creditsRemaining, 0);
  });

  // ───────────────────────────────────────────────────────────────────────────
  // PART 5: Paid User Purchases & Razorpay Order Creation in Paise
  // ───────────────────────────────────────────────────────────────────────────
  await test("5.1 Paid User Purchase: PRO tier grants 500 credits anchored 1 month from purchase", async () => {
    const userId = "pro_buyer";
    const purchaseDate = new Date("2026-03-20T14:00:00.000Z");

    const sub = await setUserSubscriptionTier(userId, "PRO", { now: purchaseDate, tx: mockDb, paymentId: "pmt_pro_test" });
    assert.equal(sub.tier, "PRO");
    assert.equal(sub.monthlyCredits, 500);
    assert.equal(sub.creditsRemaining, 500);
    assert.equal(sub.renewsAt.toISOString(), "2026-04-20T14:00:00.000Z");
  });

  await test("5.2 Paid User Purchase: ULTRA tier grants 1,000 credits anchored 1 month from purchase", async () => {
    const userId = "ultra_buyer";
    const purchaseDate = new Date("2026-03-20T14:00:00.000Z");

    const sub = await setUserSubscriptionTier(userId, "ULTRA", { now: purchaseDate, tx: mockDb, paymentId: "pmt_ultra_test" });
    assert.equal(sub.tier, "ULTRA");
    assert.equal(sub.monthlyCredits, 1000);
    assert.equal(sub.creditsRemaining, 1000);
    assert.equal(sub.renewsAt.toISOString(), "2026-04-20T14:00:00.000Z");
  });

  await test("5.3 Razorpay Order Creation: Exact paise calculation for plans and top-up packs", async () => {
    const prevKeyId = process.env.RAZORPAY_KEY_ID;
    const prevKeySecret = process.env.RAZORPAY_KEY_SECRET;
    const prevFetch = global.fetch;

    process.env.RAZORPAY_KEY_ID = "rzp_test_valid_key";
    process.env.RAZORPAY_KEY_SECRET = "rzp_test_valid_secret";

    let capturedRzpOrders: any[] = [];
    global.fetch = (async (url: any, init: any) => {
      const urlStr = String(url);
      if (urlStr.includes("/v1/orders")) {
        const body = JSON.parse(init.body);
        capturedRzpOrders.push(body);
        return {
          ok: true,
          json: async () => ({ id: `order_${Date.now()}_${Math.random().toString(36).slice(2, 6)}` }),
        } as Response;
      }
      return { ok: false } as Response;
    }) as any;

    try {
      // 1. PRO Subscription Order
      const proOrder = await createPaymentOrder({
        userId: "order_user_pro",
        type: "SUBSCRIPTION",
        tier: "PRO",
      });
      assert.equal(proOrder.amount, 399);
      assert.equal(proOrder.credits, 500);
      const lastProRzp = capturedRzpOrders[capturedRzpOrders.length - 1];
      assert.equal(lastProRzp.amount, 39900, "PRO order must send exactly 39,900 paise to Razorpay");

      // 2. ULTRA Subscription Order
      const ultraOrder = await createPaymentOrder({
        userId: "order_user_ultra",
        type: "SUBSCRIPTION",
        tier: "ULTRA",
      });
      assert.equal(ultraOrder.amount, 899);
      assert.equal(ultraOrder.credits, 1000);
      const lastUltraRzp = capturedRzpOrders[capturedRzpOrders.length - 1];
      assert.equal(lastUltraRzp.amount, 89900, "ULTRA order must send exactly 89,900 paise to Razorpay");

      // 3. Quick Top-Up Packs (all 4 packs)
      const packExpected = [
        { id: "pack-50", priceInr: 100, paise: 10000, credits: 50 },
        { id: "pack-100", priceInr: 200, paise: 20000, credits: 100 },
        { id: "pack-200", priceInr: 350, paise: 35000, credits: 200 },
        { id: "pack-500", priceInr: 800, paise: 80000, credits: 500 },
      ];

      for (const p of packExpected) {
        const order = await createPaymentOrder({
          userId: "order_user_pack",
          type: "CREDIT_PACK",
          creditPackId: p.id,
        });
        assert.equal(order.amount, p.priceInr);
        assert.equal(order.credits, p.credits);
        const lastPackRzp = capturedRzpOrders[capturedRzpOrders.length - 1];
        assert.equal(lastPackRzp.amount, p.paise, `${p.id} must send exactly ${p.paise} paise to Razorpay`);
      }
    } finally {
      global.fetch = prevFetch;
      if (prevKeyId === undefined) delete process.env.RAZORPAY_KEY_ID;
      else process.env.RAZORPAY_KEY_ID = prevKeyId;
      if (prevKeySecret === undefined) delete process.env.RAZORPAY_KEY_SECRET;
      else process.env.RAZORPAY_KEY_SECRET = prevKeySecret;
    }
  });

  await test("5.4 Security hardening: FREE rejection, mandatory HMAC signature & placeholder keys", async () => {
    const prevKeyId = process.env.RAZORPAY_KEY_ID;
    const prevKeySecret = process.env.RAZORPAY_KEY_SECRET;
    const prevFetch = global.fetch;

    process.env.RAZORPAY_KEY_ID = "rzp_test_valid_key";
    process.env.RAZORPAY_KEY_SECRET = "rzp_test_valid_secret";

    let fetchCount = 0;
    global.fetch = (async () => {
      fetchCount += 1;
      return { ok: false, status: 500 } as Response;
    }) as any;

    try {
      // Placeholder key helper checks
      assert.equal(isRazorpayKeyPlaceholder(""), true);
      assert.equal(isRazorpayKeyPlaceholder("rzp_test_mock_mode"), true);
      assert.equal(isRazorpayKeyPlaceholder("your_razorpay_key_id"), true);
      assert.equal(isRazorpayKeyPlaceholder("placeholder_secret"), true);
      assert.equal(hasValidRazorpayCredentials("rzp_test_mock_mode", "secret"), false);
      assert.equal(hasValidRazorpayCredentials("rzp_test_real123", "sec_real456"), true);

      // FREE tier must be rejected BEFORE any Razorpay API call
      await assert.rejects(
        () =>
          createPaymentOrder({
            userId: "free_reject_user",
            type: "SUBSCRIPTION",
            tier: "FREE",
          }),
        /Free plan does not require payment|Invalid subscription tier/i
      );
      assert.equal(fetchCount, 0, "FREE tier order must NEVER call Razorpay API");

      // Mandatory signature enforcement inside verifyAndProcessPayment()
      const pendingPmt = await mockDb.payment.create({
        data: {
          userId: "sig_check_user",
          provider: "RAZORPAY",
          providerOrderId: "order_sig_required_1",
          amount: 399,
          currency: "INR",
          type: "SUBSCRIPTION",
          tier: "PRO",
          creditsPurchased: 500,
          status: "PENDING",
        },
      });
      assert.ok(pendingPmt.id);
      await assert.rejects(
        () =>
          verifyAndProcessPayment({
            userId: "sig_check_user",
            orderId: "order_sig_required_1",
            paymentId: "pay_sig_required_1",
            signature: "",
          }),
        /Invalid payment signature/i
      );
      assert.equal(fetchCount, 0, "Missing signature must fail before calling Razorpay API");
    } finally {
      global.fetch = prevFetch;
      if (prevKeyId === undefined) delete process.env.RAZORPAY_KEY_ID;
      else process.env.RAZORPAY_KEY_ID = prevKeyId;
      if (prevKeySecret === undefined) delete process.env.RAZORPAY_KEY_SECRET;
      else process.env.RAZORPAY_KEY_SECRET = prevKeySecret;
    }
  });

  await test("5.5 Webhook returns 400 on validly signed malformed JSON", async () => {
    const prevWebhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
    process.env.RAZORPAY_WEBHOOK_SECRET = "whsec_unit_test_secret_123";
    try {
      const badBody = "{not-valid-json";
      const sig = crypto
        .createHmac("sha256", process.env.RAZORPAY_WEBHOOK_SECRET)
        .update(badBody)
        .digest("hex");
      const res = await webhookPost(
        new Request("https://out-stand.test/api/billing/webhook", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-razorpay-signature": sig,
          },
          body: badBody,
        })
      );
      assert.equal(res.status, 400, "Malformed JSON webhook must return 400, not 500");

      const nonObjBody = '"just-a-string"';
      const nonObjSig = crypto
        .createHmac("sha256", process.env.RAZORPAY_WEBHOOK_SECRET)
        .update(nonObjBody)
        .digest("hex");
      const res2 = await webhookPost(
        new Request("https://out-stand.test/api/billing/webhook", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-razorpay-signature": nonObjSig,
          },
          body: nonObjBody,
        })
      );
      assert.equal(res2.status, 400, "Non-object JSON webhook must return 400");
    } finally {
      if (prevWebhookSecret === undefined) delete process.env.RAZORPAY_WEBHOOK_SECRET;
      else process.env.RAZORPAY_WEBHOOK_SECRET = prevWebhookSecret;
    }
  });

  await test("5.6 Verify-payment route contracts, CSP cdn.razorpay.com & OUT-STAND checkout branding", async () => {
    const verifyRouteSrc = fs.readFileSync(
      path.resolve("app/api/billing/verify-payment/route.ts"),
      "utf8"
    );
    assert.ok(
      verifyRouteSrc.includes("parseJsonObject(request)") &&
        !verifyRouteSrc.includes("request.json("),
      "verify-payment/route.ts must use parseJsonObject(request) instead of raw request.json()"
    );
    assert.ok(
      verifyRouteSrc.includes("Active subscription already exists") &&
        verifyRouteSrc.includes("status: 409"),
      "verify-payment/route.ts must map active-subscription hold conflict to HTTP 409"
    );

    assert.ok(nextConfig.headers, "nextConfig.headers must be defined");
    const headers = await nextConfig.headers();
    const rootRule = headers.find((h) => h.source === "/:path*");
    const csp =
      rootRule?.headers.find((h) => h.key === "Content-Security-Policy")?.value || "";
    const imgSrcMatch = csp.match(/img-src[^;]+/);
    assert.ok(
      imgSrcMatch && imgSrcMatch[0].includes("https://cdn.razorpay.com"),
      "next.config.mjs img-src CSP must allow https://cdn.razorpay.com"
    );

    const checkoutSrc = fs.readFileSync(
      path.resolve("lib/billing/razorpay-checkout.ts"),
      "utf8"
    );
    assert.ok(
      checkoutSrc.includes('color: "#4F6BFF"') &&
        !checkoutSrc.includes("#7c3aed") &&
        checkoutSrc.includes('"OUT-STAND"'),
      "razorpay-checkout.ts must use #4F6BFF theme color and OUT-STAND branding"
    );

    const pricingSrc = fs.readFileSync(
      path.resolve("app/(app)/pricing/pricing-client.tsx"),
      "utf8"
    );
    const billingSrc = fs.readFileSync(
      path.resolve("app/(app)/billing/billing-client.tsx"),
      "utf8"
    );
    assert.ok(
      pricingSrc.includes("userEmail: userEmail || profile?.email") &&
        billingSrc.includes("userEmail: userEmail || profile?.email"),
      "Both pricing and billing clients must pass userEmail into Razorpay prefill"
    );
  });

  console.log();
  console.log("================================================================================");
  console.log(`ALL ${testsPassed} BILLING & SUBSCRIPTION OVERHAUL TESTS PASSED SUCCESSFULLY!`);
  console.log("================================================================================");
  } finally {
    (globalThis as any).prisma = prevPrisma;
  }
}

runAll().catch((err) => {
  console.error("FATAL ERROR IN TEST SUITE:", err);
  process.exit(1);
});
