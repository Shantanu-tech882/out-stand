/**
 * tests/security/sec03-order-creation.test.ts
 *
 * Security Regression Test Suite: Genuine Razorpay Order Creation (SEC-03)
 *
 * Verifies that:
 * 1. createPaymentOrder calls POST https://api.razorpay.com/v1/orders with HTTP Basic Auth.
 * 2. Amount in paise (price * 100) and currency "INR" are sent authoritatively (PRO: ₹399, ULTRA: ₹899, Packs: ₹100/₹200/₹350/₹800).
 * 3. The genuine order ID (order_...) returned by Razorpay is stored in Payment.providerOrderId and returned.
 * 4. Missing credentials fail closed with an explicit error without contacting API or creating records.
 * 5. Provider HTTP error (e.g. 500) fails cleanly without creating any orphan PENDING payment record.
 * 6. Provider network timeout fails cleanly without creating any orphan PENDING payment record.
 * 7. Malformed provider response fails cleanly without creating any orphan PENDING payment record.
 * 8. Authenticated user ownership is preserved and no entitlement is granted at order creation time.
 */

import assert from "node:assert/strict";
import { enforceSafeTestDatabase, getSafeTestDbUrlOrSkip } from "../helpers/test-db-guard";

// ---------------------------------------------------------------------------
// In-Memory Mock Prisma for Environments Without Local PostgreSQL
// ---------------------------------------------------------------------------

