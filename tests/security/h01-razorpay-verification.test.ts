/**
 * Security Test: H-01 — Razorpay Payment Verification Hardening
 *
 * Verifies that verifyAndProcessPayment() independently queries Razorpay's API
 * to verify payment capture status, amount, currency, and order_id before
 * entitlement fulfillment.
 *
 * Security invariants:
 *   - Razorpay credentials must be configured (fail-closed if missing)
 *   - Payment status must be "captured" (definitive mismatch → FAILED)
 *   - Amount must match exactly (definitive mismatch → FAILED)
 *   - Currency must match trusted DB value (definitive mismatch → FAILED)
 *   - Order ID must match (definitive mismatch → FAILED)
 *   - Temporary provider failures leave Payment PENDING (retry-safe)
 *   - No verification failure may reach entitlement fulfillment
 */

import crypto from "crypto";
import { enforceSafeTestDatabase } from "../helpers/test-db-guard";
import { prisma } from "../../lib/prisma";
import { verifyAndProcessPayment } from "../../lib/billing/payment-service";
import {
  getUserSubscription,
  setUserSubscriptionTier,
} from "../../lib/ai/subscription-engine";

interface TestContext {
  userIds: string[];
  paymentIds: string[];
  originalFetch: typeof global.fetch;
}

const context: TestContext = {
  userIds: [],
  paymentIds: [],
  originalFetch: global.fetch,
};

function createTestUserId(prefix: string): string {
  const id = `test_h01_${prefix}_${Date.now()}_${Math.random()
    .toString(36)
    .slice(2, 8)}`;
  context.userIds.push(id);
  return id;
}

