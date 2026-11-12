/**
 * tests/security/sec01-webhook-lifecycle.test.ts
 *
 * Security Regression Test Suite: Razorpay Webhook Event Handling (SEC-01)
 *
 * Tests the production POST /api/billing/webhook endpoint handler with realistic
 * Razorpay webhook HTTP Request payloads, verifying:
 * 1. Missing webhook secret fails closed with 503.
 * 2. Missing or invalid signature rejected with 400.
 * 3. Pure order.paid (order entity only, no payment entity) resolves via providerOrderId and fulfills atomically.
 * 4. Pure refund.processed (refund entity only with payment_id, no order_id) resolves via providerPaymentId and revokes.
 * 5. payment.dispute.created resolves via providerPaymentId and flags for review without mutating status or entitlements.
 * 6. refund.created and refund.failed acknowledge receipt without state mutation or entitlement loss.
 * 7. Partial refund does not prematurely mark REFUNDED or revoke full entitlements.
 * 8. Out-of-order refund arriving while PENDING locks payment in REFUNDED, blocking subsequent capture.
 * 9. Duplicate webhook deliveries are strictly idempotent.
 * 10. Non-negative credit floor guard in removePurchasedCredits prevents negative extraCredits balance.
 */

import assert from "node:assert/strict";
import crypto from "crypto";
import { enforceSafeTestDatabase } from "../helpers/test-db-guard";
import { prisma } from "../../lib/prisma";
import { POST as webhookHandler } from "../../app/api/billing/webhook/route";
import {
  getUserSubscription,
  setUserSubscriptionTier,
  addPurchasedCredits,
  removePurchasedCredits,
  SubscriptionDatabaseError,
} from "../../lib/ai/subscription-engine";

interface TestContext {
  userIds: string[];
  paymentIds: string[];
  originalSecret?: string;
}

const context: TestContext = {
  userIds: [],
  paymentIds: [],
  originalSecret: process.env.RAZORPAY_WEBHOOK_SECRET,
};

