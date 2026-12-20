/**
 * tests/concurrency/credit-accounting.test.ts
 *
 * Atomic Credit Accounting, Concurrency, and Integrity Test Suite.
 *
 * Verifies:
 * 1. Two concurrent reservations at boundary (1 credit remaining -> 1 success, 1 failure).
 * 2. Ten concurrent reservations against 3 available credits (3 successes, 7 failures).
 * 3. Exact credit-boundary reservation and subsequent rejection (2-credit reservation, then next fails).
 * 4. Duplicate settlement idempotency & single usage log guarantee.
 * 5. Duplicate release idempotency & single pending decrement.
 * 6. Settlement racing release (cannot release settled / cannot settle released).
 * 7. Reservation crossing a billing renewal & cycle attribution.
 * 8. Stale/Crash recovery watchdog (PENDING -> STALE_UNKNOWN -> EXPIRED).
 */

import { enforceSafeTestDatabase } from "../helpers/test-db-guard";

// ---------------------------------------------------------------------------
// In-Memory Mock Database for Environments Without Local PostgreSQL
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

interface MockReservationRecord {
  id: string;
  userId: string;
  modelId: string;
  feature?: string | null;
  creditsReserved: number;
  status: string;
  billingCycleStart: Date;
  billingCycleEnd: Date;
  createdAt: Date;
  updatedAt: Date;
  settledAt?: Date | null;
  releasedAt?: Date | null;
  failureReason?: string | null;
}

interface MockUsageLogRecord {
  id: string;
  userId: string;
  modelId: string;
  feature?: string | null;
  creditsUsed: number;
  status: string;
  errorMessage?: string | null;
  reservationId?: string | null;
  createdAt: Date;
}

interface MockUsageSummaryRecord {
  id: string;
  userId: string;
  feature: string;
  modelId: string;
  creditsUsed: number;
  requestCount: number;
  updatedAt: Date;
}

const mockSubscriptions = new Map<string, MockSubscriptionRecord>();
const mockReservations = new Map<string, MockReservationRecord>();
let mockUsageLogs: MockUsageLogRecord[] = [];
const mockUsageSummaries = new Map<string, MockUsageSummaryRecord>();

// Transaction Mutex to emulate PostgreSQL Serializable Transaction Isolation
let txMutex = Promise.resolve();