interface MockPaymentRow {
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

interface MockSubRow {
  id: string;
  userId: string;
  tier: string;
  monthlyCredits: number;
  extraCredits: number;
  pendingCredits: number;
  version: number;
  renewsAt: Date;
  activePaymentId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const mockPayments = new Map<string, MockPaymentRow>();
const mockSubs = new Map<string, MockSubRow>();

const mockPrisma: any = {
  payment: {
    create: async ({ data }: any) => {
      const p: MockPaymentRow = {
        id: data.id || `pmt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        userId: data.userId,
        provider: data.provider || "RAZORPAY",
        providerPaymentId: data.providerPaymentId ?? null,
        providerOrderId: data.providerOrderId ?? null,
        amount: data.amount,
        currency: data.currency || "INR",
        type: data.type,
        tier: data.tier ?? null,
        creditsPurchased: data.creditsPurchased ?? null,
        status: data.status || "PENDING",
        metadata: data.metadata ?? null,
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
    count: async ({ where }: any) => {
      let c = 0;
      for (const p of Array.from(mockPayments.values())) {
        if (where?.userId && p.userId !== where.userId) continue;
        c++;
      }
      return c;
    },
    deleteMany: async ({ where }: any) => {
      let c = 0;
      if (where?.id?.in) {
        for (const id of where.id.in) {
          if (mockPayments.delete(id)) c++;
        }
      }
      return { count: c };
    },
  },
  userSubscription: {
    findUnique: async ({ where }: any) => {
      const s = mockSubs.get(where.userId);
      return s ? { ...s } : null;
    },
    create: async ({ data }: any) => {
      const s: MockSubRow = {
        id: `sub_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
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
      mockSubs.set(data.userId, s);
      return { ...s };
    },
    deleteMany: async ({ where }: any) => {
      let c = 0;
      if (where?.userId?.in) {
        for (const uid of where.userId.in) {
          if (mockSubs.delete(uid)) c++;
        }
      }
      return { count: c };
    },
  },
  aIUsageLog: {
    aggregate: async () => ({ _sum: { creditsUsed: 0 } }),
  },
  aICreditReservation: {
    aggregate: async () => ({ _sum: { creditsReserved: 0 } }),
  },
};

const useLiveDatabase = (() => {
  const safeUrl = getSafeTestDbUrlOrSkip("sec03-order-creation");
  if (!safeUrl) return false;
  enforceSafeTestDatabase("sec03-order-creation");
  return true;
})();

if (!useLiveDatabase) {
  (globalThis as any).prisma = mockPrisma;
}

interface TestContext {
  userIds: string[];
  paymentIds: string[];
  originalFetch: typeof global.fetch;
  originalKeyId?: string;
  originalKeySecret?: string;
}

const context: TestContext = {
  userIds: [],
  paymentIds: [],
  originalFetch: global.fetch,
  originalKeyId: process.env.RAZORPAY_KEY_ID,
  originalKeySecret: process.env.RAZORPAY_KEY_SECRET,
};

function createTestUserId(prefix: string): string {
  const id = `test_sec03_${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  context.userIds.push(id);
  return id;
}

let prisma: any;

async function cleanupTestData() {
  if (!prisma) return;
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
  console.log("=== SEC-03: GENUINE RAZORPAY ORDER CREATION SECURITY TESTS ===\n");
  if (useLiveDatabase) {
    console.log("Database Backend: Live Isolated PostgreSQL (TEST_DATABASE_URL verified)\n");
  } else {
    console.log("Database Backend: In-Memory Mock (TEST_DATABASE_URL not set)\n");
  }

  const prismaMod = await import("../../lib/prisma");
  prisma = prismaMod.prisma;
  const { createPaymentOrder } = await import("../../lib/billing/payment-service");
  const { getUserSubscription } = await import("../../lib/ai/subscription-engine");

  const testKeyId = "rzp_test_sec03_key";
  const testKeySecret = "test_sec03_secret_123456789";

  try {
    // -------------------------------------------------------------------------
    // TEST 1: Authentic Order Creation with Current Pricing (PRO ₹399, ULTRA ₹899)
    // -------------------------------------------------------------------------
    await runTest("1. createPaymentOrder calls Razorpay API and persists genuine order ID with current subscription pricing", async () => {
      process.env.RAZORPAY_KEY_ID = testKeyId;
      process.env.RAZORPAY_KEY_SECRET = testKeySecret;

      const userId = createTestUserId("genuine_order");
      const expectedRazorpayOrderId = `order_rzp_mock_${Date.now()}`;
      const captured: { request?: { url: string; method: string; authHeader?: string; body: any } } = {};

      global.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
        const urlStr = typeof url === "string" ? url : url.toString();
        if (urlStr.includes("api.razorpay.com/v1/orders")) {
          const body = init?.body ? JSON.parse(init.body as string) : null;
          captured.request = {
            url: urlStr,
            method: init?.method || "GET",
            authHeader: (init?.headers as Record<string, string>)?.["Authorization"],
            body,
          };
          return {
            ok: true,
            status: 200,
            json: async () => ({
              id: expectedRazorpayOrderId,
              entity: "order",
              amount: body.amount,
              currency: body.currency,
              status: "created",
            }),
          } as Response;
        }
        throw new Error(`Unmocked external fetch blocked in test: ${urlStr}`);
      }) as typeof global.fetch;

      const result = await createPaymentOrder({
        userId,
        type: "SUBSCRIPTION",
        tier: "PRO",
      });

      // Verify returned fields (PRO = ₹399)
      assert.strictEqual(result.orderId, expectedRazorpayOrderId);
      assert.strictEqual(result.amount, 399);
      assert.strictEqual(result.currency, "INR");
      assert.strictEqual(result.keyId, testKeyId);

      // Verify captured API request
      assert.ok(captured.request, "Razorpay API should have been called");
      assert.strictEqual(captured.request.method, "POST");
      assert.strictEqual(
        captured.request.authHeader,
        `Basic ${Buffer.from(`${testKeyId}:${testKeySecret}`).toString("base64")}`
      );
      assert.strictEqual(captured.request.body.amount, 39900); // ₹399 * 100 paise
      assert.strictEqual(captured.request.body.currency, "INR");
      assert.strictEqual(captured.request.body.notes.userId, userId);

      // Verify database record
      const dbPayment = await prisma.payment.findUnique({
        where: { providerOrderId: expectedRazorpayOrderId },
      });
      assert.ok(dbPayment, "Payment record must exist in DB with genuine providerOrderId");
      context.paymentIds.push(dbPayment.id);

      assert.strictEqual(dbPayment.userId, userId);
      assert.strictEqual(dbPayment.status, "PENDING");
      assert.strictEqual(dbPayment.amount, 399);
      assert.strictEqual(dbPayment.type, "SUBSCRIPTION");

      // Verify NO entitlement is granted at order creation time
      const sub = await getUserSubscription(userId);
      assert.strictEqual(sub.tier, "FREE", "User tier must remain FREE before payment verification");
      assert.strictEqual(sub.extraCredits, 0);

      // Verify ULTRA tier (₹899 = 89900 paise)
      const ultraOrderId = `order_rzp_ultra_${Date.now()}`;
      global.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
        const urlStr = typeof url === "string" ? url : url.toString();
        if (urlStr.includes("api.razorpay.com/v1/orders")) {
          const body = init?.body ? JSON.parse(init.body as string) : null;
          captured.request = {
            url: urlStr,
            method: init?.method || "GET",
            authHeader: (init?.headers as Record<string, string>)?.["Authorization"],
            body,
          };
          return {
            ok: true,
            status: 200,
            json: async () => ({
              id: ultraOrderId,
              entity: "order",
              amount: body.amount,
              currency: body.currency,
              status: "created",
            }),
          } as Response;
        }
        throw new Error(`Unmocked external fetch blocked in test: ${urlStr}`);
      }) as typeof global.fetch;

      const ultraUserId = createTestUserId("ultra_order");
      const ultraResult = await createPaymentOrder({
        userId: ultraUserId,
        type: "SUBSCRIPTION",
        tier: "ULTRA",
      });
      assert.strictEqual(ultraResult.amount, 899);
      assert.strictEqual(captured.request?.body.amount, 89900);
      const ultraDb = await prisma.payment.findUnique({ where: { providerOrderId: ultraOrderId } });
      if (ultraDb) context.paymentIds.push(ultraDb.id);
    });

    // -------------------------------------------------------------------------
    // TEST 2: Credit Pack Order Creation in Paise (₹100 / ₹200 / ₹350 / ₹800)
    // -------------------------------------------------------------------------
    await runTest("2. createPaymentOrder for all credit packs calculates exact paise", async () => {
      process.env.RAZORPAY_KEY_ID = testKeyId;
      process.env.RAZORPAY_KEY_SECRET = testKeySecret;

      const packs = [
        { id: "pack-50", expectedInr: 100, expectedPaise: 10000, credits: 50 },
        { id: "pack-100", expectedInr: 200, expectedPaise: 20000, credits: 100 },
        { id: "pack-200", expectedInr: 350, expectedPaise: 35000, credits: 200 },
        { id: "pack-500", expectedInr: 800, expectedPaise: 80000, credits: 500 },
      ];

      for (const pack of packs) {
        const userId = createTestUserId(`pack_${pack.id}`);
        const expectedOrderId = `order_${pack.id}_${Date.now()}`;
        let capturedBody: any = null;

        global.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
          const urlStr = typeof url === "string" ? url : url.toString();
          if (urlStr.includes("api.razorpay.com/v1/orders")) {
            capturedBody = init?.body ? JSON.parse(init.body as string) : null;
            return {
              ok: true,
              status: 200,
              json: async () => ({
                id: expectedOrderId,
                entity: "order",
                amount: capturedBody.amount,
                currency: capturedBody.currency,
                status: "created",
              }),
            } as Response;
          }
          throw new Error(`Unmocked external fetch blocked in test: ${urlStr}`);
        }) as typeof global.fetch;

        const result = await createPaymentOrder({
          userId,
          type: "CREDIT_PACK",
          creditPackId: pack.id,
        });

        assert.strictEqual(result.orderId, expectedOrderId);
        assert.strictEqual(result.amount, pack.expectedInr);
        assert.strictEqual(capturedBody.amount, pack.expectedPaise);

        const dbPayment = await prisma.payment.findUnique({
          where: { providerOrderId: expectedOrderId },
        });
        assert.ok(dbPayment);
        context.paymentIds.push(dbPayment.id);
        assert.strictEqual(dbPayment.creditsPurchased, pack.credits);
      }
    });

    // -------------------------------------------------------------------------
    // TEST 3: Fail-Closed on Missing Credentials
    // -------------------------------------------------------------------------
    await runTest("3. Fails closed with configuration error if credentials missing", async () => {
      delete process.env.RAZORPAY_KEY_ID;
      delete process.env.RAZORPAY_KEY_SECRET;

      const userId = createTestUserId("missing_creds");

      await assert.rejects(
        async () => {
          await createPaymentOrder({
            userId,
            type: "SUBSCRIPTION",
            tier: "PRO",
          });
        },
        (err: Error) => {
          assert.match(err.message, /gateway configuration is required/i);
          return true;
        }
      );

      // Verify NO orphaned payment record was created
      const count = await prisma.payment.count({ where: { userId } });
      assert.strictEqual(count, 0, "No Payment record should exist when credentials missing");
    });

    // -------------------------------------------------------------------------
    // TEST 4: Gateway Provider Error Does Not Leave Orphaned Records
    // -------------------------------------------------------------------------
    await runTest("4. Provider HTTP error fails cleanly without leaving orphan PENDING record", async () => {
      process.env.RAZORPAY_KEY_ID = testKeyId;
      process.env.RAZORPAY_KEY_SECRET = testKeySecret;

      const userId = createTestUserId("provider_error");

      global.fetch = (async (url: string | URL | Request) => {
        const urlStr = typeof url === "string" ? url : url.toString();
        if (urlStr.includes("api.razorpay.com/v1/orders")) {
          return {
            ok: false,
            status: 400,
            json: async () => ({
              error: {
                code: "BAD_REQUEST_ERROR",
                description: "Account inactive",
              },
            }),
          } as Response;
        }
        throw new Error(`Unmocked external fetch blocked in test: ${urlStr}`);
      }) as typeof global.fetch;

      await assert.rejects(
        async () => {
          await createPaymentOrder({
            userId,
            type: "SUBSCRIPTION",
            tier: "PRO",
          });
        },
        (err: Error) => {
          assert.match(err.message, /Payment gateway order creation failed/i);
          return true;
        }
      );

      // Verify NO record created
      const count = await prisma.payment.count({ where: { userId } });
      assert.strictEqual(count, 0, "No orphaned PENDING payment record should exist on provider failure");
    });

    // -------------------------------------------------------------------------
    // TEST 5: Gateway Timeout Fails Cleanly Without Orphaned Records
    // -------------------------------------------------------------------------
    await runTest("5. Provider timeout fails cleanly without leaving orphan PENDING record", async () => {
      process.env.RAZORPAY_KEY_ID = testKeyId;
      process.env.RAZORPAY_KEY_SECRET = testKeySecret;

      const userId = createTestUserId("timeout_error");

      global.fetch = (async (url: string | URL | Request) => {
        const urlStr = typeof url === "string" ? url : url.toString();
        if (urlStr.includes("api.razorpay.com/v1/orders")) {
          const abortErr = new Error("The operation was aborted");
          abortErr.name = "AbortError";
          throw abortErr;
        }
        throw new Error(`Unmocked external fetch blocked in test: ${urlStr}`);
      }) as typeof global.fetch;

      await assert.rejects(
        async () => {
          await createPaymentOrder({
            userId,
            type: "SUBSCRIPTION",
            tier: "PRO",
          });
        },
        (err: Error) => {
          assert.match(err.message, /timed out/i);
          return true;
        }
      );

      // Verify NO record created
      const count = await prisma.payment.count({ where: { userId } });
      assert.strictEqual(count, 0, "No orphaned record should exist on timeout");
    });

    // -------------------------------------------------------------------------
    // TEST 6: Malformed Provider Response Handled
    // -------------------------------------------------------------------------
    await runTest("6. Malformed provider response (missing order id) fails safely", async () => {
      process.env.RAZORPAY_KEY_ID = testKeyId;
      process.env.RAZORPAY_KEY_SECRET = testKeySecret;

      const userId = createTestUserId("malformed_resp");

      global.fetch = (async (url: string | URL | Request) => {
        const urlStr = typeof url === "string" ? url : url.toString();
        if (urlStr.includes("api.razorpay.com/v1/orders")) {
          return {
            ok: true,
            status: 200,
            json: async () => ({ id: "invalid_id_format" }), // missing "order_" prefix
          } as Response;
        }
        throw new Error(`Unmocked external fetch blocked in test: ${urlStr}`);
      }) as typeof global.fetch;

      await assert.rejects(
        async () => {
          await createPaymentOrder({
            userId,
            type: "SUBSCRIPTION",
            tier: "PRO",
          });
        },
        (err: Error) => {
          assert.match(err.message, /Invalid response received from payment gateway/i);
          return true;
        }
      );

      const count = await prisma.payment.count({ where: { userId } });
      assert.strictEqual(count, 0);
    });

    console.log(`\n=== ALL ${passedTests}/${totalTests} SEC-03 TESTS PASSED ===\n`);
  } finally {
    global.fetch = context.originalFetch;
    if (context.originalKeyId) process.env.RAZORPAY_KEY_ID = context.originalKeyId;
    else delete process.env.RAZORPAY_KEY_ID;
    if (context.originalKeySecret) process.env.RAZORPAY_KEY_SECRET = context.originalKeySecret;
    else delete process.env.RAZORPAY_KEY_SECRET;
    await cleanupTestData();
  }
}

main().catch((err) => {
  console.error("FATAL in test suite:", err);
  process.exit(1);
});