async function cleanupTestData() {
  if (context.paymentIds.length > 0) {
    await prisma.payment.deleteMany({
      where: { id: { in: context.paymentIds } },
    });
  }
  if (context.userIds.length > 0) {
    await prisma.userSubscription.deleteMany({
      where: { userId: { in: context.userIds } },
    });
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

function generateTestSignature(
  orderId: string,
  paymentId: string,
  secret: string
): string {
  return crypto
    .createHmac("sha256", secret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");
}

function mockRazorpayAPI(response: any) {
  global.fetch = (async (url: string | URL | Request) => {
    const urlString = typeof url === "string" ? url : url.toString();
    if (urlString.includes("razorpay.com/v1/payments")) {
      return {
        ok: response.ok ?? true,
        status: response.status ?? 200,
        json: async () => response.data,
      } as Response;
    }
    throw new Error(`Unmocked external fetch blocked in test: ${urlString}`);
  }) as typeof global.fetch;
}

function mockRazorpayAPIError(errorType: "network" | "timeout" | "http_500") {
  global.fetch = (async (url: string | URL | Request) => {
    const urlString = typeof url === "string" ? url : url.toString();
    if (urlString.includes("razorpay.com/v1/payments")) {
      if (errorType === "network") {
        throw new Error("ECONNRESET");
      }
      if (errorType === "timeout") {
        const err = new Error("The operation was aborted");
        err.name = "AbortError";
        throw err;
      }
      if (errorType === "http_500") {
        return {
          ok: false,
          status: 500,
        } as Response;
      }
    }
    throw new Error(`Unmocked external fetch blocked in test: ${urlString}`);
  }) as typeof global.fetch;
}

function restoreFetch() {
  global.fetch = context.originalFetch;
}

async function main() {
  console.log(
    "=== H-01 SECURITY TEST: Razorpay Payment Verification Hardening ===\n"
  );
  enforceSafeTestDatabase("h01-razorpay-verification");

  const secret = "test_razorpay_secret_key_h01";
  const keyId = "rzp_test_h01_key";

  process.env.RAZORPAY_KEY_SECRET = secret;
  process.env.RAZORPAY_KEY_ID = keyId;

  try {
    // ---------------------------------------------------------------
    // SCENARIO 1: Payment status NOT "captured" → definitive mismatch
    // ---------------------------------------------------------------
    await runTest(
      "1. Razorpay status not captured → payment FAILED, no fulfillment",
      async () => {
        const userId = createTestUserId("status_not_captured");
        await setUserSubscriptionTier(userId, "FREE");

        const orderId = `order_h01_${Date.now()}_1`;
        const paymentId = `pay_h01_${Date.now()}_1`;
        const creditsToPurchase = 50;

        const payment = await prisma.payment.create({
          data: {
            userId,
            provider: "RAZORPAY",
            providerOrderId: orderId,
            amount: 49,
            currency: "INR",
            type: "CREDIT_PACK",
            creditsPurchased: creditsToPurchase,
            status: "PENDING",
          },
        });
        context.paymentIds.push(payment.id);

        const signature = generateTestSignature(orderId, paymentId, secret);

        mockRazorpayAPI({
          ok: true,
          data: {
            id: paymentId,
            status: "authorized", // NOT "captured"
            amount: 4900,
            currency: "INR",
            order_id: orderId,
          },
        });

        let errorCaught = false;
        try {
          await verifyAndProcessPayment({
            userId,
            orderId,
            paymentId,
            signature,
          });
        } catch (err: any) {
          errorCaught = true;
          assert(
            err.message === "Payment verification failed.",
            `Expected generic error, got "${err.message}"`
          );
        }

        restoreFetch();

        assert(errorCaught, "Verification should have thrown");

        const paymentDb = await prisma.payment.findUnique({
          where: { id: payment.id },
        });
        assert(
          paymentDb?.status === "FAILED",
          `Payment should be FAILED, got ${paymentDb?.status}`
        );

        const sub = await getUserSubscription(userId);
        assert(
          sub.extraCredits === 0,
          `No credits should be granted, got ${sub.extraCredits}`
        );

        console.log(
          "   ✓ Non-captured status → payment FAILED, no credits granted"
        );
      }
    );

    // ---------------------------------------------------------------
    // SCENARIO 2: Amount mismatch → definitive mismatch
    // ---------------------------------------------------------------
    await runTest(
      "2. Razorpay amount mismatch → payment FAILED, no fulfillment",
      async () => {
        const userId = createTestUserId("amount_mismatch");
        await setUserSubscriptionTier(userId, "FREE");

        const orderId = `order_h01_${Date.now()}_2`;
        const paymentId = `pay_h01_${Date.now()}_2`;
        const creditsToPurchase = 75;

        const payment = await prisma.payment.create({
          data: {
            userId,
            provider: "RAZORPAY",
            providerOrderId: orderId,
            amount: 99, // Expected 9900 paisa
            currency: "INR",
            type: "CREDIT_PACK",
            creditsPurchased: creditsToPurchase,
            status: "PENDING",
          },
        });
        context.paymentIds.push(payment.id);

        const signature = generateTestSignature(orderId, paymentId, secret);

        mockRazorpayAPI({
          ok: true,
          data: {
            id: paymentId,
            status: "captured",
            amount: 100, // WRONG amount (should be 9900)
            currency: "INR",
            order_id: orderId,
          },
        });

        let errorCaught = false;
        try {
          await verifyAndProcessPayment({
            userId,
            orderId,
            paymentId,
            signature,
          });
        } catch (err: any) {
          errorCaught = true;
          assert(
            err.message === "Payment verification failed.",
            `Expected generic error, got "${err.message}"`
          );
        }

        restoreFetch();

        assert(errorCaught, "Verification should have thrown");

        const paymentDb = await prisma.payment.findUnique({
          where: { id: payment.id },
        });
        assert(
          paymentDb?.status === "FAILED",
          `Payment should be FAILED, got ${paymentDb?.status}`
        );

        const sub = await getUserSubscription(userId);
        assert(
          sub.extraCredits === 0,
          `No credits should be granted, got ${sub.extraCredits}`
        );

        console.log(
          "   ✓ Amount mismatch → payment FAILED, no credits granted"
        );
      }
    );

    // ---------------------------------------------------------------
    // SCENARIO 3: Currency mismatch → definitive mismatch
    // ---------------------------------------------------------------
    await runTest(
      "3. Razorpay currency mismatch → payment FAILED, no fulfillment",
      async () => {
        const userId = createTestUserId("currency_mismatch");
        await setUserSubscriptionTier(userId, "FREE");

        const orderId = `order_h01_${Date.now()}_3`;
        const paymentId = `pay_h01_${Date.now()}_3`;
        const creditsToPurchase = 100;

        const payment = await prisma.payment.create({
          data: {
            userId,
            provider: "RAZORPAY",
            providerOrderId: orderId,
            amount: 499,
            currency: "INR",
            type: "CREDIT_PACK",
            creditsPurchased: creditsToPurchase,
            status: "PENDING",
          },
        });
        context.paymentIds.push(payment.id);

        const signature = generateTestSignature(orderId, paymentId, secret);

        mockRazorpayAPI({
          ok: true,
          data: {
            id: paymentId,
            status: "captured",
            amount: 49900,
            currency: "USD", // WRONG currency (should be INR)
            order_id: orderId,
          },
        });

        let errorCaught = false;
        try {
          await verifyAndProcessPayment({
            userId,
            orderId,
            paymentId,
            signature,
          });
        } catch (err: any) {
          errorCaught = true;
          assert(
            err.message === "Payment verification failed.",
            `Expected generic error, got "${err.message}"`
          );
        }

        restoreFetch();

        assert(errorCaught, "Verification should have thrown");

        const paymentDb = await prisma.payment.findUnique({
          where: { id: payment.id },
        });
        assert(
          paymentDb?.status === "FAILED",
          `Payment should be FAILED, got ${paymentDb?.status}`
        );

        const sub = await getUserSubscription(userId);
        assert(
          sub.extraCredits === 0,
          `No credits should be granted, got ${sub.extraCredits}`
        );

        console.log(
          "   ✓ Currency mismatch → payment FAILED, no credits granted"
        );
      }
    );

    // ---------------------------------------------------------------
    // SCENARIO 4: Order ID mismatch → definitive mismatch
    // ---------------------------------------------------------------
    await runTest(
      "4. Razorpay order_id mismatch → payment FAILED, no fulfillment",
      async () => {
        const userId = createTestUserId("order_mismatch");
        await setUserSubscriptionTier(userId, "FREE");

        const orderId = `order_h01_${Date.now()}_4`;
        const paymentId = `pay_h01_${Date.now()}_4`;
        const creditsToPurchase = 150;

        const payment = await prisma.payment.create({
          data: {
            userId,
            provider: "RAZORPAY",
            providerOrderId: orderId,
            amount: 149,
            currency: "INR",
            type: "CREDIT_PACK",
            creditsPurchased: creditsToPurchase,
            status: "PENDING",
          },
        });
        context.paymentIds.push(payment.id);

        const signature = generateTestSignature(orderId, paymentId, secret);

        mockRazorpayAPI({
          ok: true,
          data: {
            id: paymentId,
            status: "captured",
            amount: 14900,
            currency: "INR",
            order_id: "order_wrong_123", // WRONG order_id
          },
        });

        let errorCaught = false;
        try {
          await verifyAndProcessPayment({
            userId,
            orderId,
            paymentId,
            signature,
          });
        } catch (err: any) {
          errorCaught = true;
          assert(
            err.message === "Payment verification failed.",
            `Expected generic error, got "${err.message}"`
          );
        }

        restoreFetch();

        assert(errorCaught, "Verification should have thrown");

        const paymentDb = await prisma.payment.findUnique({
          where: { id: payment.id },
        });
        assert(
          paymentDb?.status === "FAILED",
          `Payment should be FAILED, got ${paymentDb?.status}`
        );

        const sub = await getUserSubscription(userId);
        assert(
          sub.extraCredits === 0,
          `No credits should be granted, got ${sub.extraCredits}`
        );

        console.log(
          "   ✓ Order ID mismatch → payment FAILED, no credits granted"
        );
      }
    );

    // ---------------------------------------------------------------
    // SCENARIO 5: Valid Razorpay response → successful fulfillment
    // ---------------------------------------------------------------
    await runTest(
      "5. Valid Razorpay verification → payment PAID, credits granted",
      async () => {
        const userId = createTestUserId("valid_payment");
        await setUserSubscriptionTier(userId, "FREE");

        const orderId = `order_h01_${Date.now()}_5`;
        const paymentId = `pay_h01_${Date.now()}_5`;
        const creditsToPurchase = 200;

        const payment = await prisma.payment.create({
          data: {
            userId,
            provider: "RAZORPAY",
            providerOrderId: orderId,
            amount: 199,
            currency: "INR",
            type: "CREDIT_PACK",
            creditsPurchased: creditsToPurchase,
            status: "PENDING",
          },
        });
        context.paymentIds.push(payment.id);

        const signature = generateTestSignature(orderId, paymentId, secret);

        mockRazorpayAPI({
          ok: true,
          data: {
            id: paymentId,
            status: "captured",
            amount: 19900, // Correct amount in paisa
            currency: "INR", // Correct currency
            order_id: orderId, // Correct order_id
          },
        });

        const result = await verifyAndProcessPayment({
          userId,
          orderId,
          paymentId,
          signature,
        });

        restoreFetch();

        assert(result.success === true, "Expected success");
        assert(
          result.alreadyProcessed === false,
          "Expected alreadyProcessed false"
        );

        const paymentDb = await prisma.payment.findUnique({
          where: { id: payment.id },
        });
        assert(
          paymentDb?.status === "PAID",
          `Payment should be PAID, got ${paymentDb?.status}`
        );

        const sub = await getUserSubscription(userId);
        assert(
          sub.extraCredits === creditsToPurchase,
          `Expected ${creditsToPurchase} credits, got ${sub.extraCredits}`
        );

        console.log(
          "   ✓ Valid Razorpay verification → payment PAID, credits granted"
        );
      }
    );

    // ---------------------------------------------------------------
    // SCENARIO 6: Temporary provider failure → payment remains PENDING
    // ---------------------------------------------------------------
    await runTest(
      "6. Razorpay network failure → payment remains PENDING for retry",
      async () => {
        const userId = createTestUserId("network_failure");
        await setUserSubscriptionTier(userId, "FREE");

        const orderId = `order_h01_${Date.now()}_6`;
        const paymentId = `pay_h01_${Date.now()}_6`;
        const creditsToPurchase = 80;

        const payment = await prisma.payment.create({
          data: {
            userId,
            provider: "RAZORPAY",
            providerOrderId: orderId,
            amount: 79,
            currency: "INR",
            type: "CREDIT_PACK",
            creditsPurchased: creditsToPurchase,
            status: "PENDING",
          },
        });
        context.paymentIds.push(payment.id);

        const signature = generateTestSignature(orderId, paymentId, secret);

        mockRazorpayAPIError("network");

        let errorCaught = false;
        try {
          await verifyAndProcessPayment({
            userId,
            orderId,
            paymentId,
            signature,
          });
        } catch (err: any) {
          errorCaught = true;
          assert(
            err.message.includes("temporarily unavailable"),
            `Expected temporary error, got "${err.message}"`
          );
        }

        restoreFetch();

        assert(errorCaught, "Verification should have thrown");

        const paymentDb = await prisma.payment.findUnique({
          where: { id: payment.id },
        });
        assert(
          paymentDb?.status === "PENDING",
          `Payment should remain PENDING for retry, got ${paymentDb?.status}`
        );

        const sub = await getUserSubscription(userId);
        assert(
          sub.extraCredits === 0,
          `No credits should be granted, got ${sub.extraCredits}`
        );

        console.log(
          "   ✓ Network failure → payment remains PENDING, no credits granted"
        );
      }
    );

    // ---------------------------------------------------------------
    // SCENARIO 7: Missing Razorpay credentials → fulfillment blocked
    // ---------------------------------------------------------------
    await runTest(
      "7. Missing Razorpay credentials → fulfillment blocked",
      async () => {
        const userId = createTestUserId("missing_creds");
        await setUserSubscriptionTier(userId, "FREE");

        const orderId = `order_h01_${Date.now()}_7`;
        const paymentId = `pay_h01_${Date.now()}_7`;
        const creditsToPurchase = 120;

        const payment = await prisma.payment.create({
          data: {
            userId,
            provider: "RAZORPAY",
            providerOrderId: orderId,
            amount: 99,
            currency: "INR",
            type: "CREDIT_PACK",
            creditsPurchased: creditsToPurchase,
            status: "PENDING",
          },
        });
        context.paymentIds.push(payment.id);

        const signature = generateTestSignature(orderId, paymentId, secret);

        // Temporarily remove credentials
        const savedKey = process.env.RAZORPAY_KEY_ID;
        const savedSecret = process.env.RAZORPAY_KEY_SECRET;
        delete process.env.RAZORPAY_KEY_ID;
        delete process.env.RAZORPAY_KEY_SECRET;

        let errorCaught = false;
        try {
          await verifyAndProcessPayment({
            userId,
            orderId,
            paymentId,
            signature,
          });
        } catch (err: any) {
          errorCaught = true;
          assert(
            err.message.includes("configuration"),
            `Expected configuration error, got "${err.message}"`
          );
        }

        // Restore credentials
        process.env.RAZORPAY_KEY_ID = savedKey;
        process.env.RAZORPAY_KEY_SECRET = savedSecret;

        assert(errorCaught, "Verification should have thrown");

        const paymentDb = await prisma.payment.findUnique({
          where: { id: payment.id },
        });
        assert(
          paymentDb?.status === "PENDING",
          `Payment should remain PENDING, got ${paymentDb?.status}`
        );

        const sub = await getUserSubscription(userId);
        assert(
          sub.extraCredits === 0,
          `No credits should be granted, got ${sub.extraCredits}`
        );

        console.log(
          "   ✓ Missing credentials → fulfillment blocked, payment PENDING"
        );
      }
    );

    // ---------------------------------------------------------------
    // SCENARIO 8: Retry after temporary failure succeeds
    // ---------------------------------------------------------------
    await runTest(
      "8. Retry after temporary failure → successful fulfillment",
      async () => {
        const userId = createTestUserId("retry_success");
        await setUserSubscriptionTier(userId, "FREE");

        const orderId = `order_h01_${Date.now()}_8`;
        const paymentId = `pay_h01_${Date.now()}_8`;
        const creditsToPurchase = 90;

        const payment = await prisma.payment.create({
          data: {
            userId,
            provider: "RAZORPAY",
            providerOrderId: orderId,
            amount: 89,
            currency: "INR",
            type: "CREDIT_PACK",
            creditsPurchased: creditsToPurchase,
            status: "PENDING",
          },
        });
        context.paymentIds.push(payment.id);

        const signature = generateTestSignature(orderId, paymentId, secret);

        // First attempt: temporary failure
        mockRazorpayAPIError("timeout");

        let errorCaught = false;
        try {
          await verifyAndProcessPayment({
            userId,
            orderId,
            paymentId,
            signature,
          });
        } catch (err: any) {
          errorCaught = true;
        }

        restoreFetch();
        assert(errorCaught, "First attempt should fail");

        // Verify payment is still PENDING
        let paymentDb = await prisma.payment.findUnique({
          where: { id: payment.id },
        });
        assert(
          paymentDb?.status === "PENDING",
          "Payment should be PENDING after temporary failure"
        );

        // Second attempt: success
        mockRazorpayAPI({
          ok: true,
          data: {
            id: paymentId,
            status: "captured",
            amount: 8900,
            currency: "INR",
            order_id: orderId,
          },
        });

        const result = await verifyAndProcessPayment({
          userId,
          orderId,
          paymentId,
          signature,
        });

        restoreFetch();

        assert(result.success === true, "Retry should succeed");

        paymentDb = await prisma.payment.findUnique({
          where: { id: payment.id },
        });
        assert(
          paymentDb?.status === "PAID",
          `Payment should be PAID after retry, got ${paymentDb?.status}`
        );

        const sub = await getUserSubscription(userId);
        assert(
          sub.extraCredits === creditsToPurchase,
          `Expected ${creditsToPurchase} credits after retry, got ${sub.extraCredits}`
        );

        console.log(
          "   ✓ Temporary failure → retry succeeds with correct fulfillment"
        );
      }
    );

    console.log("\n=== ALL H-01 SECURITY TESTS PASSED ===");
    console.log("\nSummary:");
    console.log(
      "  ✓ Non-captured status → payment FAILED, no fulfillment"
    );
    console.log(
      "  ✓ Amount mismatch → payment FAILED, no fulfillment"
    );
    console.log(
      "  ✓ Currency mismatch → payment FAILED, no fulfillment"
    );
    console.log(
      "  ✓ Order ID mismatch → payment FAILED, no fulfillment"
    );
    console.log(
      "  ✓ Valid Razorpay verification → successful fulfillment"
    );
    console.log(
      "  ✓ Network failure → payment remains PENDING for retry"
    );
    console.log(
      "  ✓ Missing credentials → fulfillment blocked"
    );
    console.log(
      "  ✓ Retry after temporary failure succeeds"
    );
    console.log(
      "\nSecurity fix: Razorpay API verification is mandatory with fail-closed behavior."
    );
    console.log(
      "Definitive mismatches mark payment FAILED; temporary failures leave PENDING for retry."
    );
  } finally {
    await cleanupTestData();
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("Security test execution failed:", err);
  restoreFetch();
  process.exit(1);
});
