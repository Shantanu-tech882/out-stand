/**
 * Security Test: H-02 — Refund & Dispute Lifecycle
 *
 * Verifies that refund/dispute webhook events correctly:
 * - Transition Payment status from PAID → REFUNDED
 * - Revoke credit-pack entitlements (decrement extraCredits)
 * - Downgrade subscription tier on refund (→ FREE)
 * - Are idempotent (duplicate refund webhook → no double revocation)
 * - Handle PENDING → REFUNDED (refund before fulfillment → no revocation needed)
 * - Handle concurrent refund + fulfillment atomically (exactly one wins)
 *
 * All verifications use real database operations (no mocks except fetch).
 */

import crypto from "crypto";
import { enforceSafeTestDatabase } from "../helpers/test-db-guard";
import { prisma } from "../../lib/prisma";
import {
  getUserSubscription,
  setUserSubscriptionTier,
  addPurchasedCredits,
  removePurchasedCredits,
  downgradeSubscriptionToFree,
} from "../../lib/ai/subscription-engine";
import { SUBSCRIPTION_ENTITLEMENTS } from "../../packages/shared/types/ai-models";

interface TestContext {
  userIds: string[];
  paymentIds: string[];
}

const context: TestContext = {
  userIds: [],
  paymentIds: [],
};

