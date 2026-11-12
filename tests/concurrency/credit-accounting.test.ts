import { enforceSafeTestDatabase } from "../helpers/test-db-guard";
import { prisma } from "../../lib/prisma";
import {
  validateAndReserveCredit,
  settleCreditReservation,
  releaseCreditReservation,
  reconcilePendingCredits,
  reconcileStaleReservations,
} from "../../lib/ai/credit-engine";
import {
  getUserSubscription,
  setUserSubscriptionTier,
  addPurchasedCredits,
} from "../../lib/ai/subscription-engine";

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

  console.log(`\nCleaning up test data for ${context.userIds.length} test users...`);
  try {
    await prisma.aIUsageLog.deleteMany({
      where: { userId: { in: context.userIds } },
    });
    await prisma.aICreditReservation.deleteMany({
      where: { userId: { in: context.userIds } },
    });
    await prisma.userSubscription.deleteMany({
      where: { userId: { in: context.userIds } },
    });
    console.log("Cleanup completed successfully.");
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
  enforceSafeTestDatabase("credit-accounting");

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

      // Fire 2 concurrent reservations for 1 credit each
      const [res1, res2] = await Promise.all([
        validateAndReserveCredit(userId, "smartstudy-fast"),
        validateAndReserveCredit(userId, "smartstudy-fast"),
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
        validateAndReserveCredit(userId, "smartstudy-fast")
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
      assert(finalSub.creditsRemaining === 0, `Expected creditsRemaining = 0, got ${finalSub.creditsRemaining}`);
      assert(finalSub.creditsUsed === 3, `Expected creditsUsed = 3, got ${finalSub.creditsUsed}`);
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

      // Model with cost 2 (smartstudy-gemini)
      const reserveResult = await validateAndReserveCredit(userId, "smartstudy-gemini");
      assert(reserveResult.allowed === true, "Expected 2-credit reservation to succeed");
      assert(reserveResult.modelDef.creditCost === 2, "Expected creditCost 2");

      const subMid = await getUserSubscription(userId);
      assert(subMid.pendingCredits === 2, `Expected pendingCredits = 2, got ${subMid.pendingCredits}`);
      assert(subMid.creditsRemaining === 0, `Expected creditsRemaining = 0, got ${subMid.creditsRemaining}`);

      // Next reservation for 1 credit must fail immediately
      const nextReserve = await validateAndReserveCredit(userId, "smartstudy-fast");
      assert(nextReserve.allowed === false, "Expected next reservation to be rejected");
      assert(nextReserve.errorCode === "INSUFFICIENT_CREDITS", `Expected INSUFFICIENT_CREDITS, got ${nextReserve.errorCode}`);

      // Settle the reservation
      const settleResult = await settleCreditReservation({ reservationId: reserveResult.reservationId! });
      assert(settleResult.success === true, "Expected settle to succeed");

      const subFinal = await getUserSubscription(userId);
      assert(subFinal.pendingCredits === 0, `Expected pendingCredits = 0, got ${subFinal.pendingCredits}`);
      assert(subFinal.creditsUsed === 2, `Expected creditsUsed = 2, got ${subFinal.creditsUsed}`);
      assert(subFinal.creditsRemaining === 0, `Expected creditsRemaining = 0, got ${subFinal.creditsRemaining}`);
    });

    // -------------------------------------------------------------
    // SCENARIO 4: Duplicate settlement idempotency
    // -------------------------------------------------------------
    await runTest("4. Duplicate settlement idempotency & single usage log guarantee", async () => {
      const userId = createTestUserId("dup_settle");
      await setUserSubscriptionTier(userId, "FREE");

      const reserveResult = await validateAndReserveCredit(userId, "smartstudy-fast");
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

      // Verify DB state: exactly 1 usage log linked to this reservationId
      const usageLogs = await prisma.aIUsageLog.findMany({
        where: { reservationId },
      });
      assert(usageLogs.length === 1, `Expected exactly 1 AIUsageLog, found ${usageLogs.length}`);
      assert(usageLogs[0].status === "SUCCESS", `Expected SUCCESS status, got ${usageLogs[0].status}`);
    });

    // -------------------------------------------------------------
    // SCENARIO 5: Duplicate release idempotency
    // -------------------------------------------------------------
    await runTest("5. Duplicate release idempotency & single pending decrement", async () => {
      const userId = createTestUserId("dup_release");
      await setUserSubscriptionTier(userId, "FREE");

      const subBefore = await getUserSubscription(userId);
      const initialRemaining = subBefore.creditsRemaining;

      const reserveResult = await validateAndReserveCredit(userId, "smartstudy-fast");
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
    });

    // -------------------------------------------------------------
    // SCENARIO 6: Settlement racing Release
    // -------------------------------------------------------------
    await runTest("6. Settlement racing release (cannot release settled / cannot settle released)", async () => {
      const userId = createTestUserId("race_settle_rel");
      await setUserSubscriptionTier(userId, "FREE");

      // Part A: Settle first, then attempt release
      const resA = await validateAndReserveCredit(userId, "smartstudy-fast");
      assert(resA.allowed === true, "resA allowed");
      await settleCreditReservation({ reservationId: resA.reservationId! });

      const releaseAttempt = await releaseCreditReservation({ reservationId: resA.reservationId! });
      assert(releaseAttempt.success === false, "Release must fail on settled reservation");
      assert(releaseAttempt.alreadySettled === true, "Must flag alreadySettled");

      // Part B: Release first, then attempt settle
      const resB = await validateAndReserveCredit(userId, "smartstudy-fast");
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
        data: { renewsAt: renewsAt1, monthlyCredits: 100 },
      });

      // Create reservation at T0 in Cycle 1
      const reserveResult = await validateAndReserveCredit(userId, "smartstudy-fast", null, "TUTOR", { now: t0 });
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
      assert(subInNewCycle.creditsRemaining === 99, `creditsRemaining must be 99 in new cycle, got ${subInNewCycle.creditsRemaining}`);

      // Settle the reservation created in Cycle 1
      const settleResult = await settleCreditReservation({ reservationId, options: { now: t1 } });
      assert(settleResult.success === true, "Settlement must succeed");

      // Re-check entitlement in Cycle 2
      const subAfterSettle = await getUserSubscription(userId, null, { now: t1 });
      assert(subAfterSettle.pendingCredits === 0, `pendingCredits must be 0 after settle, got ${subAfterSettle.pendingCredits}`);
      // Since the reservation was from Cycle 1, its committed usage belongs to Cycle 1
      // and does NOT deduct from Cycle 2's monthly quota!
      assert(subAfterSettle.creditsUsed === 0, `Cycle 2 creditsUsed must be 0, got ${subAfterSettle.creditsUsed}`);
      assert(subAfterSettle.creditsRemaining === 100, `Cycle 2 creditsRemaining must be 100, got ${subAfterSettle.creditsRemaining}`);

      // Verify Cycle 1 usage reflects 1 credit used
      const cycle1Usage = await prisma.aIUsageLog.aggregate({
        where: {
          userId,
          status: "SUCCESS",
          reservation: {
            billingCycleStart: cycle1Start,
            billingCycleEnd: cycle1End,
          },
        },
        _sum: { creditsUsed: true },
      });
      assert(cycle1Usage._sum.creditsUsed === 1, `Cycle 1 usage must be 1, got ${cycle1Usage._sum.creditsUsed}`);
    });

    // -------------------------------------------------------------
    // SCENARIO 8: Stale/Crash recovery watchdog
    // -------------------------------------------------------------
    await runTest("8. Stale/Crash recovery watchdog (PENDING -> STALE_UNKNOWN -> EXPIRED)", async () => {
      const userId = createTestUserId("stale_recovery");
      const t0 = new Date("2026-03-01T10:00:00.000Z");

      await setUserSubscriptionTier(userId, "FREE", { now: t0 });

      // Create reservation and backdate createdAt to T0 so watchdog time queries work
      const reserveResult = await validateAndReserveCredit(userId, "smartstudy-fast", null, "TUTOR", { now: t0 });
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
      assert(subAtT1.creditsRemaining === 99, `creditsRemaining must still be 99, got ${subAtT1.creditsRemaining}`);

      // Step B: Advance clock by 25 hours (T2 = T0 + 25h)
      const t2 = new Date(t0.getTime() + 25 * 60 * 60 * 1000);
      const watchdog2 = await reconcileStaleReservations({ now: t2 });
      assert(watchdog2.expired >= 1, `Expected at least 1 expired, got ${watchdog2.expired}`);

      const resAfterT2 = await prisma.aICreditReservation.findUnique({ where: { id: reservationId } });
      assert(resAfterT2?.status === "EXPIRED", `Expected status EXPIRED, got ${resAfterT2?.status}`);

      // User entitlement now has 0 pendingCredits and creditsRemaining is restored
      const subAtT2 = await getUserSubscription(userId, null, { now: t2 });
      assert(subAtT2.pendingCredits === 0, `pendingCredits must be 0 after expiry, got ${subAtT2.pendingCredits}`);
      assert(subAtT2.creditsRemaining === 100, `creditsRemaining must be 100 after expiry, got ${subAtT2.creditsRemaining}`);

      // Reconcile counter check
      const reconciled = await reconcilePendingCredits(userId);
      assert(reconciled === 0, `reconciled pending sum must be 0, got ${reconciled}`);
    });

    console.log("\n=======================================================");
    console.log("ALL 8 CONCURRENCY & INTEGRITY TEST SCENARIOS PASSED!");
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
