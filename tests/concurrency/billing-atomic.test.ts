import crypto from "crypto";
import { enforceSafeTestDatabase } from "../helpers/test-db-guard";
import { prisma } from "../../lib/prisma";
import { verifyAndProcessPayment } from "../../lib/billing/payment-service";
import {
  getUserSubscription,
  setUserSubscriptionTier,
  addPurchasedCredits,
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
  const id = `test_bill_${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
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
 * Mock Razorpay payment API to return a synthetic captured payment
 * that matches the server-authoritative values expected by verifyAndProcessPayment.
 * No artificial delays — both concurrent threads will call the API and receive
 * the mocked response simultaneously, preserving genuine concurrency behavior.
 */
function mockRazorpayPaymentAPI(
  orderId: string,
  amount: number,
  currency: string,
  paymentId: string
) {
  global.fetch = (async (url: string | URL | Request) => {
    const urlString = typeof url === "string" ? url : url.toString();
    if (urlString.includes("razorpay.com/v1/payments")) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          id: paymentId,
          status: "captured",
          order_id: orderId,
          amount: Math.round(amount * 100),
          currency: currency,
        }),
      } as Response;
    }
    throw new Error(`Unmocked external fetch blocked in test: ${urlString}`);
  }) as typeof global.fetch;
}

function restoreFetch() {
  global.fetch = context.originalFetch;
}

async function main() {
  console.log("=== STARTING ATOMIC BILLING & CONCURRENCY TEST SUITE ===\n");
  enforceSafeTestDatabase("billing-atomic");

  const secret = "test_razorpay_secret_key_123456789";
  process.env.RAZORPAY_KEY_SECRET = secret;
  process.env.RAZORPAY_KEY_ID = "rzp_test_mock_id";

  try {
    // -------------------------------------------------------------
    // SCENARIO 1: Successful atomic transaction => PAID + Entitlement
    // -------------------------------------------------------------
    await runTest("1. Successful transaction grants credits and marks PAID atomically", async () => {
      const userId = createTestUserId("success");
      await setUserSubscriptionTier(userId, "FREE");

      const orderId = `order_test_${Date.now()}_1`;
      const paymentId = `pay_test_${Date.now()}_1`;
      const creditsToPurchase = 100;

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

      // Scenario 1 is single-threaded, no barrier needed
      mockRazorpayPaymentAPI(orderId, payment.amount, payment.currency, paymentId);

      const signature = crypto
        .createHmac("sha256", secret)
        .update(`${orderId}|${paymentId}`)
        .digest("hex");

      const res = await verifyAndProcessPayment({
        userId,
        orderId,
        paymentId,
        signature,
      });

      assert(res.success === true, "Expected success to be true");
      assert(res.alreadyProcessed === false, "Expected alreadyProcessed to be false");

      const paymentDb = await prisma.payment.findUnique({ where: { id: payment.id } });
      assert(paymentDb?.status === "PAID", `Expected status PAID, got ${paymentDb?.status}`);
      assert(paymentDb?.providerPaymentId === paymentId, "Expected providerPaymentId to match");

      const subDb = await getUserSubscription(userId);
      assert(subDb.extraCredits === creditsToPurchase, `Expected ${creditsToPurchase} extraCredits, got ${subDb.extraCredits}`);
    });

    // -------------------------------------------------------------
    // SCENARIO 2: Fulfillment failure rolls back transaction to PENDING
    // -------------------------------------------------------------
    await runTest("2. Fulfillment failure inside transaction rolls back Payment.status to PENDING", async () => {
      const userId = createTestUserId("rollback");
      await setUserSubscriptionTier(userId, "FREE");

      const orderId = `order_test_${Date.now()}_2`;
      const paymentId = `pay_test_${Date.now()}_2`;

      const payment = await prisma.payment.create({
        data: {
          userId,
          provider: "RAZORPAY",
          providerOrderId: orderId,
          amount: 49,
          currency: "INR",
          type: "CREDIT_PACK",
          creditsPurchased: 50,
          status: "PENDING",
        },
      });
      context.paymentIds.push(payment.id);

      let txThrew = false;
      try {
        await prisma.$transaction(async (tx) => {
          await tx.payment.updateMany({
            where: { id: payment.id, status: { not: "PAID" } },
            data: { status: "PAID", providerPaymentId: paymentId },
          });

          // Simulate an unexpected failure during fulfillment
          throw new Error("Simulated fulfillment crash inside transaction");
        });
      } catch (err: any) {
        if (err.message.includes("Simulated fulfillment crash")) {
          txThrew = true;
        }
      }

      assert(txThrew, "Transaction was expected to throw");

      // Verify the payment row was rolled back and is STILL PENDING
      const paymentDb = await prisma.payment.findUnique({ where: { id: payment.id } });
      assert(paymentDb?.status === "PENDING", `Expected status PENDING after rollback, got ${paymentDb?.status}`);
      assert(paymentDb?.providerPaymentId === null, "Expected providerPaymentId to remain null");

      const subDb = await getUserSubscription(userId);
      assert(subDb.extraCredits === 0, `Expected 0 extraCredits after rollback, got ${subDb.extraCredits}`);
    });

    // -------------------------------------------------------------
    // SCENARIO 3: Concurrent verify and webhook => exactly once entitlement
    // -------------------------------------------------------------
    await runTest("3. Concurrent verify & webhook calls fulfill entitlement exactly once", async () => {
      const userId = createTestUserId("concurrent");
      await setUserSubscriptionTier(userId, "FREE");

      const orderId = `order_test_${Date.now()}_3`;
      const paymentId = `pay_test_${Date.now()}_3`;
      const creditsToPurchase = 75;

      const payment = await prisma.payment.create({
        data: {
          userId,
          provider: "RAZORPAY",
          providerOrderId: orderId,
          amount: 75,
          currency: "INR",
          type: "CREDIT_PACK",
          creditsPurchased: creditsToPurchase,
          status: "PENDING",
        },
      });
      context.paymentIds.push(payment.id);

      const signature = crypto
        .createHmac("sha256", secret)
        .update(`${orderId}|${paymentId}`)
        .digest("hex");

      // Mock Razorpay API for both concurrent threads
      mockRazorpayPaymentAPI(orderId, payment.amount, payment.currency, paymentId);

      // Thread A: verify-payment route logic
      const threadVerify = async () => {
        return verifyAndProcessPayment({
          userId,
          orderId,
          paymentId,
          signature,
        });
      };

      // Thread B: webhook route logic
      const threadWebhook = async () => {
        let fulfilled = false;
        await prisma.$transaction(async (tx) => {
          const updateResult = await tx.payment.updateMany({
            where: { id: payment.id, status: "PENDING" },
            data: { status: "PAID", providerPaymentId: paymentId },
          });

          if (updateResult.count > 0) {
            await addPurchasedCredits(userId, creditsToPurchase, { tx });
            fulfilled = true;
          }
        });
        return { fulfilled };
      };

      // Run both concurrently
      const [resVerify, resWebhook] = await Promise.all([threadVerify(), threadWebhook()]);

      const fulfillmentCount =
        (resVerify.alreadyProcessed ? 0 : 1) + (resWebhook.fulfilled ? 1 : 0);

      assert(
        fulfillmentCount === 1,
        `Expected exactly 1 fulfillment between concurrent verify and webhook, got ${fulfillmentCount}`
      );

      const subDb = await getUserSubscription(userId);
      assert(
        subDb.extraCredits === creditsToPurchase,
        `Expected ${creditsToPurchase} extraCredits, got ${subDb.extraCredits}`
      );
    });

    // -------------------------------------------------------------
    // SCENARIO 4: Retry after failed transaction => successful fulfillment
    // -------------------------------------------------------------
    await runTest("4. Retry after failed transaction successfully fulfills entitlement", async () => {
      const userId = createTestUserId("retry");
      await setUserSubscriptionTier(userId, "FREE");

      const orderId = `order_test_${Date.now()}_4`;
      const paymentId = `pay_test_${Date.now()}_4`;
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

      // Attempt 1: Fails during fulfillment and rolls back
      try {
        await prisma.$transaction(async (tx) => {
          await tx.payment.updateMany({
            where: { id: payment.id, status: { not: "PAID" } },
            data: { status: "PAID", providerPaymentId: paymentId },
          });
          throw new Error("Temporary DB glitch on attempt 1");
        });
      } catch {
        // Expected failure
      }

      // Check that payment stayed PENDING
      const paymentAfterFail = await prisma.payment.findUnique({ where: { id: payment.id } });
      assert(paymentAfterFail?.status === "PENDING", "Payment should remain PENDING after fail");

      // Attempt 2: Retry succeeds
      // Single-threaded retry, no barrier needed
      mockRazorpayPaymentAPI(orderId, payment.amount, payment.currency, paymentId);

      const signature = crypto
        .createHmac("sha256", secret)
        .update(`${orderId}|${paymentId}`)
        .digest("hex");

      const retryRes = await verifyAndProcessPayment({
        userId,
        orderId,
        paymentId,
        signature,
      });

      assert(retryRes.success === true, "Expected retry to succeed");
      assert(retryRes.alreadyProcessed === false, "Expected retry to fulfill");

      const finalPayment = await prisma.payment.findUnique({ where: { id: payment.id } });
      assert(finalPayment?.status === "PAID", "Payment must be PAID after retry");

      const finalSub = await getUserSubscription(userId);
      assert(
        finalSub.extraCredits === creditsToPurchase,
        `Expected ${creditsToPurchase} extraCredits, got ${finalSub.extraCredits}`
      );
    });

    console.log("\n=== ALL BILLING ATOMICITY & CONCURRENCY TESTS PASSED! ===");
  } finally {
    restoreFetch();
    await cleanupTestData();
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("Test execution failed:", err);
  process.exit(1);
});