function createTestUserId(prefix: string): string {
  const id = `test_sec01_${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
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

function createSignedWebhookRequest(
  payloadObj: any,
  secret: string,
  tamperSig?: boolean
): Request {
  const rawBody = JSON.stringify(payloadObj);
  const signature = crypto
    .createHmac("sha256", secret)
    .update(rawBody)
    .digest("hex");

  const finalSig = tamperSig ? `${signature.slice(0, -4)}dead` : signature;

  return new Request("http://localhost:3000/api/billing/webhook", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-razorpay-signature": finalSig,
    },
    body: rawBody,
  });
}

let passedTests = 0;
let totalTests = 0;

async function runTest(name: string, fn: () => Promise<void>) {
  totalTests++;
  process.stdout.write(`TEST [${name}] ... `);
  try {
    await fn();
    console.log("PASSED");
    passedTests++;
  } catch (err: any) {
    console.log("FAILED");
    console.error(`\n--- FAILURE in [${name}] ---`);
    console.error(err);
    throw err;
  }
}

async function main() {
  console.log("=== SEC-01: RAZORPAY WEBHOOK LIFECYCLE SECURITY TESTS ===\n");
  enforceSafeTestDatabase("sec01-webhook-lifecycle");

  const testSecret = "test_sec01_webhook_signing_secret_98765";
  process.env.RAZORPAY_WEBHOOK_SECRET = testSecret;

  try {
    // -------------------------------------------------------------------------
    // TEST 1: Missing Secret Fails Closed with 503
    // -------------------------------------------------------------------------
    await runTest("1. Missing RAZORPAY_WEBHOOK_SECRET fails closed with 503", async () => {
      delete process.env.RAZORPAY_WEBHOOK_SECRET;

      const req = new Request("http://localhost:3000/api/billing/webhook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event: "payment.captured" }),
      });

      const res = await webhookHandler(req);
      assert.strictEqual(res.status, 503);
      const data = await res.json();
      assert.match(data.error, /Webhook endpoint is not configured/i);

      process.env.RAZORPAY_WEBHOOK_SECRET = testSecret;
    });

    // -------------------------------------------------------------------------
    // TEST 2: Invalid or Missing Signature Rejected with 400
    // -------------------------------------------------------------------------
    await runTest("2. Missing or tampered x-razorpay-signature rejected with 400", async () => {
      // 2A: Missing header
      const reqMissing = new Request("http://localhost:3000/api/billing/webhook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event: "payment.captured" }),
      });
      const resMissing = await webhookHandler(reqMissing);
      assert.strictEqual(resMissing.status, 400);

      // 2B: Tampered signature
      const reqTampered = createSignedWebhookRequest(
        { event: "payment.captured" },
        testSecret,
        true
      );
      const resTampered = await webhookHandler(reqTampered);
      assert.strictEqual(resTampered.status, 400);
      const data = await resTampered.json();
      assert.match(data.error, /Invalid webhook signature/i);
    });

    // -------------------------------------------------------------------------
    // TEST 3: Pure order.paid Event Resolves via providerOrderId & Fulfills
    // -------------------------------------------------------------------------
    await runTest("3. Pure order.paid event (without payment entity) resolves order and fulfills", async () => {
      const userId = createTestUserId("order_paid");
      await setUserSubscriptionTier(userId, "FREE");

      const orderId = `order_pure_${Date.now()}`;
      const payment = await prisma.payment.create({
        data: {
          userId,
          provider: "RAZORPAY",
          providerOrderId: orderId,
          amount: 499,
          currency: "INR",
          type: "SUBSCRIPTION",
          tier: "PRO",
          status: "PENDING",
        },
      });
      context.paymentIds.push(payment.id);

      // Razorpay pure order.paid payload structure (order entity only)
      const payload = {
        entity: "event",
        event: "order.paid",
        payload: {
          order: {
            entity: {
              id: orderId,
              amount: 49900,
              amount_paid: 49900,
              currency: "INR",
              status: "paid",
            },
          },
        },
      };

      const req = createSignedWebhookRequest(payload, testSecret);
      const res = await webhookHandler(req);
      assert.strictEqual(res.status, 200);

      const dbPayment = await prisma.payment.findUnique({ where: { id: payment.id } });
      assert.strictEqual(dbPayment?.status, "PAID", "Payment must transition to PAID");

      const sub = await getUserSubscription(userId);
      assert.strictEqual(sub.tier, "PRO", "Subscription tier must be fulfilled to PRO");
    });

    // -------------------------------------------------------------------------
    // TEST 4: Pure refund.processed Resolves via providerPaymentId & Revokes
    // -------------------------------------------------------------------------
    await runTest("4. Pure refund.processed event (with payment_id, no order_id) resolves and revokes", async () => {
      const userId = createTestUserId("refund_proc");
      await setUserSubscriptionTier(userId, "FREE");

      const orderId = `order_rfnd_${Date.now()}`;
      const paymentId = `pay_rfnd_${Date.now()}`;
      const creditsPurchased = 100;

      // Seed payment already in PAID status with providerPaymentId
      const payment = await prisma.payment.create({
        data: {
          userId,
          provider: "RAZORPAY",
          providerOrderId: orderId,
          providerPaymentId: paymentId,
          amount: 49,
          currency: "INR",
          type: "CREDIT_PACK",
          creditsPurchased,
          status: "PAID",
        },
      });
      context.paymentIds.push(payment.id);

      // Grant credits initially
      await addPurchasedCredits(userId, creditsPurchased);
      const preSub = await getUserSubscription(userId);
      assert.strictEqual(preSub.extraCredits, 100);

      // Razorpay refund payload: only refund entity, NO order_id
      const payload = {
        entity: "event",
        event: "refund.processed",
        payload: {
          refund: {
            entity: {
              id: `rfnd_${Date.now()}`,
              payment_id: paymentId,
              amount: 4900, // full refund of 49 INR
              currency: "INR",
              status: "processed",
            },
          },
        },
      };

      const req = createSignedWebhookRequest(payload, testSecret);
      const res = await webhookHandler(req);
      assert.strictEqual(res.status, 200);

      const dbPayment = await prisma.payment.findUnique({ where: { id: payment.id } });
      assert.strictEqual(dbPayment?.status, "REFUNDED", "Payment must transition to REFUNDED");

      const postSub = await getUserSubscription(userId);
      assert.strictEqual(postSub.extraCredits, 0, "Extra credits must be revoked on refund");
    });

    // -------------------------------------------------------------------------
    // TEST 5: payment.dispute.created Flags for Review Without Revoking Entitlements
    // -------------------------------------------------------------------------
    await runTest("5. payment.dispute.created resolves via payment_id and flags for review without mutating status or entitlements", async () => {
      const userId = createTestUserId("dispute_review");
      await setUserSubscriptionTier(userId, "ULTRA");

      const paymentId = `pay_disp_${Date.now()}`;
      const payment = await prisma.payment.create({
        data: {
          userId,
          provider: "RAZORPAY",
          providerOrderId: `order_disp_${Date.now()}`,
          providerPaymentId: paymentId,
          amount: 1499,
          currency: "INR",
          type: "SUBSCRIPTION",
          tier: "ULTRA",
          status: "PAID",
        },
      });
      context.paymentIds.push(payment.id);

      // Dispute opened payload containing dispute entity with payment_id
      const payloadCreated = {
        entity: "event",
        event: "payment.dispute.created",
        payload: {
          dispute: {
            entity: {
              id: `disp_${Date.now()}`,
              payment_id: paymentId,
              amount: 149900,
              currency: "INR",
              status: "under_review",
            },
          },
        },
      };

      const reqCreated = createSignedWebhookRequest(payloadCreated, testSecret);
      const resCreated = await webhookHandler(reqCreated);
      assert.strictEqual(resCreated.status, 200);
      const jsonCreated = await resCreated.json();
      assert.strictEqual(jsonCreated.success, true);
      assert.match(jsonCreated.note, /manual review/i);

      // Verify payment status remains PAID (not mutated to REFUNDED)
      const dbPaymentAfterCreated = await prisma.payment.findUnique({ where: { id: payment.id } });
      assert.strictEqual(dbPaymentAfterCreated?.status, "PAID", "Payment status must remain PAID during open dispute");

      // Verify entitlement is NOT prematurely revoked
      const subAfterCreated = await getUserSubscription(userId);
      assert.strictEqual(subAfterCreated.tier, "ULTRA", "Subscription must remain ULTRA while dispute is under review");

      // Verify dispute.won leaves status and entitlements safe and intact
      const payloadWon = {
        entity: "event",
        event: "payment.dispute.won",
        payload: {
          dispute: {
            entity: {
              id: `disp_${Date.now()}`,
              payment_id: paymentId,
              amount: 149900,
              currency: "INR",
              status: "won",
            },
          },
        },
      };

      const reqWon = createSignedWebhookRequest(payloadWon, testSecret);
      const resWon = await webhookHandler(reqWon);
      assert.strictEqual(resWon.status, 200);

      const dbPaymentAfterWon = await prisma.payment.findUnique({ where: { id: payment.id } });
      assert.strictEqual(dbPaymentAfterWon?.status, "PAID");

      const subAfterWon = await getUserSubscription(userId);
      assert.strictEqual(subAfterWon.tier, "ULTRA");
    });

    // -------------------------------------------------------------------------
    // TEST 6: refund.created and refund.failed Do NOT Modify Entitlements
    // -------------------------------------------------------------------------
    await runTest("6. refund.created and refund.failed do not mutate payment status or entitlements", async () => {
      const userId = createTestUserId("refund_prelim");
      await setUserSubscriptionTier(userId, "FREE");

      const paymentId = `pay_prelim_${Date.now()}`;
      const payment = await prisma.payment.create({
        data: {
          userId,
          provider: "RAZORPAY",
          providerOrderId: `order_prelim_${Date.now()}`,
          providerPaymentId: paymentId,
          amount: 49,
          currency: "INR",
          type: "CREDIT_PACK",
          creditsPurchased: 100,
          status: "PAID",
        },
      });
      context.paymentIds.push(payment.id);
      await addPurchasedCredits(userId, 100);

      // Event A: refund.created
      const reqCreated = createSignedWebhookRequest(
        {
          event: "refund.created",
          payload: {
            refund: {
              entity: { id: "rfnd_1", payment_id: paymentId, amount: 4900 },
            },
          },
        },
        testSecret
      );
      const resCreated = await webhookHandler(reqCreated);
      assert.strictEqual(resCreated.status, 200);

      let dbPayment = await prisma.payment.findUnique({ where: { id: payment.id } });
      assert.strictEqual(dbPayment?.status, "PAID", "refund.created must NOT mark REFUNDED");
      let sub = await getUserSubscription(userId);
      assert.strictEqual(sub.extraCredits, 100, "Credits must NOT be revoked on refund.created");

      // Event B: refund.failed
      const reqFailed = createSignedWebhookRequest(
        {
          event: "refund.failed",
          payload: {
            refund: {
              entity: { id: "rfnd_1", payment_id: paymentId, amount: 4900 },
            },
          },
        },
        testSecret
      );
      const resFailed = await webhookHandler(reqFailed);
      assert.strictEqual(resFailed.status, 200);

      dbPayment = await prisma.payment.findUnique({ where: { id: payment.id } });
      assert.strictEqual(dbPayment?.status, "PAID");
      sub = await getUserSubscription(userId);
      assert.strictEqual(sub.extraCredits, 100, "Credits must NOT be revoked on refund.failed");
    });

    // -------------------------------------------------------------------------
    // TEST 7: Partial Refund Does Not Revoke Full Entitlement
    // -------------------------------------------------------------------------
    await runTest("7. Partial refund acknowledges receipt without revoking full entitlements", async () => {
      const userId = createTestUserId("partial_rfnd");
      await setUserSubscriptionTier(userId, "FREE");

      const paymentId = `pay_partial_${Date.now()}`;
      const payment = await prisma.payment.create({
        data: {
          userId,
          provider: "RAZORPAY",
          providerOrderId: `order_partial_${Date.now()}`,
          providerPaymentId: paymentId,
          amount: 49, // 4900 paise
          currency: "INR",
          type: "CREDIT_PACK",
          creditsPurchased: 100,
          status: "PAID",
        },
      });
      context.paymentIds.push(payment.id);
      await addPurchasedCredits(userId, 100);

      // Partial refund: 2000 paise out of 4900 paise
      const payload = {
        event: "refund.processed",
        payload: {
          refund: {
            entity: {
              id: `rfnd_partial_${Date.now()}`,
              payment_id: paymentId,
              amount: 2000, // < 4900
              currency: "INR",
              status: "processed",
            },
          },
        },
      };

      const req = createSignedWebhookRequest(payload, testSecret);
      const res = await webhookHandler(req);
      assert.strictEqual(res.status, 200);
      const resData = await res.json();
      assert.strictEqual(resData.partial, true);

      // Verify payment is still PAID and credits are NOT wiped out
      const dbPayment = await prisma.payment.findUnique({ where: { id: payment.id } });
      assert.strictEqual(dbPayment?.status, "PAID", "Partial refund must NOT set terminal REFUNDED status");

      const sub = await getUserSubscription(userId);
      assert.strictEqual(sub.extraCredits, 100, "Partial refund must not wipe out full extraCredits");
    });

    // -------------------------------------------------------------------------
    // TEST 8: Out-of-Order Refund Blocks Subsequent Capture Fulfillment
    // -------------------------------------------------------------------------
    await runTest("8. Out-of-order refund arriving while PENDING blocks subsequent late capture", async () => {
      const userId = createTestUserId("ooo_refund");
      await setUserSubscriptionTier(userId, "FREE");

      const orderId = `order_ooo_${Date.now()}`;
      const paymentId = `pay_ooo_${Date.now()}`;

      // Payment is PENDING
      const payment = await prisma.payment.create({
        data: {
          userId,
          provider: "RAZORPAY",
          providerOrderId: orderId,
          providerPaymentId: paymentId,
          amount: 499,
          currency: "INR",
          type: "SUBSCRIPTION",
          tier: "PRO",
          status: "PENDING",
        },
      });
      context.paymentIds.push(payment.id);

      // 1. Refund arrives first (e.g. instant dispute/refund before payment webhook delivered)
      const refundReq = createSignedWebhookRequest(
        {
          event: "refund.processed",
          payload: {
            refund: {
              entity: { id: "rfnd_ooo", payment_id: paymentId, amount: 49900 },
            },
          },
        },
        testSecret
      );
      const refundRes = await webhookHandler(refundReq);
      assert.strictEqual(refundRes.status, 200);

      let dbPayment = await prisma.payment.findUnique({ where: { id: payment.id } });
      assert.strictEqual(dbPayment?.status, "REFUNDED", "Payment must transition PENDING -> REFUNDED");

      // 2. Late capture event arrives second
      const captureReq = createSignedWebhookRequest(
        {
          event: "payment.captured",
          payload: {
            payment: {
              entity: { id: paymentId, order_id: orderId, amount: 49900 },
            },
          },
        },
        testSecret
      );
      const captureRes = await webhookHandler(captureReq);
      assert.strictEqual(captureRes.status, 200);

      // Verify payment remains REFUNDED and user was NOT upgraded to PRO
      dbPayment = await prisma.payment.findUnique({ where: { id: payment.id } });
      assert.strictEqual(dbPayment?.status, "REFUNDED", "Late capture must NOT overwrite REFUNDED");

      const sub = await getUserSubscription(userId);
      assert.strictEqual(sub.tier, "FREE", "Late capture must NOT fulfill subscription");
    });

    // -------------------------------------------------------------------------
    // TEST 9: Duplicate and Concurrent Webhook Calls are Idempotent
    // -------------------------------------------------------------------------
    await runTest("9. Duplicate concurrent capture calls fulfill exactly once", async () => {
      const userId = createTestUserId("concurrent_cap");
      await setUserSubscriptionTier(userId, "FREE");

      const orderId = `order_conc_${Date.now()}`;
      const paymentId = `pay_conc_${Date.now()}`;

      const payment = await prisma.payment.create({
        data: {
          userId,
          provider: "RAZORPAY",
          providerOrderId: orderId,
          amount: 49,
          currency: "INR",
          type: "CREDIT_PACK",
          creditsPurchased: 100,
          status: "PENDING",
        },
      });
      context.paymentIds.push(payment.id);

      const payload = {
        event: "payment.captured",
        payload: {
          payment: {
            entity: {
              id: paymentId, order_id: orderId, amount: 4900, currency: "INR",
              status: "captured",
            },
          },
        },
      };

      // Send 3 concurrent webhook requests
      const [res1, res2, res3] = await Promise.all([
        webhookHandler(createSignedWebhookRequest(payload, testSecret)),
        webhookHandler(createSignedWebhookRequest(payload, testSecret)),
        webhookHandler(createSignedWebhookRequest(payload, testSecret)),
      ]);

      assert.strictEqual(res1.status, 200);
      assert.strictEqual(res2.status, 200);
      assert.strictEqual(res3.status, 200);

      const dbPayment = await prisma.payment.findUnique({ where: { id: payment.id } });
      assert.strictEqual(dbPayment?.status, "PAID");

      // Verify credits granted exactly once (100, not 200 or 300)
      const sub = await getUserSubscription(userId);
      assert.strictEqual(sub.extraCredits, 100, "Credits must be granted exactly once");
    });

    // -------------------------------------------------------------------------
    // TEST 10: Non-Negative Credit Floor Guard
    // -------------------------------------------------------------------------
    await runTest("10. Full refund of extra credits clamps balance at 0 (never negative)", async () => {
      const userId = createTestUserId("floor_guard");
      await setUserSubscriptionTier(userId, "FREE");

      const paymentId = `pay_floor_${Date.now()}`;
      const payment = await prisma.payment.create({
        data: {
          userId,
          provider: "RAZORPAY",
          providerOrderId: `order_floor_${Date.now()}`,
          providerPaymentId: paymentId,
          amount: 49,
          currency: "INR",
          type: "CREDIT_PACK",
          creditsPurchased: 100,
          status: "PAID",
        },
      });
      context.paymentIds.push(payment.id);

      // User has 30 credits left (spent 70)
      await addPurchasedCredits(userId, 30);

      // Full refund of 100-credit pack arrives
      const payload = {
        event: "refund.processed",
        payload: {
          refund: {
            entity: { id: "rfnd_floor", payment_id: paymentId, amount: 4900 },
          },
        },
      };

      const res = await webhookHandler(createSignedWebhookRequest(payload, testSecret));
      assert.strictEqual(res.status, 200);

      const dbSub = await prisma.userSubscription.findUnique({ where: { userId } });
      assert.strictEqual(dbSub?.extraCredits, 0, "extraCredits in DB must be clamped to 0, not -70");
    });

    // -------------------------------------------------------------------------
    // TEST 11: Missing and Malformed Refund Amounts Fail Safe to Manual Review
    // -------------------------------------------------------------------------
    await runTest("11. Missing and malformed refund amounts never trigger automatic full revocation", async () => {
      const userId = createTestUserId("malformed_refund");
      const paymentId = `pay_malformed_${Date.now()}`;
      const payment = await prisma.payment.create({
        data: {
          userId,
          provider: "RAZORPAY",
          providerOrderId: `order_malformed_${Date.now()}`,
          providerPaymentId: paymentId,
          amount: 499,
          currency: "INR",
          type: "SUBSCRIPTION",
          tier: "PRO",
          status: "PAID",
        },
      });
      context.paymentIds.push(payment.id);

      // Associate the active subscription with the payment being tested
      await setUserSubscriptionTier(userId, "PRO", { paymentId: payment.id });

      // Refund event with missing/null amount in refund entity and missing payment entity
      const payloadMalformed = {
        event: "refund.processed",
        payload: {
          refund: {
            entity: { id: "rfnd_malformed", payment_id: paymentId, amount: null },
          },
        },
      };

      const res = await webhookHandler(createSignedWebhookRequest(payloadMalformed, testSecret));
      assert.strictEqual(res.status, 200);
      const json = await res.json();
      assert.strictEqual(json.success, true);
      assert.strictEqual(json.ambiguous, true);

      // Verify payment status and tier were NOT revoked
      const dbPayment = await prisma.payment.findUnique({ where: { id: payment.id } });
      assert.strictEqual(dbPayment?.status, "PAID", "Payment must remain PAID when refund amount is malformed");

      const sub = await getUserSubscription(userId);
      assert.strictEqual(sub.tier, "PRO", "Subscription tier must remain PRO");
    });

    // -------------------------------------------------------------------------
    // TEST 12: Multiple Partial Refunds Summing to Full Amount Revoke Entitlement
    // -------------------------------------------------------------------------
    await runTest("12. Multiple partial refunds whose verified cumulative amount reaches full payment trigger full revocation", async () => {
      const userId = createTestUserId("multi_partial");
      const paymentId = `pay_multi_${Date.now()}`;
      const payment = await prisma.payment.create({
        data: {
          userId,
          provider: "RAZORPAY",
          providerOrderId: `order_multi_${Date.now()}`,
          providerPaymentId: paymentId,
          amount: 50, // ₹50 = 5000 paise
          currency: "INR",
          type: "SUBSCRIPTION",
          tier: "PRO",
          status: "PAID",
        },
      });
      context.paymentIds.push(payment.id);

      // Associate the active subscription with the payment being tested
      await setUserSubscriptionTier(userId, "PRO", { paymentId: payment.id });

      // Partial Refund 1: ₹25 (2500 paise) of ₹50
      const payloadPartial1 = {
        event: "refund.processed",
        payload: {
          refund: {
            entity: { id: "rfnd_p1", payment_id: paymentId, amount: 2500 },
          },
          payment: {
            entity: { id: paymentId, amount: 5000, amount_refunded: 2500, refund_status: "partial" },
          },
        },
      };

      const res1 = await webhookHandler(createSignedWebhookRequest(payloadPartial1, testSecret));
      assert.strictEqual(res1.status, 200);
      const json1 = await res1.json();
      assert.strictEqual(json1.partial, true);

      // Tier should still be PRO after partial refund 1
      const sub1 = await getUserSubscription(userId);
      assert.strictEqual(sub1.tier, "PRO");

      // Partial Refund 2: ₹25 (2500 paise) bringing total refunded to 5000 paise (full)
      const payloadPartial2 = {
        event: "refund.processed",
        payload: {
          refund: {
            entity: { id: "rfnd_p2", payment_id: paymentId, amount: 2500 },
          },
          payment: {
            entity: { id: paymentId, amount: 5000, amount_refunded: 5000, refund_status: "full" },
          },
        },
      };

      const res2 = await webhookHandler(createSignedWebhookRequest(payloadPartial2, testSecret));
      assert.strictEqual(res2.status, 200);

      // Now payment must be marked REFUNDED and tier downgraded to FREE
      const dbPayment = await prisma.payment.findUnique({ where: { id: payment.id } });
      assert.strictEqual(dbPayment?.status, "REFUNDED", "Payment must be REFUNDED after cumulative 100% refund");

      const sub2 = await getUserSubscription(userId);
      assert.strictEqual(sub2.tier, "FREE", "Subscription must downgrade to FREE after full cumulative refund");
    });

    // -------------------------------------------------------------------------
    // TEST 13: Duplicate Refund Delivery is Strictly Idempotent
    // -------------------------------------------------------------------------
    await runTest("13. Duplicate refund delivery is strictly idempotent and does not double-revoke", async () => {
      const userId = createTestUserId("dup_refund");
      await setUserSubscriptionTier(userId, "FREE");

      const paymentId = `pay_dup_${Date.now()}`;
      const payment = await prisma.payment.create({
        data: {
          userId,
          provider: "RAZORPAY",
          providerOrderId: `order_dup_${Date.now()}`,
          providerPaymentId: paymentId,
          amount: 49,
          currency: "INR",
          type: "CREDIT_PACK",
          creditsPurchased: 100,
          status: "PAID",
        },
      });
      context.paymentIds.push(payment.id);
      await addPurchasedCredits(userId, 100);

      const refundPayload = {
        event: "refund.processed",
        payload: {
          refund: { entity: { id: "rfnd_dup", payment_id: paymentId, amount: 4900 } },
          payment: { entity: { id: paymentId, amount: 4900, amount_refunded: 4900, refund_status: "full" } },
        },
      };

      // First delivery: revokes 100 credits
      const res1 = await webhookHandler(createSignedWebhookRequest(refundPayload, testSecret));
      assert.strictEqual(res1.status, 200);

      const subAfterFirst = await getUserSubscription(userId);
      assert.strictEqual(subAfterFirst.extraCredits, 0);

      // User subsequently earns or buys 50 credits
      await addPurchasedCredits(userId, 50);

      // Duplicate delivery of the exact same refund webhook
      const res2 = await webhookHandler(createSignedWebhookRequest(refundPayload, testSecret));
      assert.strictEqual(res2.status, 200);
      const json2 = await res2.json();
      assert.strictEqual(json2.alreadyProcessed, true);

      // Balance must remain 50 (must NOT revoke 100 again!)
      const subAfterSecond = await getUserSubscription(userId);
      assert.strictEqual(subAfterSecond.extraCredits, 50, "Duplicate refund must not revoke credits twice");
    });

    // -------------------------------------------------------------------------
    // TEST 14: Conflicting Order and Payment Identifiers Rejected with 400
    // -------------------------------------------------------------------------
    await runTest("14. Conflicting order and payment identifiers in payload rejected with 400", async () => {
      const userA = createTestUserId("conflict_a");
      const userB = createTestUserId("conflict_b");

      const orderA = `order_cA_${Date.now()}`;
      const payA = `pay_cA_${Date.now()}`;
      const paymentA = await prisma.payment.create({
        data: {
          userId: userA,
          providerOrderId: orderA,
          providerPaymentId: payA,
          amount: 100,
          type: "CREDIT_PACK",
          creditsPurchased: 50,
          status: "PENDING",
        },
      });
      context.paymentIds.push(paymentA.id);

      const orderB = `order_cB_${Date.now()}`;
      const payB = `pay_cB_${Date.now()}`;
      const paymentB = await prisma.payment.create({
        data: {
          userId: userB,
          providerOrderId: orderB,
          providerPaymentId: payB,
          amount: 200,
          type: "CREDIT_PACK",
          creditsPurchased: 100,
          status: "PENDING",
        },
      });
      context.paymentIds.push(paymentB.id);

      // Malicious or mismatched payload supplying orderA with payB!
      const conflictingPayload = {
        event: "payment.captured",
        payload: {
          payment: {
            entity: { id: payB, order_id: orderA, amount: 10000, status: "captured" },
          },
        },
      };

      const res = await webhookHandler(createSignedWebhookRequest(conflictingPayload, testSecret));
      assert.strictEqual(res.status, 400, "Webhook must reject conflicting identifiers with 400");
      const json = await res.json();
      assert.match(json.error, /conflicting/i);

      // Verify neither payment was mutated
      const checkA = await prisma.payment.findUnique({ where: { id: paymentA.id } });
      const checkB = await prisma.payment.findUnique({ where: { id: paymentB.id } });
      assert.strictEqual(checkA?.status, "PENDING");
      assert.strictEqual(checkB?.status, "PENDING");
    });

    // -------------------------------------------------------------------------
    // TEST 15: Concurrent Credit Removal and Credit Addition
    // -------------------------------------------------------------------------
    await runTest("15. Concurrent credit removal and credit addition maintains exact balance consistency", async () => {
      const userId = createTestUserId("credit_concurrency");
      await setUserSubscriptionTier(userId, "FREE");

      // Set initial extra credits = 100
      await addPurchasedCredits(userId, 100);

      // Concurrently run 4 additions (+25 each) and 4 removals (-10 each)
      // Net change: +100 - 40 = +60. Expected final extraCredits: 100 + 60 = 160.
      const ops = [
        addPurchasedCredits(userId, 25),
        removePurchasedCredits(userId, 10),
        addPurchasedCredits(userId, 25),
        removePurchasedCredits(userId, 10),
        addPurchasedCredits(userId, 25),
        removePurchasedCredits(userId, 10),
        addPurchasedCredits(userId, 25),
        removePurchasedCredits(userId, 10),
      ];

      await Promise.all(ops);

      const finalSub = await prisma.userSubscription.findUnique({ where: { userId } });
      assert.strictEqual(finalSub?.extraCredits, 160, "Concurrent additions and removals must yield exact net balance");
    });

    // -------------------------------------------------------------------------
    // TEST 16: Optimistic Update Conflict Inside Interactive Transaction
    // -------------------------------------------------------------------------
    await runTest("16. Optimistic update conflict inside interactive transaction throws and triggers rollback", async () => {
      const userId = createTestUserId("optimistic_fail");
      await setUserSubscriptionTier(userId, "FREE");
      await addPurchasedCredits(userId, 100);

      // Verify stale version updates match 0 rows
      const subBefore = await prisma.userSubscription.findUnique({ where: { userId } });
      assert.ok(subBefore);

      await prisma.userSubscription.update({
        where: { userId },
        data: { version: { increment: 10 } },
      });

      const staleUpdate = await prisma.userSubscription.updateMany({
        where: {
          userId,
          version: subBefore.version, // stale version!
        },
        data: {
          extraCredits: 50,
          version: { increment: 1 },
        },
      });
      assert.strictEqual(staleUpdate.count, 0, "Stale optimistic update must update 0 rows");

      // Verify that when a version conflict occurs inside an interactive transaction,
      // removePurchasedCredits throws SubscriptionDatabaseError and aborts transaction
      await assert.rejects(
        async () => {
          await prisma.$transaction(async (tx) => {
            const originalUpdateMany = tx.userSubscription.updateMany.bind(tx.userSubscription);
            tx.userSubscription.updateMany = (async () => ({ count: 0 })) as any;
            try {
              await removePurchasedCredits(userId, 50, { tx });
            } finally {
              tx.userSubscription.updateMany = originalUpdateMany;
            }
          });
        },
        (err: Error) => {
          assert.match(err.message, /concurrent modification/i);
          return true;
        }
      );
    });

    console.log(`\n=== ALL ${passedTests}/${totalTests} SEC-01 TESTS PASSED ===\n`);
  } finally {
    if (context.originalSecret) process.env.RAZORPAY_WEBHOOK_SECRET = context.originalSecret;
    else delete process.env.RAZORPAY_WEBHOOK_SECRET;
    await cleanupTestData();
  }
}

main().catch((err) => {
  console.error("FATAL in test suite:", err);
  process.exit(1);
});