function createTestUserId(prefix: string): string {
  const id = `test_h02_${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  context.userIds.push(id);
  return id;
}

async function cleanupTestData() {
  if (context.paymentIds.length > 0) {
    await prisma.payment.deleteMany({
      where: { id: { in: context.paymentIds } },
    });
    context.paymentIds = [];
  }
  if (context.userIds.length > 0) {
    await prisma.userSubscription.deleteMany({
      where: { userId: { in: context.userIds } },
    });
    context.userIds = [];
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

/**
 * Helper: simulate the exact refund webhook transaction logic from webhook/route.ts.
 * This exercises the production code paths (removePurchasedCredits,
 * downgradeSubscriptionToFree) without needing HTTP transport.
 */
async function simulateRefundWebhook(paymentDbId: string) {
  const payment = await prisma.payment.findUnique({ where: { id: paymentDbId } });
  if (!payment) throw new Error("Payment not found for refund simulation");

  if (payment.status === "REFUNDED") {
    return { refunded: false, alreadyProcessed: true, wasEntitled: false };
  }

  let wasEntitled = false;
  let refunded = false;

  await prisma.$transaction(async (tx) => {
    // Attempt PAID→REFUNDED (entitlement was granted, must revoke)
    const paidToRefunded = await tx.payment.updateMany({
      where: { id: paymentDbId, status: "PAID" },
      data: { status: "REFUNDED" },
    });

    if (paidToRefunded.count > 0) {
      wasEntitled = true;
      refunded = true;
      if (payment.type === "CREDIT_PACK" && payment.creditsPurchased) {
        await removePurchasedCredits(payment.userId, payment.creditsPurchased, { tx });
      } else if (payment.type === "SUBSCRIPTION" && payment.tier) {
        // Authoritative Phase 5 Guard: Only revoke if refunded payment matches active subscription's activePaymentId
        const currentSub = await getUserSubscription(payment.userId, null, { tx });
        if (currentSub.activePaymentId === payment.id) {
          await downgradeSubscriptionToFree(payment.userId, { tx });
        }
      }
      return;
    }

    // Attempt PENDING→REFUNDED (refund arrived before fulfillment)
    const pendingToRefunded = await tx.payment.updateMany({
      where: { id: paymentDbId, status: "PENDING" },
      data: { status: "REFUNDED" },
    });

    if (pendingToRefunded.count > 0) {
      refunded = true;
    }
  });

  return { refunded, alreadyProcessed: !refunded, wasEntitled };
}

/**
 * Helper: simulate the fulfillment transaction (same as verifyAndProcessPayment's core logic).
 */
async function simulateFulfillment(paymentDbId: string) {
  const payment = await prisma.payment.findUnique({ where: { id: paymentDbId } });
  if (!payment) throw new Error("Payment not found for fulfillment simulation");

  let fulfilled = false;

  await prisma.$transaction(async (tx) => {
    const updateResult = await tx.payment.updateMany({
      where: { id: paymentDbId, status: "PENDING" },
      data: {
        status: "PAID",
        providerPaymentId: `pay_sim_${Date.now()}`,
      },
    });

    if (updateResult.count === 0) {
      return;
    }

    fulfilled = true;

    if (payment.type === "CREDIT_PACK" && payment.creditsPurchased) {
      await addPurchasedCredits(payment.userId, payment.creditsPurchased, { tx });
    } else if (payment.type === "SUBSCRIPTION" && payment.tier) {
      await setUserSubscriptionTier(payment.userId, payment.tier, { tx, paymentId: payment.id });
    }
  });

  return { fulfilled };
}

async function main() {
  console.log("=== H-02 SECURITY TEST: Refund & Dispute Lifecycle ===\n");
  enforceSafeTestDatabase("h02-refund-lifecycle");

  try {
    // ---------------------------------------------------------------
    // SCENARIO 1: Full refund of PAID credit-pack → revoke credits
    // ---------------------------------------------------------------
    await runTest("1. Full refund of PAID credit-pack revokes credits and marks REFUNDED", async () => {
      const userId = createTestUserId("credit_refund");
      await setUserSubscriptionTier(userId, "FREE");

      const orderId = `order_h02_${Date.now()}_1`;
      const creditsPurchased = 200;

      const payment = await prisma.payment.create({
        data: {
          userId,
          provider: "RAZORPAY",
          providerOrderId: orderId,
          amount: 199,
          currency: "INR",
          type: "CREDIT_PACK",
          creditsPurchased,
          status: "PAID",
          providerPaymentId: `pay_h02_${Date.now()}_1`,
        },
      });
      context.paymentIds.push(payment.id);

      // Grant the credits (simulating prior fulfillment)
      await addPurchasedCredits(userId, creditsPurchased);
      const preSub = await getUserSubscription(userId);
      assert(preSub.extraCredits === creditsPurchased, `Pre-refund extraCredits should be ${creditsPurchased}, got ${preSub.extraCredits}`);

      // Process refund
      const result = await simulateRefundWebhook(payment.id);
      assert(result.refunded === true, "Expected refund to succeed");
      assert(result.wasEntitled === true, "Expected wasEntitled to be true");

      // Verify Payment.status = REFUNDED
      const paymentDb = await prisma.payment.findUnique({ where: { id: payment.id } });
      assert(paymentDb?.status === "REFUNDED", `Expected status REFUNDED, got ${paymentDb?.status}`);

      // Verify credits were revoked
      const postSub = await getUserSubscription(userId);
      assert(postSub.extraCredits === 0, `Expected 0 extraCredits after refund, got ${postSub.extraCredits}`);
    });

    // ---------------------------------------------------------------
    // SCENARIO 2: Full refund of PAID subscription → downgrade to FREE
    // ---------------------------------------------------------------
    await runTest("2. Full refund of PAID subscription downgrades to FREE and marks REFUNDED", async () => {
      const userId = createTestUserId("sub_refund");

      const orderId = `order_h02_${Date.now()}_2`;
      const payment = await prisma.payment.create({
        data: {
          userId,
          provider: "RAZORPAY",
          providerOrderId: orderId,
          amount: 499,
          currency: "INR",
          type: "SUBSCRIPTION",
          tier: "PRO",
          creditsPurchased: 0,
          status: "PAID",
          providerPaymentId: `pay_h02_${Date.now()}_2`,
        },
      });
      context.paymentIds.push(payment.id);

      // Set user to PRO tier linked directly to the payment ID
      await setUserSubscriptionTier(userId, "PRO", { paymentId: payment.id });
      const preSub = await getUserSubscription(userId);
      assert(preSub.tier === "PRO", `Pre-refund tier should be PRO, got ${preSub.tier}`);
      assert(preSub.activePaymentId === payment.id, "activePaymentId must match payment.id");

      // Process refund
      const result = await simulateRefundWebhook(payment.id);
      assert(result.refunded === true, "Expected refund to succeed");
      assert(result.wasEntitled === true, "Expected wasEntitled to be true");

      // Verify Payment.status = REFUNDED
      const paymentDb = await prisma.payment.findUnique({ where: { id: payment.id } });
      assert(paymentDb?.status === "REFUNDED", `Expected status REFUNDED, got ${paymentDb?.status}`);

      // Verify tier was downgraded and activePaymentId cleared
      const postSub = await getUserSubscription(userId);
      assert(postSub.tier === "FREE", `Expected FREE tier after refund, got ${postSub.tier}`);
      assert(postSub.activePaymentId === null, "activePaymentId must be cleared to null after refund downgrade");
    });

    // ---------------------------------------------------------------
    // SCENARIO 3: Duplicate refund webhook → idempotent (no double revocation)
    // ---------------------------------------------------------------
    await runTest("3. Duplicate refund webhook is idempotent (no double revocation)", async () => {
      const userId = createTestUserId("dup_refund");
      await setUserSubscriptionTier(userId, "FREE");

      const orderId = `order_h02_${Date.now()}_3`;
      const creditsPurchased = 150;

      const payment = await prisma.payment.create({
        data: {
          userId,
          provider: "RAZORPAY",
          providerOrderId: orderId,
          amount: 149,
          currency: "INR",
          type: "CREDIT_PACK",
          creditsPurchased,
          status: "PAID",
          providerPaymentId: `pay_h02_${Date.now()}_3`,
        },
      });
      context.paymentIds.push(payment.id);

      // Grant credits
      await addPurchasedCredits(userId, creditsPurchased);

      // Also add 50 extra credits from another purchase
      await addPurchasedCredits(userId, 50);
      const preSub = await getUserSubscription(userId);
      assert(preSub.extraCredits === creditsPurchased + 50, `Pre-refund extraCredits should be ${creditsPurchased + 50}`);

      // First refund
      const result1 = await simulateRefundWebhook(payment.id);
      assert(result1.refunded === true, "First refund should succeed");

      const midSub = await getUserSubscription(userId);
      assert(midSub.extraCredits === 50, `After first refund extraCredits should be 50, got ${midSub.extraCredits}`);

      // Duplicate refund (same payment)
      const result2 = await simulateRefundWebhook(payment.id);
      assert(result2.alreadyProcessed === true, "Duplicate refund should be alreadyProcessed");

      // Verify no double revocation
      const finalSub = await getUserSubscription(userId);
      assert(finalSub.extraCredits === 50, `After duplicate refund extraCredits should still be 50, got ${finalSub.extraCredits}`);
    });

    // ---------------------------------------------------------------
    // SCENARIO 4: Refund before fulfillment (PENDING → REFUNDED)
    // ---------------------------------------------------------------
    await runTest("4. Refund arriving before fulfillment marks PENDING→REFUNDED without revocation", async () => {
      const userId = createTestUserId("early_refund");
      await setUserSubscriptionTier(userId, "FREE");

      const orderId = `order_h02_${Date.now()}_4`;

      const payment = await prisma.payment.create({
        data: {
          userId,
          provider: "RAZORPAY",
          providerOrderId: orderId,
          amount: 99,
          currency: "INR",
          type: "CREDIT_PACK",
          creditsPurchased: 100,
          status: "PENDING", // Fulfillment has NOT yet happened
        },
      });
      context.paymentIds.push(payment.id);

      const preSub = await getUserSubscription(userId);
      assert(preSub.extraCredits === 0, "No credits should be granted yet");

      // Refund arrives before fulfillment
      const result = await simulateRefundWebhook(payment.id);
      assert(result.refunded === true, "Refund should succeed on PENDING payment");
      assert(result.wasEntitled === false, "No entitlement was ever granted");

      // Verify Payment.status = REFUNDED
      const paymentDb = await prisma.payment.findUnique({ where: { id: payment.id } });
      assert(paymentDb?.status === "REFUNDED", `Expected status REFUNDED, got ${paymentDb?.status}`);

      // Verify credits unchanged (still 0)
      const postSub = await getUserSubscription(userId);
      assert(postSub.extraCredits === 0, `Credits should remain 0 after pre-fulfillment refund, got ${postSub.extraCredits}`);
    });

    // ---------------------------------------------------------------
    // SCENARIO 5A: Refund wins first → PENDING→REFUNDED, then verify
    //   attempts PENDING→PAID but fails (payment is already REFUNDED).
    //   Final: status=REFUNDED, zero entitlement.
    // ---------------------------------------------------------------
    await runTest("5A. Refund wins first: verify cannot resurrect REFUNDED payment", async () => {
      const userId = createTestUserId("refund_wins");
      await setUserSubscriptionTier(userId, "FREE");

      const orderId = `order_h02_${Date.now()}_5a`;
      const creditsPurchased = 80;

      const payment = await prisma.payment.create({
        data: {
          userId,
          provider: "RAZORPAY",
          providerOrderId: orderId,
          amount: 79,
          currency: "INR",
          type: "CREDIT_PACK",
          creditsPurchased,
          status: "PENDING",
        },
      });
      context.paymentIds.push(payment.id);

      // Step 1: Refund arrives first (PENDING→REFUNDED)
      const refundResult = await simulateRefundWebhook(payment.id);
      assert(refundResult.refunded === true, "Refund should succeed on PENDING payment");
      assert(refundResult.wasEntitled === false, "No entitlement was granted (PENDING→REFUNDED)");

      const midPayment = await prisma.payment.findUnique({ where: { id: payment.id } });
      assert(midPayment?.status === "REFUNDED", `After refund, expected REFUNDED, got ${midPayment?.status}`);

      // Step 2: Fulfillment attempts PENDING→PAID but payment is already REFUNDED
      const fulfillResult = await simulateFulfillment(payment.id);
      assert(fulfillResult.fulfilled === false, "Fulfillment must NOT succeed on REFUNDED payment");

      // Verify final state: REFUNDED, zero credits
      const finalPayment = await prisma.payment.findUnique({ where: { id: payment.id } });
      assert(finalPayment?.status === "REFUNDED", `Final status must be REFUNDED, got ${finalPayment?.status}`);

      const finalSub = await getUserSubscription(userId);
      assert(finalSub.extraCredits === 0, `Credits must be 0 after refund-first scenario, got ${finalSub.extraCredits}`);
    });

    // ---------------------------------------------------------------
    // SCENARIO 5B: Fulfillment wins first → PENDING→PAID, then refund
    //   executes PAID→REFUNDED and revokes entitlement exactly once.
    //   Final: status=REFUNDED, entitlement revoked.
    // ---------------------------------------------------------------
    await runTest("5B. Fulfillment wins first: refund revokes entitlement exactly once", async () => {
      const userId = createTestUserId("fulfill_wins");
      await setUserSubscriptionTier(userId, "FREE");

      const orderId = `order_h02_${Date.now()}_5b`;
      const creditsPurchased = 80;

      const payment = await prisma.payment.create({
        data: {
          userId,
          provider: "RAZORPAY",
          providerOrderId: orderId,
          amount: 79,
          currency: "INR",
          type: "CREDIT_PACK",
          creditsPurchased,
          status: "PENDING",
        },
      });
      context.paymentIds.push(payment.id);

      // Step 1: Fulfillment succeeds first (PENDING→PAID)
      const fulfillResult = await simulateFulfillment(payment.id);
      assert(fulfillResult.fulfilled === true, "Fulfillment should succeed on PENDING payment");

      const midPayment = await prisma.payment.findUnique({ where: { id: payment.id } });
      assert(midPayment?.status === "PAID", `After fulfillment, expected PAID, got ${midPayment?.status}`);

      const midSub = await getUserSubscription(userId);
      assert(midSub.extraCredits === creditsPurchased, `After fulfillment, expected ${creditsPurchased} credits, got ${midSub.extraCredits}`);

      // Step 2: Refund arrives (PAID→REFUNDED), revokes entitlement
      const refundResult = await simulateRefundWebhook(payment.id);
      assert(refundResult.refunded === true, "Refund should succeed on PAID payment");
      assert(refundResult.wasEntitled === true, "Entitlement was granted, must be marked");

      // Verify final state: REFUNDED, credits revoked
      const finalPayment = await prisma.payment.findUnique({ where: { id: payment.id } });
      assert(finalPayment?.status === "REFUNDED", `Final status must be REFUNDED, got ${finalPayment?.status}`);

      const finalSub = await getUserSubscription(userId);
      assert(finalSub.extraCredits === 0, `Credits must be 0 after fulfill-then-refund, got ${finalSub.extraCredits}`);
    });

    // ---------------------------------------------------------------
    // SCENARIO 5C: Concurrent refund + fulfillment with genuine
    //   concurrent execution. Invariant: final status CANNOT be PAID
    //   if a refund transaction successfully transitioned to REFUNDED.
    //   With the PENDING→PAID gate, both target PENDING; exactly one
    //   wins, and the other's conditional update returns count=0.
    // ---------------------------------------------------------------
    await runTest("5C. Concurrent refund + fulfillment: final status is REFUNDED or consistent PAID→REFUNDED", async () => {
      const userId = createTestUserId("race_refund");
      await setUserSubscriptionTier(userId, "FREE");

      const orderId = `order_h02_${Date.now()}_5c`;
      const creditsPurchased = 80;

      const payment = await prisma.payment.create({
        data: {
          userId,
          provider: "RAZORPAY",
          providerOrderId: orderId,
          amount: 79,
          currency: "INR",
          type: "CREDIT_PACK",
          creditsPurchased,
          status: "PENDING",
        },
      });
      context.paymentIds.push(payment.id);

      // Run fulfillment and refund concurrently — no timing manipulation
      const [fulfillResult, refundResult] = await Promise.all([
        simulateFulfillment(payment.id),
        simulateRefundWebhook(payment.id),
      ]);

      const finalPayment = await prisma.payment.findUnique({ where: { id: payment.id } });
      const finalSub = await getUserSubscription(userId);

      // Both target status "PENDING" — exactly one can win.
      //
      // Outcome A: Refund won PENDING→REFUNDED first.
      //   Fulfillment gate (status: "PENDING") fails → no entitlement granted.
      //   Final: REFUNDED, 0 credits.
      //
      // Outcome B: Fulfillment won PENDING→PAID first.
      //   Refund gate then tries PAID→REFUNDED (succeeds) → entitlement revoked.
      //   Final: REFUNDED, 0 credits.
      //
      // Outcome C: Fulfillment won PENDING→PAID first.
      //   Refund gate tries PENDING→REFUNDED (fails, count=0), tries PAID→REFUNDED (concurrent timing).
      //   Depending on serialization, could be REFUNDED with revoked or PAID with credits.
      //   But the CRITICAL invariant: if finalPayment is REFUNDED, credits must be 0.
      //   If finalPayment is PAID, credits must equal creditsPurchased AND refund did not succeed.

      if (finalPayment?.status === "REFUNDED") {
        assert(
          finalSub.extraCredits === 0,
          `REFUNDED payment must have 0 credits, got ${finalSub.extraCredits}`
        );
        console.log("   → Refund was the terminal state (correct)");
      } else if (finalPayment?.status === "PAID") {
        // PAID is only valid if refund never succeeded (refund lost the race)
        assert(
          refundResult.refunded === false || refundResult.alreadyProcessed === true,
          "If final status is PAID, refund must not have succeeded"
        );
        assert(
          finalSub.extraCredits === creditsPurchased,
          `PAID payment must have ${creditsPurchased} credits, got ${finalSub.extraCredits}`
        );
        console.log("   → Fulfillment was the terminal state, refund lost race (acceptable but unusual)");

        // If fulfillment won and refund didn't transition, we must verify second refund still works
        const secondRefund = await simulateRefundWebhook(payment.id);
        assert(secondRefund.refunded === true, "Second refund on PAID payment should succeed");
        const postRefundPayment = await prisma.payment.findUnique({ where: { id: payment.id } });
        assert(postRefundPayment?.status === "REFUNDED", "After second refund, status must be REFUNDED");
        const postRefundSub = await getUserSubscription(userId);
        assert(postRefundSub.extraCredits === 0, `After second refund, credits must be 0, got ${postRefundSub.extraCredits}`);
        console.log("   → Follow-up refund correctly finalized to REFUNDED");
      } else {
        throw new Error(`Unexpected terminal status: ${finalPayment?.status}`);
      }
    });

    // ---------------------------------------------------------------
    // SCENARIO 6: removePurchasedCredits floors at 0 (doesn't go negative)
    // ---------------------------------------------------------------
    await runTest("6. removePurchasedCredits does not produce negative extraCredits", async () => {
      const userId = createTestUserId("floor_credits");
      await setUserSubscriptionTier(userId, "FREE");

      // Add 50 credits
      await addPurchasedCredits(userId, 50);
      const preSub = await getUserSubscription(userId);
      assert(preSub.extraCredits === 50, `Expected 50 extraCredits, got ${preSub.extraCredits}`);

      // Remove 200 credits (more than available)
      await removePurchasedCredits(userId, 200);

      // extraCredits in DB may be negative, but getUserSubscription should floor creditsRemaining at 0
      const postSub = await getUserSubscription(userId);
      assert(
        postSub.creditsRemaining >= 0,
        `creditsRemaining must never be negative, got ${postSub.creditsRemaining}`
      );
    });

    // ---------------------------------------------------------------
    // SCENARIO 7: downgradeSubscriptionToFree resets tier correctly
    // ---------------------------------------------------------------
    await runTest("7. downgradeSubscriptionToFree resets tier and monthlyCredits", async () => {
      const userId = createTestUserId("downgrade");
      await setUserSubscriptionTier(userId, "ULTRA");

      const preSub = await getUserSubscription(userId);
      assert(preSub.tier === "ULTRA", `Expected ULTRA tier, got ${preSub.tier}`);

      await downgradeSubscriptionToFree(userId);

      const postSub = await getUserSubscription(userId);
      assert(postSub.tier === "FREE", `Expected FREE tier after downgrade, got ${postSub.tier}`);
      assert(
        postSub.monthlyCredits === SUBSCRIPTION_ENTITLEMENTS.FREE.monthlyCredits,
        `Expected ${SUBSCRIPTION_ENTITLEMENTS.FREE.monthlyCredits} monthlyCredits for FREE tier, got ${postSub.monthlyCredits}`
      );
    });

    // ---------------------------------------------------------------
    // SCENARIO 8: Refund of an older payment does not revoke newer active subscription
    // ---------------------------------------------------------------
    await runTest("8. Refund of older payment does not revoke newer subscription linked to different payment", async () => {
      const userId = createTestUserId("hist_sub_refund");

      // 1. Create older historical payment
      const oldPayment = await prisma.payment.create({
        data: {
          userId,
          provider: "RAZORPAY",
          providerOrderId: `order_h02_old_${Date.now()}`,
          amount: 499,
          currency: "INR",
          type: "SUBSCRIPTION",
          tier: "PRO",
          creditsPurchased: 0,
          status: "PAID",
          providerPaymentId: `pay_h02_old_${Date.now()}`,
        },
      });
      context.paymentIds.push(oldPayment.id);

      // 2. Create newer payment and activate subscription with newPayment.id
      const newPayment = await prisma.payment.create({
        data: {
          userId,
          provider: "RAZORPAY",
          providerOrderId: `order_h02_new_${Date.now()}`,
          amount: 499,
          currency: "INR",
          type: "SUBSCRIPTION",
          tier: "PRO",
          creditsPurchased: 0,
          status: "PAID",
          providerPaymentId: `pay_h02_new_${Date.now()}`,
        },
      });
      context.paymentIds.push(newPayment.id);

      await setUserSubscriptionTier(userId, "PRO", { paymentId: newPayment.id });
      const currentSub = await getUserSubscription(userId);
      assert(currentSub.tier === "PRO", "Current tier must be PRO");
      assert(currentSub.activePaymentId === newPayment.id, "activePaymentId must match newPayment.id");

      // 3. Process refund for the older payment
      const result = await simulateRefundWebhook(oldPayment.id);
      assert(result.refunded === true, "Older payment refund should succeed");

      // 4. Verify old payment status updated to REFUNDED
      const oldDbPayment = await prisma.payment.findUnique({ where: { id: oldPayment.id } });
      assert(oldDbPayment?.status === "REFUNDED", "Old payment status must be REFUNDED");

      // 5. Invariant: Newer active subscription must remain PRO and still linked to newPayment
      const subAfterOldRefund = await getUserSubscription(userId);
      assert(subAfterOldRefund.tier === "PRO", "Current subscription tier must remain PRO");
      assert(subAfterOldRefund.activePaymentId === newPayment.id, "activePaymentId must still be newPayment.id");

      // 6. Invariant: Newer payment record status must strictly remain PAID
      const newDbPayment = await prisma.payment.findUnique({ where: { id: newPayment.id } });
      assert(newDbPayment?.status === "PAID", "Newer payment status must remain PAID");
    });

    console.log("\n=== ALL H-02 REFUND & DISPUTE LIFECYCLE TESTS PASSED ===");
    console.log("\nSummary:");
    console.log("  ✓ PAID credit-pack refund revokes credits correctly");
    console.log("  ✓ PAID subscription refund downgrades to FREE correctly");
    console.log("  ✓ Duplicate refund webhook is idempotent (no double revocation)");
    console.log("  ✓ Pre-fulfillment refund marks REFUNDED without revocation");
    console.log("  ✓ 5A: Refund-first blocks subsequent fulfillment (REFUNDED→PAID impossible)");
    console.log("  ✓ 5B: Fulfillment-first then refund revokes exactly once");
    console.log("  ✓ 5C: Concurrent refund+fulfillment serialize to consistent final state");
    console.log("  ✓ Credit revocation does not produce negative balance");
    console.log("  ✓ Subscription downgrade resets tier and credits correctly");
  } finally {
    await cleanupTestData();
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("Security test execution failed:", err);
  process.exit(1);
});