const mockPrisma: any = {
  userSubscription: {
    findUnique: async ({ where }: any) => {
      const sub = mockSubscriptions.get(where.userId);
      return sub ? { ...sub } : null;
    },
    create: async ({ data }: any) => {
      const id = "sub_" + Math.random().toString(36).slice(2, 8);
      const rec: MockSubscriptionRecord = {
        id,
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
      if (!sub) throw new Error(`UserSubscription for ${where.userId} not found`);

      if (data.monthlyCredits !== undefined) sub.monthlyCredits = data.monthlyCredits;
      if (data.extraCredits !== undefined) sub.extraCredits = data.extraCredits;
      if (data.pendingCredits !== undefined) {
        if (data.pendingCredits.increment !== undefined) {
          sub.pendingCredits += data.pendingCredits.increment;
        } else if (data.pendingCredits.decrement !== undefined) {
          sub.pendingCredits -= data.pendingCredits.decrement;
        } else if (typeof data.pendingCredits === "number") {
          sub.pendingCredits = data.pendingCredits;
        }
      }
      if (data.version !== undefined) {
        if (data.version.increment !== undefined) {
          sub.version += data.version.increment;
        } else if (typeof data.version === "number") {
          sub.version = data.version;
        }
      } else {
        sub.version += 1;
      }
      if (data.tier !== undefined) sub.tier = data.tier;
      if (data.renewsAt !== undefined) sub.renewsAt = new Date(data.renewsAt);
      if (data.activePaymentId !== undefined) sub.activePaymentId = data.activePaymentId;
      sub.updatedAt = new Date();

      return { ...sub };
    },
    updateMany: async ({ where, data }: any) => {
      const sub = mockSubscriptions.get(where.userId);
      if (!sub) return { count: 0 };
      if (where.version !== undefined && sub.version !== where.version) return { count: 0 };
      if (where.renewsAt?.lte && sub.renewsAt.getTime() > new Date(where.renewsAt.lte).getTime()) return { count: 0 };
      if (where.tier?.not && sub.tier === where.tier.not) return { count: 0 };
      if (where.tier && typeof where.tier === "string" && sub.tier !== where.tier) return { count: 0 };

      if (data.monthlyCredits !== undefined) sub.monthlyCredits = data.monthlyCredits;
      if (data.extraCredits !== undefined) sub.extraCredits = data.extraCredits;
      if (data.pendingCredits !== undefined) {
        if (data.pendingCredits.increment !== undefined) {
          sub.pendingCredits += data.pendingCredits.increment;
        } else if (data.pendingCredits.decrement !== undefined) {
          sub.pendingCredits -= data.pendingCredits.decrement;
        } else if (typeof data.pendingCredits === "number") {
          sub.pendingCredits = data.pendingCredits;
        }
      }
      if (data.version !== undefined) {
        if (data.version.increment !== undefined) {
          sub.version += data.version.increment;
        } else if (typeof data.version === "number") {
          sub.version = data.version;
        }
      } else {
        sub.version += 1;
      }
      if (data.tier !== undefined) sub.tier = data.tier;
      if (data.renewsAt !== undefined) sub.renewsAt = new Date(data.renewsAt);
      if (data.activePaymentId !== undefined) sub.activePaymentId = data.activePaymentId;
      sub.updatedAt = new Date();

      return { count: 1 };
    },
    deleteMany: async ({ where }: any) => {
      let count = 0;
      if (where?.userId?.in) {
        for (const uid of where.userId.in) {
          if (mockSubscriptions.delete(uid)) count++;
        }
      } else if (where?.userId) {
        if (mockSubscriptions.delete(where.userId)) count++;
      }
      return { count };
    },
  },
  aICreditReservation: {
    create: async ({ data }: any) => {
      const id = data.id || "res_" + Math.random().toString(36).slice(2, 10);
      const rec: MockReservationRecord = {
        id,
        userId: data.userId,
        modelId: data.modelId,
        feature: data.feature || null,
        creditsReserved: data.creditsReserved ?? 0,
        status: data.status || "PENDING",
        billingCycleStart: new Date(data.billingCycleStart),
        billingCycleEnd: new Date(data.billingCycleEnd),
        createdAt: data.createdAt ? new Date(data.createdAt) : new Date(),
        updatedAt: new Date(),
        settledAt: data.settledAt ? new Date(data.settledAt) : null,
        releasedAt: data.releasedAt ? new Date(data.releasedAt) : null,
        failureReason: data.failureReason || null,
      };
      mockReservations.set(id, rec);
      return { ...rec };
    },
    findUnique: async ({ where }: any) => {
      const res = mockReservations.get(where.id);
      return res ? { ...res } : null;
    },
    findMany: async ({ where, orderBy, take }: any) => {
      let matched = Array.from(mockReservations.values()).filter((r) => {
        if (where?.userId && r.userId !== where.userId) return false;
        if (where?.status?.in && !where.status.in.includes(r.status)) return false;
        if (where?.status && typeof where.status === "string" && r.status !== where.status) return false;
        if (where?.createdAt?.lt && r.createdAt.getTime() >= new Date(where.createdAt.lt).getTime()) return false;
        if (where?.createdAt?.gte && r.createdAt.getTime() < new Date(where.createdAt.gte).getTime()) return false;
        return true;
      });

      if (orderBy?.createdAt === "asc") {
        matched.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
      } else if (orderBy?.createdAt === "desc") {
        matched.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      }

      if (take && take > 0) {
        matched = matched.slice(0, take);
      }

      return matched.map((r) => ({ ...r }));
    },
    update: async ({ where, data }: any) => {
      const res = mockReservations.get(where.id);
      if (!res) throw new Error(`Reservation ${where.id} not found`);

      if (data.status !== undefined) res.status = data.status;
      if (data.modelId !== undefined) res.modelId = data.modelId;
      if (data.creditsReserved !== undefined) res.creditsReserved = data.creditsReserved;
      if (data.settledAt !== undefined) res.settledAt = data.settledAt ? new Date(data.settledAt) : null;
      if (data.releasedAt !== undefined) res.releasedAt = data.releasedAt ? new Date(data.releasedAt) : null;
      if (data.failureReason !== undefined) res.failureReason = data.failureReason;
      if (data.createdAt !== undefined) res.createdAt = new Date(data.createdAt);
      res.updatedAt = new Date();

      return { ...res };
    },
    updateMany: async ({ where, data }: any) => {
      let count = 0;
      for (const res of Array.from(mockReservations.values())) {
        if (where?.id && res.id !== where.id) continue;
        if (where?.userId && res.userId !== where.userId) continue;
        if (where?.status?.in && !where.status.in.includes(res.status)) continue;
        if (where?.status && typeof where.status === "string" && res.status !== where.status) continue;
        if (where?.createdAt?.lt && res.createdAt.getTime() >= new Date(where.createdAt.lt).getTime()) continue;

        if (data.status !== undefined) res.status = data.status;
        if (data.failureReason !== undefined) res.failureReason = data.failureReason;
        res.updatedAt = new Date();
        count++;
      }
      return { count };
    },
    deleteMany: async ({ where }: any) => {
      let count = 0;
      if (where?.userId?.in) {
        for (const [id, r] of Array.from(mockReservations.entries())) {
          if (where.userId.in.includes(r.userId)) {
            mockReservations.delete(id);
            count++;
          }
        }
      } else if (where?.id?.in) {
        for (const id of where.id.in) {
          if (mockReservations.delete(id)) count++;
        }
      }
      return { count };
    },
    aggregate: async ({ where, _sum }: any) => {
      const matched = Array.from(mockReservations.values()).filter((r) => {
        if (where?.userId && r.userId !== where.userId) return false;
        if (where?.status?.in && !where.status.in.includes(r.status)) return false;
        if (where?.status && typeof where.status === "string" && r.status !== where.status) return false;
        if (
          where?.billingCycleStart &&
          r.billingCycleStart.getTime() !== new Date(where.billingCycleStart).getTime()
        ) {
          return false;
        }
        if (
          where?.billingCycleEnd &&
          r.billingCycleEnd.getTime() !== new Date(where.billingCycleEnd).getTime()
        ) {
          return false;
        }
        return true;
      });

      const total = matched.reduce((acc, r) => acc + r.creditsReserved, 0);
      return {
        _sum: {
          creditsReserved: total || null,
        },
      };
    },
  },
  aIUsageLog: {
    create: async ({ data }: any) => {
      const id = data.id || "log_" + Math.random().toString(36).slice(2, 10);
      const rec: MockUsageLogRecord = {
        id,
        userId: data.userId,
        modelId: data.modelId,
        feature: data.feature || null,
        creditsUsed: data.creditsUsed ?? 0,
        status: data.status || "SUCCESS",
        errorMessage: data.errorMessage || null,
        reservationId: data.reservationId || null,
        createdAt: data.createdAt ? new Date(data.createdAt) : new Date(),
      };
      mockUsageLogs.push(rec);
      return { ...rec };
    },
    findMany: async ({ where }: any) => {
      const matched = mockUsageLogs.filter((l) => {
        if (where?.userId && l.userId !== where.userId) return false;
        if (where?.reservationId && l.reservationId !== where.reservationId) return false;
        if (where?.status && l.status !== where.status) return false;
        return true;
      });
      return matched.map((l) => ({ ...l }));
    },
    deleteMany: async ({ where }: any) => {
      const initial = mockUsageLogs.length;
      if (where?.userId?.in) {
        mockUsageLogs = mockUsageLogs.filter((l) => !where.userId.in.includes(l.userId));
      } else if (where?.reservationId?.in) {
        mockUsageLogs = mockUsageLogs.filter((l) => !where.reservationId.in.includes(l.reservationId));
      }
      return { count: initial - mockUsageLogs.length };
    },
    aggregate: async ({ where, _sum }: any) => {
      const matched = mockUsageLogs.filter((l) => {
        if (where?.userId && l.userId !== where.userId) return false;
        if (where?.status && l.status !== where.status) return false;
        if (where?.reservationId === null && l.reservationId !== null) return false;
        if (where?.createdAt?.gte && l.createdAt.getTime() < new Date(where.createdAt.gte).getTime()) return false;
        if (where?.createdAt?.lt && l.createdAt.getTime() >= new Date(where.createdAt.lt).getTime()) return false;
        if (where?.reservation) {
          if (!l.reservationId) return false;
          const res = mockReservations.get(l.reservationId);
          if (!res) return false;
          if (
            where.reservation.billingCycleStart &&
            res.billingCycleStart.getTime() !== new Date(where.reservation.billingCycleStart).getTime()
          ) {
            return false;
          }
          if (
            where.reservation.billingCycleEnd &&
            res.billingCycleEnd.getTime() !== new Date(where.reservation.billingCycleEnd).getTime()
          ) {
            return false;
          }
        }
        return true;
      });

      const total = matched.reduce((acc, l) => acc + l.creditsUsed, 0);
      return {
        _sum: {
          creditsUsed: total || null,
        },
      };
    },
  },
  aIUsageSummary: {
    upsert: async ({ where, create, update }: any) => {
      const k = `${where.userId_feature_modelId.userId}:${where.userId_feature_modelId.feature}:${where.userId_feature_modelId.modelId}`;
      const existing = mockUsageSummaries.get(k);
      if (existing) {
        const updated: MockUsageSummaryRecord = {
          ...existing,
          creditsUsed: existing.creditsUsed + (update.creditsUsed?.increment ?? 0),
          requestCount: existing.requestCount + (update.requestCount?.increment ?? 0),
          updatedAt: new Date(),
        };
        mockUsageSummaries.set(k, updated);
        return { ...updated };
      }
      const created: MockUsageSummaryRecord = {
        id: "sum_" + Math.random().toString(36).slice(2, 10),
        userId: create.userId,
        feature: create.feature,
        modelId: create.modelId,
        creditsUsed: create.creditsUsed ?? 0,
        requestCount: create.requestCount ?? 0,
        updatedAt: new Date(),
      };
      mockUsageSummaries.set(k, created);
      return { ...created };
    },
    findMany: async ({ where }: any) => {
      const matched = Array.from(mockUsageSummaries.values()).filter((s) => {
        if (where?.userId && s.userId !== where.userId) return false;
        if (where?.feature && s.feature !== where.feature) return false;
        if (where?.modelId && s.modelId !== where.modelId) return false;
        return true;
      });
      return matched.map((s) => ({ ...s }));
    },
    aggregate: async ({ where }: any) => {
      const matched = Array.from(mockUsageSummaries.values()).filter((s) => {
        if (where?.userId && s.userId !== where.userId) return false;
        return true;
      });
      return {
        _sum: {
          creditsUsed: matched.reduce((acc, s) => acc + s.creditsUsed, 0),
          requestCount: matched.reduce((acc, s) => acc + s.requestCount, 0),
        },
      };
    },
    deleteMany: async ({ where }: any) => {
      let count = 0;
      for (const [k, s] of Array.from(mockUsageSummaries.entries())) {
        if (where?.userId?.in && where.userId.in.includes(s.userId)) {
          mockUsageSummaries.delete(k);
          count++;
        } else if (where?.userId && typeof where.userId === "string" && s.userId === where.userId) {
          mockUsageSummaries.delete(k);
          count++;
        }
      }
      return { count };
    },
  },
  $transaction: async (callback: any) => {
    if (typeof callback === "function") {
      const previous = txMutex;
      let resolveLock: () => void;
      txMutex = new Promise<void>((res) => {
        resolveLock = res;
      });
      await previous;

      try {
        // Snapshot for transaction atomicity and rollback
        const subsSnapshot = new Map(
          Array.from(mockSubscriptions.entries()).map(([k, v]) => [k, { ...v }])
        );
        const resSnapshot = new Map(
          Array.from(mockReservations.entries()).map(([k, v]) => [k, { ...v }])
        );
        const logsSnapshot = mockUsageLogs.map((l) => ({ ...l }));
        const summariesSnapshot = new Map(
          Array.from(mockUsageSummaries.entries()).map(([k, v]) => [k, { ...v }])
        );

        try {
          return await callback(mockPrisma);
        } catch (txErr) {
          // Rollback on abort
          mockSubscriptions.clear();
          subsSnapshot.forEach((v, k) => mockSubscriptions.set(k, v));
          mockReservations.clear();
          resSnapshot.forEach((v, k) => mockReservations.set(k, v));
          mockUsageLogs = logsSnapshot.map((l) => ({ ...l }));
          mockUsageSummaries.clear();
          summariesSnapshot.forEach((v, k) => mockUsageSummaries.set(k, v));
          throw txErr;
        }
      } finally {
        resolveLock!();
      }
    }
    return Promise.all(callback);
  },
  $disconnect: async () => {},
};

// ---------------------------------------------------------------------------
// Determine Environment & Initialize Runtime
// ---------------------------------------------------------------------------

const useLiveDatabase = (() => {
  const testDbUrl = process.env.TEST_DATABASE_URL?.trim();
  if (!testDbUrl) return false;
  try {
    enforceSafeTestDatabase("credit-accounting");
    return true;
  } catch {
    return false;
  }
})();

if (!useLiveDatabase) {
  // Bind in-memory mock before importing prisma or service modules
  (globalThis as any).prisma = mockPrisma;
}

// ---------------------------------------------------------------------------
// Dynamic Imports with Injected Database Client
// ---------------------------------------------------------------------------

let prisma: any;
let validateAndReserveCredit: typeof import("../../lib/ai/credit-engine").validateAndReserveCredit;
let settleCreditReservation: typeof import("../../lib/ai/credit-engine").settleCreditReservation;
let releaseCreditReservation: typeof import("../../lib/ai/credit-engine").releaseCreditReservation;
let reconcilePendingCredits: typeof import("../../lib/ai/credit-engine").reconcilePendingCredits;
let reconcileStaleReservations: typeof import("../../lib/ai/credit-engine").reconcileStaleReservations;
let getUserSubscription: typeof import("../../lib/ai/subscription-engine").getUserSubscription;
let setUserSubscriptionTier: typeof import("../../lib/ai/subscription-engine").setUserSubscriptionTier;

interface TestContext {
  userIds: string[];
}

const context: TestContext = {
  userIds: [],
};

function createTestUserId(prefix: string): string {
  const id = `test_${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  context.userIds.push(id);
  return id;
}

async function cleanupTestData() {
  if (context.userIds.length === 0) return;

  try {
    await prisma.aIUsageLog.deleteMany({
      where: { userId: { in: context.userIds } },
    });
    await prisma.aIUsageSummary.deleteMany({
      where: { userId: { in: context.userIds } },
    });
    await prisma.aICreditReservation.deleteMany({
      where: { userId: { in: context.userIds } },
    });
    await prisma.userSubscription.deleteMany({
      where: { userId: { in: context.userIds } },
    });
  } catch (err) {
    console.error("Error cleaning up test data:", err);
  }
}

async function runTest(name: string, fn: () => Promise<void>) {
  process.stdout.write(`TEST [${name}] ... `);
  try {
    await fn();
    console.log("PASSED");
  } catch (err: any) {
    console.log("FAILED");
    console.error(`\n--- FAILURE in [${name}] ---`);
    console.error(err);
    throw err;
  }
}

function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

async function main() {
  console.log("=== STARTING ATOMIC CREDIT ACCOUNTING CONCURRENCY & INTEGRITY TEST SUITE ===\n");

  if (useLiveDatabase) {
    console.log("Database Backend: Live Isolated PostgreSQL (TEST_DATABASE_URL verified)\n");
  } else {
    console.log("Database Backend: High-Fidelity In-Memory Mock (ACID Serializable Emulation)\n");
  }

  // Import application modules bound to selected database client
  const prismaModule = await import("../../lib/prisma");
  prisma = prismaModule.prisma;

  const creditEngine = await import("../../lib/ai/credit-engine");
  validateAndReserveCredit = creditEngine.validateAndReserveCredit;
  settleCreditReservation = creditEngine.settleCreditReservation;
  releaseCreditReservation = creditEngine.releaseCreditReservation;
  reconcilePendingCredits = creditEngine.reconcilePendingCredits;
  reconcileStaleReservations = creditEngine.reconcileStaleReservations;

  const subscriptionEngine = await import("../../lib/ai/subscription-engine");
  getUserSubscription = subscriptionEngine.getUserSubscription;
  setUserSubscriptionTier = subscriptionEngine.setUserSubscriptionTier;

  try {
    // -------------------------------------------------------------
    // SCENARIO 1: 2 Concurrent Reservations at the boundary
    // -------------------------------------------------------------
    await runTest("1. Two concurrent reservations at boundary (1 credit remaining)", async () => {
      const userId = createTestUserId("boundary_2");
      // Setup user with 0 monthly credits and 1 extra credit (total remaining = 1)
      await setUserSubscriptionTier(userId, "FREE");
      await prisma.userSubscription.update({
        where: { userId },
        data: { monthlyCredits: 0, extraCredits: 1 },
      });

      const initialSub = await getUserSubscription(userId);
      assert(initialSub.creditsRemaining === 1, `Expected 1 credit remaining, got ${initialSub.creditsRemaining}`);

      // Fire 2 concurrent reservations for 1 credit each (Tutor Fast + Beginner)
      const [res1, res2] = await Promise.all([
        validateAndReserveCredit(userId, "fast", null, "TUTOR", { explanationDepth: "beginner" }),
        validateAndReserveCredit(userId, "fast", null, "TUTOR", { explanationDepth: "beginner" }),
      ]);

      const successes = [res1, res2].filter((r) => r.allowed);
      const failures = [res1, res2].filter((r) => !r.allowed);

      assert(successes.length === 1, `Expected exactly 1 success, got ${successes.length}`);
      assert(failures.length === 1, `Expected exactly 1 failure, got ${failures.length}`);
      assert(failures[0].errorCode === "INSUFFICIENT_CREDITS", `Expected INSUFFICIENT_CREDITS, got ${failures[0].errorCode}`);

      const subAfter = await getUserSubscription(userId);
      assert(subAfter.pendingCredits === 1, `Expected pendingCredits = 1, got ${subAfter.pendingCredits}`);
      assert(subAfter.creditsRemaining === 0, `Expected creditsRemaining = 0, got ${subAfter.creditsRemaining}`);
    });

    // -------------------------------------------------------------
    // SCENARIO 2: 10 Concurrent Reservations (Capacity = 3)
    // -------------------------------------------------------------
    await runTest("2. Ten concurrent reservations against 3 available credits", async () => {
      const userId = createTestUserId("concurrency_10");
      await setUserSubscriptionTier(userId, "FREE");
      await prisma.userSubscription.update({
        where: { userId },
        data: { monthlyCredits: 0, extraCredits: 3 },
      });

      const initialSub = await getUserSubscription(userId);
      assert(initialSub.creditsRemaining === 3, `Expected 3 credits remaining, got ${initialSub.creditsRemaining}`);

      // Fire 10 concurrent reservations (1 credit each)
      const promises = Array.from({ length: 10 }, () =>
        validateAndReserveCredit(userId, "fast", null, "TUTOR", { explanationDepth: "beginner" })
      );
      const results = await Promise.all(promises);

      const successes = results.filter((r) => r.allowed);
      const failures = results.filter((r) => !r.allowed);

      assert(successes.length === 3, `Expected exactly 3 successes, got ${successes.length}`);
      assert(failures.length === 7, `Expected exactly 7 failures, got ${failures.length}`);

      for (const f of failures) {
        assert(f.errorCode === "INSUFFICIENT_CREDITS", `Expected INSUFFICIENT_CREDITS, got ${f.errorCode}`);
      }

      // Check unique reservation IDs
      const reservationIds = successes.map((s) => s.reservationId);
      const uniqueIds = new Set(reservationIds);
      assert(uniqueIds.size === 3, `Expected 3 distinct reservation IDs, got ${uniqueIds.size}`);

      // Settle all 3 reservations
      for (const id of reservationIds) {
        const settleResult = await settleCreditReservation({ reservationId: id! });
        assert(settleResult.success === true, `Failed to settle reservation ${id}`);
      }

      const finalSub = await getUserSubscription(userId);
      assert(finalSub.pendingCredits === 0, `Expected pendingCredits = 0, got ${finalSub.pendingCredits}`);
      assert(finalSub.extraCredits === 0, `Expected extraCredits = 0 after consuming all 3 extra credits, got ${finalSub.extraCredits}`);
      assert(finalSub.creditsRemaining === 0, `Expected creditsRemaining = 0, got ${finalSub.creditsRemaining}`);
      assert(finalSub.creditsUsed === 0, `Expected monthly creditsUsed = 0 (consumed from extraCredits bucket), got ${finalSub.creditsUsed}`);
      const summaryRow = await prisma.aIUsageSummary.findMany({ where: { userId } });
      assert(summaryRow.reduce((sum: number, r: any) => sum + r.creditsUsed, 0) === 3, "Expected AIUsageSummary to record 3 total credits used");
    });

    // -------------------------------------------------------------
    // SCENARIO 3: Exact credit-boundary reservation
    // -------------------------------------------------------------
    await runTest("3. Exact credit-boundary reservation and subsequent rejection", async () => {
      const userId = createTestUserId("exact_boundary");
      await setUserSubscriptionTier(userId, "FREE");
      await prisma.userSubscription.update({
        where: { userId },
        data: { monthlyCredits: 0, extraCredits: 2 },
      });

      // Feature generation with Fast costs 2 credits
      const reserveResult = await validateAndReserveCredit(userId, "fast", null, "SUMMARIZE");
      assert(reserveResult.allowed === true, "Expected 2-credit reservation to succeed");
      assert(reserveResult.creditsRequired === 2, "Expected creditsRequired 2");

      const subMid = await getUserSubscription(userId);
      assert(subMid.pendingCredits === 2, `Expected pendingCredits = 2, got ${subMid.pendingCredits}`);
      assert(subMid.creditsRemaining === 0, `Expected creditsRemaining = 0, got ${subMid.creditsRemaining}`);

      // Next reservation for 1 credit must fail immediately
      const nextReserve = await validateAndReserveCredit(userId, "fast", null, "TUTOR", { explanationDepth: "beginner" });
      assert(nextReserve.allowed === false, "Expected next reservation to be rejected");
      assert(nextReserve.errorCode === "INSUFFICIENT_CREDITS", `Expected INSUFFICIENT_CREDITS, got ${nextReserve.errorCode}`);

      // Settle the reservation
      const settleResult = await settleCreditReservation({ reservationId: reserveResult.reservationId! });
      assert(settleResult.success === true, "Expected settle to succeed");

      const subFinal = await getUserSubscription(userId);
      assert(subFinal.pendingCredits === 0, `Expected pendingCredits = 0, got ${subFinal.pendingCredits}`);
      assert(subFinal.extraCredits === 0, `Expected extraCredits = 0 after consuming 2 extra credits, got ${subFinal.extraCredits}`);
      assert(subFinal.creditsUsed === 0, `Expected monthly creditsUsed = 0 (consumed from extraCredits bucket), got ${subFinal.creditsUsed}`);
      assert(subFinal.creditsRemaining === 0, `Expected creditsRemaining = 0, got ${subFinal.creditsRemaining}`);
    });

    // -------------------------------------------------------------
    // SCENARIO 4: Duplicate settlement idempotency
    // -------------------------------------------------------------
    await runTest("4. Duplicate settlement idempotency & single usage log guarantee", async () => {
      const userId = createTestUserId("dup_settle");
      await setUserSubscriptionTier(userId, "FREE");

      const reserveResult = await validateAndReserveCredit(userId, "fast", null, "TUTOR", { explanationDepth: "beginner" });
      assert(reserveResult.allowed === true, "Reservation should succeed");
      const reservationId = reserveResult.reservationId!;

      // First settlement
      const settle1 = await settleCreditReservation({ reservationId });
      assert(settle1.success === true, "First settle must succeed");
      assert(!settle1.alreadySettled, "First settle should not be marked alreadySettled");

      // Second settlement (duplicate)
      const settle2 = await settleCreditReservation({ reservationId });
      assert(settle2.success === true, "Second settle must return success");
      assert(settle2.alreadySettled === true, "Second settle must be identified as alreadySettled");

      // Verify DB state: zero per-event usage logs and exactly 1 aggregated summary increment
      const usageLogs = await prisma.aIUsageLog.findMany({
        where: { reservationId },
      });
      assert(usageLogs.length === 0, `Expected 0 AIUsageLog rows, found ${usageLogs.length}`);

      const summaries = await prisma.aIUsageSummary.findMany({
        where: { userId },
      });
      assert(summaries.length === 1, `Expected 1 AIUsageSummary bucket, found ${summaries.length}`);
      assert(summaries[0].requestCount === 1, `Expected requestCount = 1, got ${summaries[0].requestCount}`);
      assert(summaries[0].creditsUsed === 1, `Expected creditsUsed = 1, got ${summaries[0].creditsUsed}`);
    });

    // -------------------------------------------------------------
    // SCENARIO 5: Duplicate release idempotency
    // -------------------------------------------------------------
    await runTest("5. Duplicate release idempotency & single pending decrement", async () => {
      const userId = createTestUserId("dup_release");
      await setUserSubscriptionTier(userId, "FREE");

      const subBefore = await getUserSubscription(userId);
      const initialRemaining = subBefore.creditsRemaining;

      const reserveResult = await validateAndReserveCredit(userId, "fast", null, "TUTOR", { explanationDepth: "beginner" });
      assert(reserveResult.allowed === true, "Reservation should succeed");
      const reservationId = reserveResult.reservationId!;

      // First release
      const release1 = await releaseCreditReservation({
        reservationId,
        failureReason: "Provider connection reset",
      });
      assert(release1.success === true, "First release must succeed");
      assert(!release1.alreadyReleased, "First release should not be marked alreadyReleased");

      // Second release (duplicate)
      const release2 = await releaseCreditReservation({
        reservationId,
        failureReason: "Provider connection reset duplicate",
      });
      assert(release2.success === true, "Second release must succeed");
      assert(release2.alreadyReleased === true, "Second release must be identified as alreadyReleased");

      const subAfter = await getUserSubscription(userId);
      assert(subAfter.pendingCredits === 0, `Expected pendingCredits = 0, got ${subAfter.pendingCredits}`);
      assert(subAfter.creditsRemaining === initialRemaining, `Expected remaining = ${initialRemaining}, got ${subAfter.creditsRemaining}`);

      const logsAfter = await prisma.aIUsageLog.findMany({ where: { userId } });
      const summariesAfter = await prisma.aIUsageSummary.findMany({ where: { userId } });
      assert(logsAfter.length === 0, `Expected 0 AIUsageLog rows on release, got ${logsAfter.length}`);
      assert(summariesAfter.length === 0, `Expected 0 AIUsageSummary rows on release, got ${summariesAfter.length}`);
    });

    // -------------------------------------------------------------
    // SCENARIO 6: Settlement racing Release
    // -------------------------------------------------------------
    await runTest("6. Settlement racing release (cannot release settled / cannot settle released)", async () => {
      const userId = createTestUserId("race_settle_rel");
      await setUserSubscriptionTier(userId, "FREE");

      // Part A: Settle first, then attempt release
      const resA = await validateAndReserveCredit(userId, "fast", null, "TUTOR", { explanationDepth: "beginner" });
      assert(resA.allowed === true, "resA allowed");
      await settleCreditReservation({ reservationId: resA.reservationId! });

      const releaseAttempt = await releaseCreditReservation({ reservationId: resA.reservationId! });
      assert(releaseAttempt.success === false, "Release must fail on settled reservation");
      assert(releaseAttempt.alreadySettled === true, "Must flag alreadySettled");

      // Part B: Release first, then attempt settle
      const resB = await validateAndReserveCredit(userId, "fast", null, "TUTOR", { explanationDepth: "beginner" });
      assert(resB.allowed === true, "resB allowed");
      await releaseCreditReservation({ reservationId: resB.reservationId! });

      const settleAttempt = await settleCreditReservation({ reservationId: resB.reservationId! });
      assert(settleAttempt.success === false, "Settle must fail on released reservation");
      assert(settleAttempt.reason === "RESERVATION_ALREADY_RELEASED", `Expected RESERVATION_ALREADY_RELEASED, got ${settleAttempt.reason}`);
    });

    // -------------------------------------------------------------
    // SCENARIO 7: Reservation crossing a billing renewal
    // -------------------------------------------------------------
    await runTest("7. Reservation crossing a billing renewal & cycle attribution", async () => {
      const userId = createTestUserId("renewal_cross");
      const t0 = new Date("2026-01-01T12:00:00.000Z");

      // Setup user with renewsAt = 2026-01-10 (cycle: 2025-12-11 to 2026-01-10)
      await setUserSubscriptionTier(userId, "FREE", { now: t0 });
      const renewsAt1 = new Date("2026-01-10T12:00:00.000Z");
      await prisma.userSubscription.update({
        where: { userId },
        data: { renewsAt: renewsAt1, monthlyCredits: 10 },
      });

      // Create reservation at T0 in Cycle 1
      const reserveResult = await validateAndReserveCredit(userId, "fast", null, "TUTOR", { now: t0, explanationDepth: "beginner" });
      assert(reserveResult.allowed === true, "Reservation in cycle 1 must succeed");
      const reservationId = reserveResult.reservationId!;

      const reservationRow = await prisma.aICreditReservation.findUnique({
        where: { id: reservationId },
      });
      assert(reservationRow !== null, "Reservation must exist");
      const cycle1Start = reservationRow!.billingCycleStart;
      const cycle1End = reservationRow!.billingCycleEnd;

      // Advance clock past renewsAt to T1 (2026-01-15)
      const t1 = new Date("2026-01-15T12:00:00.000Z");
      const subInNewCycle = await getUserSubscription(userId, null, { now: t1 });

      // Subscription has rolled over
      assert(subInNewCycle.renewsAt > t1, "renewsAt must be advanced past T1");
      // Pending reservation is preserved and deducted from new cycle
      assert(subInNewCycle.pendingCredits === 1, `pendingCredits must remain 1 across rollover, got ${subInNewCycle.pendingCredits}`);
      assert(subInNewCycle.creditsRemaining === 9, `creditsRemaining must be 9 in new cycle, got ${subInNewCycle.creditsRemaining}`);

      // Settle the reservation created in Cycle 1
      const settleResult = await settleCreditReservation({ reservationId, options: { now: t1 } });
      assert(settleResult.success === true, "Settlement must succeed");

      // Re-check entitlement in Cycle 2
      const subAfterSettle = await getUserSubscription(userId, null, { now: t1 });
      assert(subAfterSettle.pendingCredits === 0, `pendingCredits must be 0 after settle, got ${subAfterSettle.pendingCredits}`);
      // Since the reservation was from Cycle 1, its committed usage belongs to Cycle 1
      // and does NOT deduct from Cycle 2's monthly quota!
      assert(subAfterSettle.creditsUsed === 0, `Cycle 2 creditsUsed must be 0, got ${subAfterSettle.creditsUsed}`);
      assert(subAfterSettle.creditsRemaining === 10, `Cycle 2 creditsRemaining must be 10, got ${subAfterSettle.creditsRemaining}`);

      // Verify Cycle 1 usage reflects 1 credit settled in Cycle 1
      const cycle1Usage = await prisma.aICreditReservation.aggregate({
        where: {
          userId,
          status: "SETTLED",
          billingCycleStart: cycle1Start,
          billingCycleEnd: cycle1End,
        },
        _sum: { creditsReserved: true },
      });
      assert(cycle1Usage._sum.creditsReserved === 1, `Cycle 1 usage must be 1, got ${cycle1Usage._sum.creditsReserved}`);
    });

    // -------------------------------------------------------------
    // SCENARIO 8: Stale/Crash recovery watchdog
    // -------------------------------------------------------------
    await runTest("8. Stale/Crash recovery watchdog (PENDING -> STALE_UNKNOWN -> EXPIRED)", async () => {
      const userId = createTestUserId("stale_recovery");
      const t0 = new Date("2026-03-01T10:00:00.000Z");

      await setUserSubscriptionTier(userId, "FREE", { now: t0 });

      // Create reservation and backdate createdAt to T0 so watchdog time queries work
      const reserveResult = await validateAndReserveCredit(userId, "fast", null, "TUTOR", { now: t0, explanationDepth: "beginner" });
      assert(reserveResult.allowed === true, "Reservation must succeed");
      const reservationId = reserveResult.reservationId!;

      await prisma.aICreditReservation.update({
        where: { id: reservationId },
        data: { createdAt: t0 },
      });

      // Step A: Advance clock by 20 minutes (T1 = T0 + 20m)
      const t1 = new Date(t0.getTime() + 20 * 60 * 1000);
      const watchdog1 = await reconcileStaleReservations({ now: t1 });
      assert(watchdog1.markedStale >= 1, `Expected at least 1 marked stale, got ${watchdog1.markedStale}`);

      const resAfterT1 = await prisma.aICreditReservation.findUnique({ where: { id: reservationId } });
      assert(resAfterT1?.status === "STALE_UNKNOWN", `Expected status STALE_UNKNOWN, got ${resAfterT1?.status}`);

      // User entitlement still deducts STALE_UNKNOWN reservation (preventing overdrafts)
      const subAtT1 = await getUserSubscription(userId, null, { now: t1 });
      assert(subAtT1.pendingCredits === 1, `pendingCredits must still be 1, got ${subAtT1.pendingCredits}`);
      assert(subAtT1.creditsRemaining === 9, `creditsRemaining must still be 9, got ${subAtT1.creditsRemaining}`);

      // Step B: Advance clock by 25 hours (T2 = T0 + 25h)
      const t2 = new Date(t0.getTime() + 25 * 60 * 60 * 1000);
      const watchdog2 = await reconcileStaleReservations({ now: t2 });
      assert(watchdog2.expired >= 1, `Expected at least 1 expired, got ${watchdog2.expired}`);

      const resAfterT2 = await prisma.aICreditReservation.findUnique({ where: { id: reservationId } });
      assert(resAfterT2?.status === "EXPIRED", `Expected status EXPIRED, got ${resAfterT2?.status}`);

      // User entitlement now has 0 pendingCredits and creditsRemaining is restored
      const subAtT2 = await getUserSubscription(userId, null, { now: t2 });
      assert(subAtT2.pendingCredits === 0, `pendingCredits must be 0 after expiry, got ${subAtT2.pendingCredits}`);
      assert(subAtT2.creditsRemaining === 10, `creditsRemaining must be 10 after expiry, got ${subAtT2.creditsRemaining}`);

      // Reconcile counter check
      const reconciled = await reconcilePendingCredits(userId);
      assert(reconciled === 0, `reconciled pending sum must be 0, got ${reconciled}`);
    });

    // -------------------------------------------------------------
    // SCENARIO 9: Deterministic Tutor Credit Cost Matrix + Context Surcharges
    // -------------------------------------------------------------
    await runTest("9. Tutor credit matrix across all 9 (model, depth) pairs & context surcharges", async () => {
      const { calculateCreditCost, DEFAULT_AI_MODELS, resolveCanonicalModelId } = await import("../../lib/ai/model-registry");

      // Strictly 3 clean models
      assert(DEFAULT_AI_MODELS.length === 3, `Expected 3 models, got ${DEFAULT_AI_MODELS.length}`);
      assert(DEFAULT_AI_MODELS.map((m) => m.displayName).join(",") === "Fast,Advance,Thinking", "Display names must be Fast, Advance, Thinking");

      // Legacy ID resolution
      assert(resolveCanonicalModelId("smartstudy-fast") === "fast", "smartstudy-fast -> fast");
      assert(resolveCanonicalModelId("smartstudy-gemini") === "fast", "smartstudy-gemini -> fast");
      assert(resolveCanonicalModelId("smartstudy-advanced") === "advance", "smartstudy-advanced -> advance");
      assert(resolveCanonicalModelId("smartstudy-reasoning") === "thinking", "smartstudy-reasoning -> thinking");

      const cases: Array<{
        modelId: string;
        depth: "beginner" | "intermediate" | "advanced";
        ctx: number;
        expected: number;
      }> = [
        // Fast (FREE+): 1 / 2 / 4, +0 surcharge regardless of context length
        { modelId: "fast", depth: "beginner", ctx: 500, expected: 1 },
        { modelId: "fast", depth: "intermediate", ctx: 500, expected: 2 },
        { modelId: "fast", depth: "advanced", ctx: 500, expected: 4 },
        { modelId: "fast", depth: "beginner", ctx: 10000, expected: 1 },
        { modelId: "fast", depth: "advanced", ctx: 10000, expected: 4 },

        // Advance (PRO+): 2 / 4 / 6, +1 if >2000 chars
        { modelId: "advance", depth: "beginner", ctx: 2000, expected: 2 },
        { modelId: "advance", depth: "intermediate", ctx: 2000, expected: 4 },
        { modelId: "advance", depth: "advanced", ctx: 2000, expected: 6 },
        { modelId: "advance", depth: "beginner", ctx: 2001, expected: 3 },
        { modelId: "advance", depth: "intermediate", ctx: 2001, expected: 5 },
        { modelId: "advance", depth: "advanced", ctx: 8000, expected: 7 },

        // Thinking (ULTRA): 3 / 5 / 8, +1 if >2000, +2 if >6000
        { modelId: "thinking", depth: "beginner", ctx: 2000, expected: 3 },
        { modelId: "thinking", depth: "intermediate", ctx: 2000, expected: 5 },
        { modelId: "thinking", depth: "advanced", ctx: 2000, expected: 8 },
        { modelId: "thinking", depth: "beginner", ctx: 2001, expected: 4 },
        { modelId: "thinking", depth: "intermediate", ctx: 6000, expected: 6 },
        { modelId: "thinking", depth: "advanced", ctx: 6001, expected: 10 },
      ];

      for (const c of cases) {
        const calc = calculateCreditCost({
          modelId: c.modelId,
          feature: "TUTOR",
          explanationDepth: c.depth,
          contextLength: c.ctx,
        });
        assert(
          calc.totalCredits === c.expected,
          `Tutor (${c.modelId}, ${c.depth}, ctx=${c.ctx}) expected ${c.expected}, got ${calc.totalCredits}`
        );
      }

      // Verify reservation + settlement parity for Thinking + Advanced + >6000 context (10 credits)
      const ultraUser = createTestUserId("tutor_matrix_ultra");
      await setUserSubscriptionTier(ultraUser, "ULTRA");
      const res = await validateAndReserveCredit(ultraUser, "thinking", null, "TUTOR", {
        explanationDepth: "advanced",
        contextLength: 6500,
      });
      assert(res.allowed === true && res.creditsRequired === 10, `Expected 10 reserved credits, got ${res.creditsRequired}`);
      await settleCreditReservation({
        reservationId: res.reservationId!,
        creditsUsed: res.creditsRequired,
        modelId: res.modelDef.id,
      });
      const subAfter = await getUserSubscription(ultraUser);
      assert(subAfter.creditsUsed === 10, `Expected 10 committed credits, got ${subAfter.creditsUsed}`);
    });

    // -------------------------------------------------------------
    // SCENARIO 10: Fixed Feature Generation Costs (2 / 4 / 5)
    // -------------------------------------------------------------
    await runTest("10. Feature generation costs (2 / 4 / 5) for Notes, Quizzes, Flashcards, and Plan", async () => {
      const ultraUser = createTestUserId("feat_costs");
      await setUserSubscriptionTier(ultraUser, "ULTRA");

      const features = ["SUMMARIZE", "QUIZ", "FLASHCARDS", "PLAN"] as const;
      const modelExpectations: Array<{ modelId: string; cost: number }> = [
        { modelId: "fast", cost: 2 },
        { modelId: "advance", cost: 4 },
        { modelId: "thinking", cost: 5 },
      ];

      let expectedTotalUsed = 0;
      for (const feature of features) {
        for (const { modelId, cost } of modelExpectations) {
          const res = await validateAndReserveCredit(ultraUser, modelId, null, feature, {
            // Even if someone tries passing depth/context, feature generation cost is strictly fixed by model
            explanationDepth: "advanced",
            contextLength: 9000,
          });
          assert(res.allowed === true, `${feature} + ${modelId} must succeed`);
          assert(res.creditsRequired === cost, `${feature} + ${modelId} expected ${cost} credits, got ${res.creditsRequired}`);
          await settleCreditReservation({
            reservationId: res.reservationId!,
            creditsUsed: res.creditsRequired,
            modelId: res.modelDef.id,
          });
          expectedTotalUsed += cost;
        }
      }

      const sub = await getUserSubscription(ultraUser);
      assert(sub.creditsUsed === expectedTotalUsed, `Expected total credits used ${expectedTotalUsed}, got ${sub.creditsUsed}`);

      const logsCreated = await prisma.aIUsageLog.findMany({ where: { userId: ultraUser } });
      assert(logsCreated.length === 0, `Expected 0 AIUsageLog rows, found ${logsCreated.length}`);

      const summaryRows = await prisma.aIUsageSummary.findMany({ where: { userId: ultraUser } });
      assert(summaryRows.length === 12, `Expected 12 AIUsageSummary buckets (4 features x 3 models), got ${summaryRows.length}`);
      const expectedFeatureKeys = ["SUMMARY", "QUIZ", "FLASHCARDS", "PLAN"];
      for (const fKey of expectedFeatureKeys) {
        for (const { modelId, cost } of modelExpectations) {
          const bucket = summaryRows.find((r: any) => r.feature === fKey && r.modelId === modelId);
          assert(Boolean(bucket), `Missing AIUsageSummary bucket (${fKey}, ${modelId})`);
          assert(bucket.creditsUsed === cost && bucket.requestCount === 1, `Bucket (${fKey}, ${modelId}) mismatch`);
        }
      }
    });

    // -------------------------------------------------------------
    // SCENARIO 11: Tier Access Enforcement (FREE / PRO / ULTRA)
    // -------------------------------------------------------------
    await runTest("11. Tier access enforcement blocks unauthorized models cleanly", async () => {
      const freeUser = createTestUserId("tier_free");
      const proUser = createTestUserId("tier_pro");
      const ultraUser = createTestUserId("tier_ultra");

      await setUserSubscriptionTier(freeUser, "FREE");
      await setUserSubscriptionTier(proUser, "PRO");
      await setUserSubscriptionTier(ultraUser, "ULTRA");

      // FREE: Fast allowed, Advance & Thinking blocked (including legacy IDs)
      assert((await validateAndReserveCredit(freeUser, "fast", null, "QUIZ")).allowed === true, "FREE must allow fast");
      const freeAdv = await validateAndReserveCredit(freeUser, "advance", null, "QUIZ");
      assert(freeAdv.allowed === false && freeAdv.errorCode === "UNAUTHORIZED_MODEL_TIER", "FREE must block advance");
      const freeLegacyAdv = await validateAndReserveCredit(freeUser, "smartstudy-advanced", null, "QUIZ");
      assert(freeLegacyAdv.allowed === false && freeLegacyAdv.errorCode === "UNAUTHORIZED_MODEL_TIER", "FREE must block legacy smartstudy-advanced");
      const freeThink = await validateAndReserveCredit(freeUser, "thinking", null, "QUIZ");
      assert(freeThink.allowed === false && freeThink.errorCode === "UNAUTHORIZED_MODEL_TIER", "FREE must block thinking");

      // PRO: Fast & Advance allowed, Thinking blocked
      assert((await validateAndReserveCredit(proUser, "fast", null, "QUIZ")).allowed === true, "PRO must allow fast");
      assert((await validateAndReserveCredit(proUser, "advance", null, "QUIZ")).allowed === true, "PRO must allow advance");
      const proThink = await validateAndReserveCredit(proUser, "thinking", null, "QUIZ");
      assert(proThink.allowed === false && proThink.errorCode === "UNAUTHORIZED_MODEL_TIER", "PRO must block thinking");
      const proLegacyThink = await validateAndReserveCredit(proUser, "smartstudy-reasoning", null, "QUIZ");
      assert(proLegacyThink.allowed === false && proLegacyThink.errorCode === "UNAUTHORIZED_MODEL_TIER", "PRO must block legacy smartstudy-reasoning");

      // ULTRA: All 3 allowed
      assert((await validateAndReserveCredit(ultraUser, "fast", null, "QUIZ")).allowed === true, "ULTRA must allow fast");
      assert((await validateAndReserveCredit(ultraUser, "advance", null, "QUIZ")).allowed === true, "ULTRA must allow advance");
      assert((await validateAndReserveCredit(ultraUser, "thinking", null, "QUIZ")).allowed === true, "ULTRA must allow thinking");
    });

    // -------------------------------------------------------------
    // SCENARIO 12: Clamped pendingCredits decrements never go negative
    // -------------------------------------------------------------
    await runTest("12. pendingCredits clamps at 0 on settle, release, and stale expiration even after counter reset", async () => {
      const clampUser = createTestUserId("clamp_pending");
      await setUserSubscriptionTier(clampUser, "PRO");

      // Reserve 4 credits, then simulate out-of-band counter reset to 1 before settle
      const r1 = await validateAndReserveCredit(clampUser, "advance", null, "QUIZ");
      assert(r1.allowed === true && Boolean(r1.reservationId), "Expected r1 reservation to succeed");
      await prisma.userSubscription.update({
        where: { userId: clampUser },
        data: { pendingCredits: 1 },
      });
      await settleCreditReservation({
        reservationId: r1.reservationId!,
        creditsUsed: 4,
        modelId: "advance",
      });
      const afterSettle = await prisma.userSubscription.findUnique({ where: { userId: clampUser } });
      assert(afterSettle.pendingCredits === 0, `Expected pendingCredits clamped at 0 after settle, got ${afterSettle.pendingCredits}`);

      // Reserve 4 credits, reset pendingCredits to 0 before release
      const r2 = await validateAndReserveCredit(clampUser, "advance", null, "FLASHCARDS");
      assert(r2.allowed === true && Boolean(r2.reservationId), "Expected r2 reservation to succeed");
      await prisma.userSubscription.update({
        where: { userId: clampUser },
        data: { pendingCredits: 0 },
      });
      await releaseCreditReservation({
        reservationId: r2.reservationId!,
        failureReason: "Simulated provider timeout",
      });
      const afterRelease = await prisma.userSubscription.findUnique({ where: { userId: clampUser } });
      assert(afterRelease.pendingCredits === 0, `Expected pendingCredits clamped at 0 after release, got ${afterRelease.pendingCredits}`);

      // Reserve 4 credits, backdate createdAt (>24h), reset pendingCredits to 1 before watchdog expiration
      const past = new Date(Date.now() - 25 * 60 * 60 * 1000);
      const r3 = await validateAndReserveCredit(clampUser, "advance", null, "NOTES");
      assert(r3.allowed === true && Boolean(r3.reservationId), "Expected r3 reservation to succeed");
      await prisma.aICreditReservation.update({
        where: { id: r3.reservationId! },
        data: { createdAt: past },
      });
      await prisma.userSubscription.update({
        where: { userId: clampUser },
        data: { pendingCredits: 1 },
      });
      await reconcileStaleReservations({ now: new Date() });
      const afterExpire = await prisma.userSubscription.findUnique({ where: { userId: clampUser } });
      assert(afterExpire.pendingCredits === 0, `Expected pendingCredits clamped at 0 after watchdog expiry, got ${afterExpire.pendingCredits}`);
    });

    // -------------------------------------------------------------
    // SCENARIO 13: Two-bucket monthly + extra credit accounting (FIN-01)
    // -------------------------------------------------------------
    await runTest("13. Two-bucket credits burn monthly first, extra permanently, and preserve remaining extra on renewal", async () => {
      const twoBucketUser = createTestUserId("fin01_two_bucket");
      const t0 = new Date("2026-03-01T10:00:00.000Z");

      await setUserSubscriptionTier(twoBucketUser, "FREE", { now: t0 });
      await prisma.userSubscription.update({
        where: { userId: twoBucketUser },
        data: { extraCredits: 50 },
      });

      // Start: 10 monthly + 50 extra = 60
      const startSub = await getUserSubscription(twoBucketUser, null, { now: t0 });
      assert(startSub.creditsRemaining === 60, `Expected 60 start credits, got ${startSub.creditsRemaining}`);

      // Spend 10 monthly credits (4 + 4 + 2 on Tutor fast)
      for (const depth of ["advanced", "advanced", "intermediate"] as const) {
        const res = await validateAndReserveCredit(twoBucketUser, "fast", null, "TUTOR", {
          now: t0,
          explanationDepth: depth,
        });
        assert(res.allowed === true && Boolean(res.reservationId), `Monthly spend (${depth}) must succeed`);
        const settled = await settleCreditReservation({
          reservationId: res.reservationId!,
          creditsUsed: res.creditsRequired,
          modelId: "fast",
          options: { now: t0 },
        });
        assert(settled.success === true, "Monthly settle must succeed");
        assert(settled.extraCreditsUsed === 0, `Expected 0 extra used, got ${settled.extraCreditsUsed}`);
      }

      // Now burn 33 of 50 extra credits (8 x 4 + 1 x 1)
      for (const depth of [
        "advanced", "advanced", "advanced", "advanced",
        "advanced", "advanced", "advanced", "advanced",
        "beginner",
      ] as const) {
        const res = await validateAndReserveCredit(twoBucketUser, "fast", null, "TUTOR", {
          now: t0,
          explanationDepth: depth,
        });
        assert(res.allowed === true && Boolean(res.reservationId), `Extra spend (${depth}) must succeed`);
        const settled = await settleCreditReservation({
          reservationId: res.reservationId!,
          creditsUsed: res.creditsRequired,
          modelId: "fast",
          options: { now: t0 },
        });
        assert(settled.success === true, "Extra settle must succeed");
        assert(settled.monthlyCreditsUsed === 0, `Expected 0 monthly used after monthly exhausted, got ${settled.monthlyCreditsUsed}`);
        assert(settled.extraCreditsUsed === res.creditsRequired, "Overflow must come from extraCredits");
      }

      const afterSpend = await getUserSubscription(twoBucketUser, null, { now: t0 });
      assert(afterSpend.extraCredits === 17, `Expected 17 extraCredits remaining, got ${afterSpend.extraCredits}`);
      assert(afterSpend.creditsUsed === 10, `Expected 10 monthly creditsUsed, got ${afterSpend.creditsUsed}`);
      assert(afterSpend.creditsRemaining === 17, `Expected 17 total remaining, got ${afterSpend.creditsRemaining}`);

      // Renewal past 1 calendar month: monthly resets to 10, extra stays 17 => 27 (NOT 60!)
      const tRenewal = new Date("2026-04-05T10:00:00.000Z");
      const afterRenewal = await getUserSubscription(twoBucketUser, null, { now: tRenewal });
      assert(afterRenewal.creditsUsed === 0, `Expected 0 creditsUsed after renewal, got ${afterRenewal.creditsUsed}`);
      assert(afterRenewal.extraCredits === 17, `Expected 17 extraCredits preserved after renewal, got ${afterRenewal.extraCredits}`);
      assert(afterRenewal.creditsRemaining === 27, `Expected 27 creditsRemaining (10 + 17), got ${afterRenewal.creditsRemaining}`);
    });

    console.log("\n=======================================================");
    console.log("ALL 13 CONCURRENCY & INTEGRITY TEST SCENARIOS PASSED!");
    console.log("=======================================================");
  } finally {
    await cleanupTestData();
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("TEST_SUITE_ABORTED_WITH_ERROR:", err);
  process.exitCode = 1;
});
