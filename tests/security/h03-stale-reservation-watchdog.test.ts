import { enforceSafeTestDatabase } from "../helpers/test-db-guard";
import { prisma } from "../../lib/prisma";
import { reconcileStaleReservations, validateAndReserveCredit, settleCreditReservation, releaseCreditReservation } from "../../lib/ai/credit-engine";
import { getUserSubscription, setUserSubscriptionTier } from "../../lib/ai/subscription-engine";
import { SUBSCRIPTION_ENTITLEMENTS } from "../../packages/shared/types/ai-models";

const PRO_MONTHLY_CREDITS = SUBSCRIPTION_ENTITLEMENTS.PRO.monthlyCredits;
const EXPIRED_FAILURE_REASON = "Reservation expired after timeout window";

interface TestContext {
  userIds: string[];
  reservationIds: string[];
}
const context: TestContext = { userIds: [], reservationIds: [] };

function createTestUserId(prefix: string): string {
  const id = `test_h03_${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  context.userIds.push(id);
  return id;
}

async function cleanupTestData() {
  if (context.reservationIds.length > 0) {
    await prisma.aIUsageLog.deleteMany({ where: { reservationId: { in: context.reservationIds } } });
    await prisma.aICreditReservation.deleteMany({ where: { id: { in: context.reservationIds } } });
  }
  if (context.userIds.length > 0) {
    await prisma.aIUsageSummary.deleteMany({ where: { userId: { in: context.userIds } } });
    await prisma.userSubscription.deleteMany({ where: { userId: { in: context.userIds } } });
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
  if (!condition) throw new Error(`Assertion failed: ${message}`);
}

async function forceReservationDate(resId: string, backDateMs: number) {
  const d = new Date(Date.now() - backDateMs);
  await prisma.aICreditReservation.update({
    where: { id: resId },
    data: { createdAt: d },
  });
}

async function main() {
  console.log("=== STARTING H-03 STALE RESERVATION WATCHDOG TEST SUITE ===\n");
  enforceSafeTestDatabase("h03-stale-reservation-watchdog");

  try {
    // 1. stale reservation gets reclaimed
    await runTest("1. Stale reservation gets reclaimed safely", async () => {
      const userId = createTestUserId("reclaim");
      await setUserSubscriptionTier(userId, "PRO");
      const res = await validateAndReserveCredit(userId, "advance");
      context.reservationIds.push(res.reservationId!);

      await forceReservationDate(res.reservationId!, 25 * 60 * 60 * 1000); // 25 hours ago

      const result = await reconcileStaleReservations();
      assert(result.expired >= 1, "Expected at least 1 expired reservation");

      const sub = await getUserSubscription(userId);
      assert(sub.pendingCredits === 0, "Pending credits should return to 0");
      assert(
        sub.creditsRemaining === PRO_MONTHLY_CREDITS,
        `Should have ${PRO_MONTHLY_CREDITS} credits remaining, got ${sub.creditsRemaining}`
      );

      const dbRes = await prisma.aICreditReservation.findUnique({ where: { id: res.reservationId } });
      assert(dbRes?.status === "EXPIRED", "Reservation should be EXPIRED");
      assert(
        dbRes?.failureReason === EXPIRED_FAILURE_REASON,
        `Expected failureReason '${EXPIRED_FAILURE_REASON}', got '${dbRes?.failureReason}'`
      );
      assert(
        Boolean(dbRes?.updatedAt && dbRes.updatedAt >= dbRes.createdAt),
        "Reservation updatedAt timestamp must be populated and >= createdAt"
      );

      // Expiration intentionally does not write per-event AIUsageLog or bill AIUsageSummary
      const usage = await prisma.aIUsageLog.findUnique({ where: { reservationId: res.reservationId! } });
      assert(usage === null, "Expired reservation must not write AIUsageLog");
      const summaryCount = await prisma.aIUsageSummary.count({ where: { userId } });
      assert(summaryCount === 0, `Expired reservation must not record AIUsageSummary, got ${summaryCount}`);
    });

    // 2. fresh reservation is untouched
    await runTest("2. Fresh reservation is untouched", async () => {
      const userId = createTestUserId("fresh");
      await setUserSubscriptionTier(userId, "PRO");
      const res = await validateAndReserveCredit(userId, "advance");
      context.reservationIds.push(res.reservationId!);

      const result = await reconcileStaleReservations();
      assert(result.markedStale === 0 && result.expired === 0, "Should not modify fresh reservations");

      const dbRes = await prisma.aICreditReservation.findUnique({ where: { id: res.reservationId } });
      assert(dbRes?.status === "PENDING", "Reservation should remain PENDING");
    });

    // 3. already-settled reservation is untouched
    await runTest("3. Already-settled reservation is untouched", async () => {
      const userId = createTestUserId("settled");
      await setUserSubscriptionTier(userId, "PRO");
      const res = await validateAndReserveCredit(userId, "advance");
      context.reservationIds.push(res.reservationId!);
      await settleCreditReservation({ reservationId: res.reservationId! });

      await forceReservationDate(res.reservationId!, 25 * 60 * 60 * 1000); // 25 hr ago
      await reconcileStaleReservations();

      const dbRes = await prisma.aICreditReservation.findUnique({ where: { id: res.reservationId } });
      assert(dbRes?.status === "SETTLED", "Reservation should remain SETTLED");
    });

    // 4. already-released reservation is untouched
    await runTest("4. Already-released reservation is untouched", async () => {
      const userId = createTestUserId("released");
      await setUserSubscriptionTier(userId, "PRO");
      const res = await validateAndReserveCredit(userId, "advance");
      context.reservationIds.push(res.reservationId!);
      await releaseCreditReservation({ reservationId: res.reservationId! });

      await forceReservationDate(res.reservationId!, 25 * 60 * 60 * 1000); // 25 hr ago
      await reconcileStaleReservations();

      const dbRes = await prisma.aICreditReservation.findUnique({ where: { id: res.reservationId } });
      assert(dbRes?.status === "RELEASED", "Reservation should remain RELEASED");
    });

    // 5. two concurrent watchdog runs cannot reclaim the same reservation twice
    await runTest("5. Concurrent watchdogs strictly process exactly once", async () => {
      const userId = createTestUserId("concurrent");
      await setUserSubscriptionTier(userId, "PRO");

      // Make 3 reservations and expire all of them
      const resA = await validateAndReserveCredit(userId, "advance");
      const resB = await validateAndReserveCredit(userId, "advance");
      const resC = await validateAndReserveCredit(userId, "advance");
      context.reservationIds.push(resA.reservationId!, resB.reservationId!, resC.reservationId!);

      const t25 = 25 * 60 * 60 * 1000;
      await forceReservationDate(resA.reservationId!, t25);
      await forceReservationDate(resB.reservationId!, t25);
      await forceReservationDate(resC.reservationId!, t25);

      const [run1, run2, run3] = await Promise.all([
        reconcileStaleReservations({ batchSize: 5 }),
        reconcileStaleReservations({ batchSize: 5 }),
        reconcileStaleReservations({ batchSize: 5 }),
      ]);

      const totalExpired = run1.expired + run2.expired + run3.expired;
      assert(totalExpired >= 3, `Expected at least 3 exact expirations across all runs`);

      const dbRes = await prisma.aICreditReservation.findMany({
        where: { id: { in: [resA.reservationId!, resB.reservationId!, resC.reservationId!] } }
      });
      assert(
        dbRes.every(
          (r) =>
            r.status === "EXPIRED" &&
            r.failureReason === EXPIRED_FAILURE_REASON &&
            r.updatedAt >= r.createdAt
        ),
        "All three should be EXPIRED with failureReason and valid timestamps"
      );

      const usageCount = await prisma.aIUsageLog.count({
        where: { reservationId: { in: [resA.reservationId!, resB.reservationId!, resC.reservationId!] } }
      });
      assert(usageCount === 0, `Expected 0 AIUsageLog rows on expiration, got ${usageCount}`);

      const summaryCount = await prisma.aIUsageSummary.count({ where: { userId } });
      assert(summaryCount === 0, `Expected 0 AIUsageSummary rows on expiration, got ${summaryCount}`);

      const sub = await getUserSubscription(userId);
      assert(sub.pendingCredits === 0, "No pending credits left");
      assert(
        sub.creditsRemaining === PRO_MONTHLY_CREDITS,
        `Expected ${PRO_MONTHLY_CREDITS} credits remaining, got ${sub.creditsRemaining}`
      );
    });

    // 6. failed cleanup does not inflate credits
    await runTest("6. Failed transaction does not double-release credits", async () => {
      const userId = createTestUserId("failtx");
      await setUserSubscriptionTier(userId, "PRO");
      const res = await validateAndReserveCredit(userId, "advance");
      context.reservationIds.push(res.reservationId!);

      await forceReservationDate(res.reservationId!, 25 * 60 * 60 * 1000); // 25 hours

      let threw = false;
      try {
        await reconcileStaleReservations({
          tx: {
            ...prisma,
            aICreditReservation: {
              ...prisma.aICreditReservation,
              updateMany: async (args: any) => {
                if (args.data.status === "EXPIRED") {
                  throw new Error("Simulated updateMany crash");
                }
                return prisma.aICreditReservation.updateMany(args);
              }
            }
          } as any
        });
      } catch (err: any) {
        if (err.message.includes("Simulated updateMany crash")) threw = true;
      }
      assert(threw, "Expected fake crash");

      const dbRes = await prisma.aICreditReservation.findUnique({ where: { id: res.reservationId } });
      assert(dbRes?.status === "PENDING" || dbRes?.status === "STALE_UNKNOWN", "Reservation did not expire");

      const sub = await getUserSubscription(userId);
      assert(
        sub.pendingCredits === res.creditsRequired,
        `Credits are still pending, got ${sub.pendingCredits} instead of ${res.creditsRequired}`
      );
    });

    // 7. watchdog can safely be retried
    await runTest("7. Watchdog is strictly idempotent (safe to retry)", async () => {
      const userId = createTestUserId("retry");
      await setUserSubscriptionTier(userId, "PRO");
      const res = await validateAndReserveCredit(userId, "advance");
      context.reservationIds.push(res.reservationId!);

      await forceReservationDate(res.reservationId!, 25 * 60 * 60 * 1000); // 25 hr ago

      // Run it successfully once
      const run1 = await reconcileStaleReservations();
      // Run it again immediately
      await reconcileStaleReservations();

      assert(run1.expired >= 1, "First run caught it");

      const sub = await getUserSubscription(userId);
      assert(sub.pendingCredits === 0, "Pending credits is 0");
    });

    // 8. bounded batch behavior
    await runTest("8. Batching correctly bounds execution limits", async () => {
      const userId = createTestUserId("batch");
      await setUserSubscriptionTier(userId, "PRO");

      // Create 6 reservations using canonical fast model (2 credits each by default)
      for (let i = 0; i < 6; i++) {
        const res = await validateAndReserveCredit(userId, "fast");
        context.reservationIds.push(res.reservationId!);
        await forceReservationDate(res.reservationId!, 25 * 60 * 60 * 1000);
      }

      // We had 12 pending.
      // Reconcile with batch limit 3
      const run1 = await reconcileStaleReservations({ batchSize: 3 });

      // Look at pending credits left
      const sub = await getUserSubscription(userId);

      assert(run1.expired === 3, `Expected exactly 3 to complete in the bounded batch run1, got ${run1.expired}`);
      assert(sub.pendingCredits > 0, "Should still have some pending left");

      // Reconcile remaining
      const run2 = await reconcileStaleReservations({ batchSize: 100 });
      assert(run2.expired >= 3, `Should clean up the rest, got ${run2.expired}`);

      const subFinal = await getUserSubscription(userId);
      assert(subFinal.pendingCredits === 0, "Pending credits returned to 0");
    });

    console.log("\n=== ALL H-03 STALE RESERVATION TESTS PASSED! ===");

  } finally {
    await cleanupTestData();
    await prisma.$disconnect();
  }
}

main().catch(err => {
  console.error("Test execution failed:", err);
  process.exit(1);
});
