/**
 * Security Test: N-01/N-02 — Genuine Razorpay Orders API + Timing-Safe HMAC
 *
 * Regression tests for the N-01 (local order ID) and N-02 (plain !== HMAC
 * comparison) remediations in lib/billing/payment-service.ts.
 *
 * Security invariants:
 *   - createPaymentOrder() MUST call POST https://api.razorpay.com/v1/orders
 *     and use the provider-issued order ID. A locally fabricated order ID
 *     (e.g. order_<timestamp>_<hex>) must never be produced or returned.
 *   - Order creation fails closed without RAZORPAY_KEY_ID/RAZORPAY_KEY_SECRET.
 *   - Payment verification requires the provider order_id to match exactly.
 *   - HMAC comparison is timing-safe with an equal-length guard; malformed or
 *     different-length signatures fail cleanly (false) instead of throwing.
 *   - Concurrent verify + webhook fulfillment remains exactly-once.
 *   - refund.processed webhook moves PAID→REFUNDED and revokes entitlement.
 *
 * HOW TO RUN:
 *   Pure unit tests (Part A, mocked fetch, no DB connection):
 *     DATABASE_URL="postgresql://user:pass@localhost:5432/dummy" \
 *       npx tsx tests/security/n01-razorpay-orders-api.test.ts
 *   (Part A never opens a DB connection; DATABASE_URL only needs to be set
 *   so the Prisma client can be constructed.)
 *
 *   DB-backed tests (Part B, follows the h01 pattern — creates and cleans up
 *   its own test rows; run ONLY against a non-production test database):
 *     N01_DB_TESTS=1 DATABASE_URL="<test database url>" \
 *       npx tsx tests/security/n01-razorpay-orders-api.test.ts
 */

import crypto from "crypto";
import { prisma } from "../../lib/prisma";
import {
  createPaymentOrder,
  createRazorpayOrder,
  verifyAndProcessPayment,
  verifyRazorpayCheckoutSignature,
} from "../../lib/billing/payment-service";
// Actual webhook route handler (not a mock) for the verify/webhook race (B7)
// and the refund-webhook (B8) scenarios. The route file itself is not modified.
import { POST as webhookPOST } from "../../app/api/billing/webhook/route";
import {
  getUserSubscription,
  setUserSubscriptionTier,
} from "../../lib/ai/subscription-engine";

interface TestContext {
  userIds: string[];
  paymentIds: string[];
  originalFetch: typeof global.fetch;
  originalKeyId: string | undefined;
  originalKeySecret: string | undefined;
}

const context: TestContext = {
  userIds: [],
  paymentIds: [],
  originalFetch: global.fetch,
  originalKeyId: process.env.RAZORPAY_KEY_ID,
  originalKeySecret: process.env.RAZORPAY_KEY_SECRET,
};

const TEST_KEY_ID = "rzp_test_n01_key";
const TEST_SECRET = "test_razorpay_secret_key_n01";
// Realistic provider-issued order ID shape (never matches the old local pattern).
const PROVIDER_ORDER_ID = "order_N01ProvId9xQ2";

/**
 * Unique provider-issued order ID per DB scenario.
 * Payment.providerOrderId is unique, so each DB-backed scenario needs its own
 * order ID to avoid P2002 collisions between scenarios.
 */
function dbOrderId(tag: string): string {
  return `order_N01_${tag}_${Date.now().toString(36)}${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}

function createTestUserId(prefix: string): string {
  const id = `test_n01_${prefix}_${Date.now()}_${Math.random()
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

/** Records every fetch call; routes canned responses by URL. */
interface RecordedCall {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: any;
}
const recordedCalls: RecordedCall[] = [];
let ordersApiResponse: any = { id: PROVIDER_ORDER_ID };
let paymentsApiResponse: any = null;

function installFetchMock() {
  recordedCalls.length = 0;
  global.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    const urlString = typeof url === "string" ? url : url.toString();
    const method = (init?.method || "GET").toUpperCase();
    const headers = { ...((init?.headers as Record<string, string>) || {}) };
    let body: any = undefined;
    try {
      body = init?.body ? JSON.parse(init.body as string) : undefined;
    } catch {
      body = init?.body;
    }
    recordedCalls.push({ url: urlString, method, headers, body });

    if (urlString === "https://api.razorpay.com/v1/orders") {
      if (ordersApiResponse instanceof Error) throw ordersApiResponse;
      return {
        ok: ordersApiResponse.ok ?? true,
        status: ordersApiResponse.status ?? 200,
        json: async () => ordersApiResponse.data ?? ordersApiResponse,
      } as Response;
    }
    if (urlString.includes("razorpay.com/v1/payments/")) {
      if (paymentsApiResponse instanceof Error) throw paymentsApiResponse;
      return {
        ok: paymentsApiResponse.ok ?? true,
        status: paymentsApiResponse.status ?? 200,
        json: async () => paymentsApiResponse.data,
      } as Response;
    }
    return context.originalFetch(url, init);
  }) as typeof global.fetch;
}

function restoreFetch() {
  global.fetch = context.originalFetch;
}

function ordersApiCalls() {
  return recordedCalls.filter(
    (c) => c.url === "https://api.razorpay.com/v1/orders"
  );
}

function sign(orderId: string, paymentId: string, secret: string): string {
  return crypto
    .createHmac("sha256", secret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");
}

/** Signs a raw webhook body the way Razorpay does (HMAC-SHA256 over raw body). */
function signWebhook(rawBody: string, secret: string): string {
  return crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
}

/** Builds a Request for the webhook route with a valid Razorpay signature. */
function webhookRequest(event: string, paymentEntity: any): Request {
  const rawBody = JSON.stringify({ event, payload: { payment: { entity: paymentEntity } } });
  return new Request("http://localhost/api/billing/webhook", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-razorpay-signature": signWebhook(rawBody, TEST_SECRET),
    },
    body: rawBody,
  });
}

async function main() {
  console.log(
    "=== N-01/N-02 SECURITY TEST: Genuine Razorpay Orders API + Timing-Safe HMAC ===\n"
  );

  process.env.RAZORPAY_KEY_ID = TEST_KEY_ID;
  process.env.RAZORPAY_KEY_SECRET = TEST_SECRET;

  try {
    console.log("--- Part A: pure unit tests (mocked fetch, no DB) ---\n");

    // ---------------------------------------------------------------
    // A1: Orders API is called with the correct request shape
    // ---------------------------------------------------------------
    await runTest(
      "A1. createRazorpayOrder POSTs to /v1/orders with Basic Auth + correct body",
      async () => {
        installFetchMock();
        ordersApiResponse = {
          id: PROVIDER_ORDER_ID,
          amount: 9900,
          currency: "INR",
          status: "created",
        };
        try {
          const order = await createRazorpayOrder({
            amountInPaise: 9900,
            currency: "INR",
            receipt: "rcpt_test_001",
            keyId: TEST_KEY_ID,
            keySecret: TEST_SECRET,
          });

          assert(order.id === PROVIDER_ORDER_ID, "must return provider order id");
          const calls = ordersApiCalls();
          assert(calls.length === 1, "exactly one Orders API call expected");
          assert(calls[0].method === "POST", "must be POST");
          const expectedAuth = `Basic ${Buffer.from(
            `${TEST_KEY_ID}:${TEST_SECRET}`
          ).toString("base64")}`;
          assert(
            calls[0].headers["Authorization"] === expectedAuth,
            "must use HTTP Basic Auth with key id/secret"
          );
          assert(calls[0].body.amount === 9900, "amount must be in paise");
          assert(calls[0].body.currency === "INR", "currency must be passed through");
          assert(
            typeof calls[0].body.receipt === "string" &&
              calls[0].body.receipt.length > 0,
            "receipt must be present"
          );
          console.log("   ✓ POST /v1/orders with Basic Auth, paise amount, receipt");
        } finally {
          restoreFetch();
        }
      }
    );

    // ---------------------------------------------------------------
    // A2: non-OK Orders API response → fail closed
    // ---------------------------------------------------------------
    await runTest(
      "A2. createRazorpayOrder fails closed on Orders API HTTP error",
      async () => {
        installFetchMock();
        ordersApiResponse = { ok: false, status: 400, data: { error: "bad" } };
        try {
          let threw = false;
          try {
            await createRazorpayOrder({
              amountInPaise: 9900,
              currency: "INR",
              receipt: "rcpt_test_002",
              keyId: TEST_KEY_ID,
              keySecret: TEST_SECRET,
            });
          } catch {
            threw = true;
          }
          assert(threw, "must throw on Orders API HTTP error");
          console.log("   ✓ HTTP error → throw, no order id produced");
        } finally {
          restoreFetch();
        }
      }
    );

    // ---------------------------------------------------------------
    // A3: malformed provider payload → fail closed
    // ---------------------------------------------------------------
    await runTest(
      "A3. createRazorpayOrder rejects malformed/inconsistent order payloads",
      async () => {
        installFetchMock();
        try {
          const badPayloads = [
            { amount: 9900, currency: "INR", status: "created" }, // missing id
            { id: "not_an_order", amount: 9900, currency: "INR" }, // bad id shape
            { id: PROVIDER_ORDER_ID, amount: 100, currency: "INR" }, // amount mismatch
            { id: PROVIDER_ORDER_ID, amount: 9900, currency: "USD" }, // currency mismatch
          ];
          for (const payload of badPayloads) {
            ordersApiResponse = payload;
            let threw = false;
            try {
              await createRazorpayOrder({
                amountInPaise: 9900,
                currency: "INR",
                receipt: "rcpt_test_003",
                keyId: TEST_KEY_ID,
                keySecret: TEST_SECRET,
              });
            } catch {
              threw = true;
            }
            assert(
              threw,
              `must throw for payload ${JSON.stringify(payload)}`
            );
          }
          console.log("   ✓ missing id / bad id / amount / currency mismatch → throw");
        } finally {
          restoreFetch();
        }
      }
    );

    // ---------------------------------------------------------------
    // A4: invalid amount input → throw before any network call
    // ---------------------------------------------------------------
    await runTest(
      "A4. createRazorpayOrder rejects non-positive amounts without calling the API",
      async () => {
        installFetchMock();
        try {
          for (const badAmount of [0, -100, 99.5, NaN]) {
            let threw = false;
            try {
              await createRazorpayOrder({
                amountInPaise: badAmount,
                currency: "INR",
                receipt: "rcpt_test_004",
                keyId: TEST_KEY_ID,
                keySecret: TEST_SECRET,
              });
            } catch {
              threw = true;
            }
            assert(threw, `must throw for amount ${badAmount}`);
          }
          assert(
            ordersApiCalls().length === 0,
            "Orders API must not be called for invalid amounts"
          );
          console.log("   ✓ invalid amounts rejected before any network call");
        } finally {
          restoreFetch();
        }
      }
    );

    // ---------------------------------------------------------------
    // A5: createPaymentOrder fails closed without credentials —
    //     no fetch, no DB write, no local order ID
    // ---------------------------------------------------------------
    await runTest(
      "A5. createPaymentOrder fails closed without Razorpay credentials",
      async () => {
        delete process.env.RAZORPAY_KEY_ID;
        delete process.env.RAZORPAY_KEY_SECRET;
        installFetchMock();
        try {
          let threw = false;
          let message = "";
          try {
            await createPaymentOrder({
              userId: "test_n01_no_creds_user",
              type: "CREDIT_PACK",
              creditPackId: "pack-100",
            });
          } catch (err: any) {
            threw = true;
            message = err?.message || "";
          }
          assert(threw, "must throw without credentials");
          assert(
            /configuration is required/i.test(message),
            `error must indicate missing configuration, got: ${message}`
          );
          assert(
            recordedCalls.length === 0,
            "no network call may happen without credentials"
          );
          console.log("   ✓ no credentials → throw, no Orders API call, no local order ID");
        } finally {
          restoreFetch();
          process.env.RAZORPAY_KEY_ID = TEST_KEY_ID;
          process.env.RAZORPAY_KEY_SECRET = TEST_SECRET;
        }
      }
    );

    // ---------------------------------------------------------------
    // A6-A8: timing-safe HMAC verification
    // ---------------------------------------------------------------
    await runTest(
      "A6. verifyRazorpayCheckoutSignature accepts a valid signature",
      async () => {
        const ok = verifyRazorpayCheckoutSignature({
          orderId: PROVIDER_ORDER_ID,
          paymentId: "pay_N01Valid001",
          signature: sign(PROVIDER_ORDER_ID, "pay_N01Valid001", TEST_SECRET),
          secret: TEST_SECRET,
        });
        assert(ok === true, "valid signature must verify");
        console.log("   ✓ valid HMAC → true");
      }
    );

    await runTest(
      "A7. verifyRazorpayCheckoutSignature rejects a wrong same-length signature",
      async () => {
        const valid = sign(PROVIDER_ORDER_ID, "pay_N01Valid001", TEST_SECRET);
        const wrong =
          valid.slice(0, -1) + (valid.slice(-1) === "a" ? "b" : "a");
        assert(wrong.length === valid.length, "test setup: same length");
        const ok = verifyRazorpayCheckoutSignature({
          orderId: PROVIDER_ORDER_ID,
          paymentId: "pay_N01Valid001",
          signature: wrong,
          secret: TEST_SECRET,
        });
        assert(ok === false, "wrong signature must not verify");
        console.log("   ✓ wrong same-length HMAC → false");
      }
    );

    await runTest(
      "A8. malformed/different-length signatures fail cleanly without throwing",
      async () => {
        for (const bad of ["short", "", "xyz", "a".repeat(200)]) {
          let threw = false;
          let result: boolean | undefined;
          try {
            result = verifyRazorpayCheckoutSignature({
              orderId: PROVIDER_ORDER_ID,
              paymentId: "pay_N01Valid001",
              signature: bad,
              secret: TEST_SECRET,
            });
          } catch {
            threw = true;
          }
          assert(!threw, `must not throw for signature ${JSON.stringify(bad)}`);
          assert(result === false, "malformed signature must return false");
        }
        console.log("   ✓ short/empty/oversized signatures → false, no exception");
      }
    );

    // ---------------------------------------------------------------
    // Part B: DB-backed tests (explicit opt-in only)
    // ---------------------------------------------------------------
    const dbTestsEnabled =
      process.env.N01_DB_TESTS === "1" && !!process.env.DATABASE_URL;
    console.log(
      `\n--- Part B: DB-backed tests ${dbTestsEnabled ? "(enabled)" : "(SKIPPED — set N01_DB_TESTS=1 with a test DATABASE_URL to run)"} ---\n`
    );

    if (dbTestsEnabled) {
      // B1: provider-issued order ID is stored and returned; no local ID.
      await runTest(
        "B1. createPaymentOrder uses the provider-issued order ID (never a local one)",
        async () => {
          const orderId = dbOrderId("b1");
          installFetchMock();
          ordersApiResponse = {
            id: orderId,
            amount: 9900,
            currency: "INR",
            status: "created",
          };
          try {
            const userId = createTestUserId("provider_order_id");
            const result = await createPaymentOrder({
              userId,
              type: "CREDIT_PACK",
              creditPackId: "pack-100",
            });

            assert(
              result.orderId === orderId,
              `returned orderId must be provider-issued, got ${result.orderId}`
            );
            assert(
              !/^order_\d+_[0-9a-f]{8}$/.test(result.orderId),
              "returned orderId must NOT match the old local pattern"
            );
            const calls = ordersApiCalls();
            assert(calls.length === 1, "Orders API must have been called once");

            const row = await prisma.payment.findFirst({
              where: { providerOrderId: orderId, userId },
            });
            assert(!!row, "Payment row must exist");
            context.paymentIds.push(row!.id);
            assert(
              row!.providerOrderId === orderId,
              "stored providerOrderId must be provider-issued"
            );
            assert(row!.status === "PENDING", "new payment must be PENDING");
            console.log("   ✓ provider order ID stored + returned; local pattern absent");
          } finally {
            restoreFetch();
          }
        }
      );

      // B2: wrong order_id in the payment entity → FAILED.
      await runTest(
        "B2. payment verification rejects a mismatched provider order_id",
        async () => {
          const orderId = dbOrderId("b2");
          const userId = createTestUserId("order_id_mismatch");
          await setUserSubscriptionTier(userId, "FREE");
          const payment = await prisma.payment.create({
            data: {
              userId,
              provider: "RAZORPAY",
              providerOrderId: orderId,
              amount: 99,
              currency: "INR",
              type: "CREDIT_PACK",
              creditsPurchased: 100,
              status: "PENDING",
            },
          });
          context.paymentIds.push(payment.id);

          installFetchMock();
          paymentsApiResponse = {
            data: {
              id: "pay_N01Mismatch1",
              status: "captured",
              amount: 9900,
              currency: "INR",
              order_id: "order_SOMEOTHERID",
            },
          };
          try {
            let threw = false;
            try {
              await verifyAndProcessPayment({
                userId,
                orderId,
                paymentId: "pay_N01Mismatch1",
                signature: sign(orderId, "pay_N01Mismatch1", TEST_SECRET),
              });
            } catch {
              threw = true;
            }
            assert(threw, "must throw on order_id mismatch");
            const row = await prisma.payment.findUnique({
              where: { id: payment.id },
            });
            assert(row?.status === "FAILED", "payment must be FAILED");
            const sub = await getUserSubscription(userId);
            assert(sub.extraCredits === 0, "no credits may be granted");
            console.log("   ✓ wrong order_id → FAILED, no fulfillment");
          } finally {
            restoreFetch();
          }
        }
      );

      // B3: wrong amount → FAILED.
      await runTest(
        "B3. payment verification rejects an amount mismatch",
        async () => {
          const orderId = dbOrderId("b3");
          const userId = createTestUserId("amount_mismatch");
          await setUserSubscriptionTier(userId, "FREE");
          const payment = await prisma.payment.create({
            data: {
              userId,
              provider: "RAZORPAY",
              providerOrderId: orderId,
              amount: 99,
              currency: "INR",
              type: "CREDIT_PACK",
              creditsPurchased: 100,
              status: "PENDING",
            },
          });
          context.paymentIds.push(payment.id);

          installFetchMock();
          paymentsApiResponse = {
            data: {
              id: "pay_N01AmtMis1",
              status: "captured",
              amount: 49900, // wrong: 499.00 instead of 99.00
              currency: "INR",
              order_id: orderId,
            },
          };
          try {
            let threw = false;
            try {
              await verifyAndProcessPayment({
                userId,
                orderId,
                paymentId: "pay_N01AmtMis1",
                signature: sign(orderId, "pay_N01AmtMis1", TEST_SECRET),
              });
            } catch {
              threw = true;
            }
            assert(threw, "must throw on amount mismatch");
            const row = await prisma.payment.findUnique({
              where: { id: payment.id },
            });
            assert(row?.status === "FAILED", "payment must be FAILED");
            console.log("   ✓ wrong amount → FAILED, no fulfillment");
          } finally {
            restoreFetch();
          }
        }
      );

      // B4: wrong currency → FAILED.
      await runTest(
        "B4. payment verification rejects a currency mismatch",
        async () => {
          const orderId = dbOrderId("b4");
          const userId = createTestUserId("currency_mismatch");
          await setUserSubscriptionTier(userId, "FREE");
          const payment = await prisma.payment.create({
            data: {
              userId,
              provider: "RAZORPAY",
              providerOrderId: orderId,
              amount: 99,
              currency: "INR",
              type: "CREDIT_PACK",
              creditsPurchased: 100,
              status: "PENDING",
            },
          });
          context.paymentIds.push(payment.id);

          installFetchMock();
          paymentsApiResponse = {
            data: {
              id: "pay_N01CurMis1",
              status: "captured",
              amount: 9900,
              currency: "USD",
              order_id: orderId,
            },
          };
          try {
            let threw = false;
            try {
              await verifyAndProcessPayment({
                userId,
                orderId,
                paymentId: "pay_N01CurMis1",
                signature: sign(orderId, "pay_N01CurMis1", TEST_SECRET),
              });
            } catch {
              threw = true;
            }
            assert(threw, "must throw on currency mismatch");
            const row = await prisma.payment.findUnique({
              where: { id: payment.id },
            });
            assert(row?.status === "FAILED", "payment must be FAILED");
            console.log("   ✓ wrong currency → FAILED, no fulfillment");
          } finally {
            restoreFetch();
          }
        }
      );

      // B5: fully valid captured payment → PAID + credits.
      await runTest(
        "B5. captured payment with correct amount/currency/order_id fulfills",
        async () => {
          const orderId = dbOrderId("b5");
          const userId = createTestUserId("valid_fulfillment");
          await setUserSubscriptionTier(userId, "FREE");
          const payment = await prisma.payment.create({
            data: {
              userId,
              provider: "RAZORPAY",
              providerOrderId: orderId,
              amount: 99,
              currency: "INR",
              type: "CREDIT_PACK",
              creditsPurchased: 100,
              status: "PENDING",
            },
          });
          context.paymentIds.push(payment.id);

          installFetchMock();
          paymentsApiResponse = {
            data: {
              id: "pay_N01Valid001",
              status: "captured",
              amount: 9900,
              currency: "INR",
              order_id: orderId,
            },
          };
          try {
            const result = await verifyAndProcessPayment({
              userId,
              orderId,
              paymentId: "pay_N01Valid001",
              signature: sign(orderId, "pay_N01Valid001", TEST_SECRET),
            });
            assert(result.success === true, "must succeed");
            assert(result.alreadyProcessed === false, "must be a fresh fulfillment");
            const row = await prisma.payment.findUnique({
              where: { id: payment.id },
            });
            assert(row?.status === "PAID", "payment must be PAID");
            assert(
              row?.providerPaymentId === "pay_N01Valid001",
              "providerPaymentId must be recorded"
            );
            const sub = await getUserSubscription(userId);
            assert(
              sub.extraCredits === 100,
              `expected 100 credits, got ${sub.extraCredits}`
            );
            console.log("   ✓ valid payment → PAID, +100 credits");
          } finally {
            restoreFetch();
          }
        }
      );

      // B6: invalid HMAC → FAILED, no fulfillment (N-02 failure semantics).
      await runTest(
        "B6. invalid HMAC signature is rejected and marks payment FAILED",
        async () => {
          const orderId = dbOrderId("b6");
          const userId = createTestUserId("invalid_hmac");
          await setUserSubscriptionTier(userId, "FREE");
          const payment = await prisma.payment.create({
            data: {
              userId,
              provider: "RAZORPAY",
              providerOrderId: orderId,
              amount: 99,
              currency: "INR",
              type: "CREDIT_PACK",
              creditsPurchased: 100,
              status: "PENDING",
            },
          });
          context.paymentIds.push(payment.id);

          installFetchMock();
          paymentsApiResponse = {
            data: {
              id: "pay_N01BadHmac1",
              status: "captured",
              amount: 9900,
              currency: "INR",
              order_id: orderId,
            },
          };
          try {
            let threw = false;
            let message = "";
            try {
              await verifyAndProcessPayment({
                userId,
                orderId,
                paymentId: "pay_N01BadHmac1",
                signature: "0".repeat(64), // well-formed but wrong
              });
            } catch (err: any) {
              threw = true;
              message = err?.message || "";
            }
            assert(threw, "must throw on invalid HMAC");
            assert(
              /Invalid payment signature/.test(message),
              `must keep failure semantics, got: ${message}`
            );
            const row = await prisma.payment.findUnique({
              where: { id: payment.id },
            });
            assert(row?.status === "FAILED", "payment must be FAILED");
            const sub = await getUserSubscription(userId);
            assert(sub.extraCredits === 0, "no credits may be granted");
            console.log("   ✓ invalid HMAC → FAILED, no fulfillment");
          } finally {
            restoreFetch();
          }
        }
      );

      // B7: concurrent verify + webhook → exactly-once fulfillment.
      // Races verifyAndProcessPayment() against the ACTUAL webhook route handler
      // (POST from app/api/billing/webhook/route.ts, unmodified) with a
      // correctly signed payment.captured webhook for the same payment.
      await runTest(
        "B7. concurrent verify/webhook fulfillment is exactly-once",
        async () => {
          const orderId = dbOrderId("b7");
          const userId = createTestUserId("concurrent_verify_webhook");
          await setUserSubscriptionTier(userId, "FREE");
          const payment = await prisma.payment.create({
            data: {
              userId,
              provider: "RAZORPAY",
              providerOrderId: orderId,
              amount: 99,
              currency: "INR",
              type: "CREDIT_PACK",
              creditsPurchased: 100,
              status: "PENDING",
            },
          });
          context.paymentIds.push(payment.id);

          installFetchMock();
          paymentsApiResponse = {
            data: {
              id: "pay_N01Race0001",
              status: "captured",
              amount: 9900,
              currency: "INR",
              order_id: orderId,
            },
          };
          try {
            const sig = sign(orderId, "pay_N01Race0001", TEST_SECRET);
            const webhookReq = webhookRequest("payment.captured", {
              id: "pay_N01Race0001",
              order_id: orderId,
              amount: 9900,
              currency: "INR",
              status: "captured",
            });
            const [verifyResult, webhookRes] = await Promise.all([
              verifyAndProcessPayment({
                userId,
                orderId,
                paymentId: "pay_N01Race0001",
                signature: sig,
              }),
              webhookPOST(webhookReq),
            ]);
            assert(
              verifyResult.success === true,
              "verify path must succeed"
            );
            assert(
              webhookRes.status === 200,
              `webhook path must return 200, got ${webhookRes.status}`
            );
            const row = await prisma.payment.findUnique({
              where: { id: payment.id },
            });
            assert(row?.status === "PAID", "payment must be PAID");
            const sub = await getUserSubscription(userId);
            assert(
              sub.extraCredits === 100,
              `credits must be granted exactly once, got ${sub.extraCredits}`
            );
            console.log(
              "   ✓ concurrent verify + webhook → single fulfillment, no double credit"
            );
          } finally {
            restoreFetch();
          }
        }
      );

      // B8: refund.processed webhook → PAID→REFUNDED + entitlement revocation.
      // Uses the ACTUAL webhook route handler (unmodified): fulfills a payment
      // via verify, then delivers a correctly signed refund.processed webhook.
      await runTest(
        "B8. refund.processed webhook revokes entitlement (PAID→REFUNDED)",
        async () => {
          const orderId = dbOrderId("b8");
          const userId = createTestUserId("refund_webhook");
          await setUserSubscriptionTier(userId, "FREE");
          const payment = await prisma.payment.create({
            data: {
              userId,
              provider: "RAZORPAY",
              providerOrderId: orderId,
              amount: 99,
              currency: "INR",
              type: "CREDIT_PACK",
              creditsPurchased: 100,
              status: "PENDING",
            },
          });
          context.paymentIds.push(payment.id);

          installFetchMock();
          paymentsApiResponse = {
            data: {
              id: "pay_N01Refundd1",
              status: "captured",
              amount: 9900,
              currency: "INR",
              order_id: orderId,
            },
          };
          try {
            // Fulfill first via the verify path.
            const result = await verifyAndProcessPayment({
              userId,
              orderId,
              paymentId: "pay_N01Refundd1",
              signature: sign(orderId, "pay_N01Refundd1", TEST_SECRET),
            });
            assert(result.success === true, "verify must succeed");
            let sub = await getUserSubscription(userId);
            assert(sub.extraCredits === 100, "100 credits must be granted");

            // Now deliver a correctly signed refund.processed webhook.
            const refundReq = webhookRequest("refund.processed", {
              id: "pay_N01Refundd1",
              order_id: orderId,
              amount: 9900,
              currency: "INR",
              status: "refunded",
            });
            const refundRes = await webhookPOST(refundReq);
            assert(
              refundRes.status === 200,
              `refund webhook must return 200, got ${refundRes.status}`
            );

            const row = await prisma.payment.findUnique({
              where: { id: payment.id },
            });
            assert(row?.status === "REFUNDED", "payment must be REFUNDED");
            sub = await getUserSubscription(userId);
            assert(
              sub.extraCredits === 0,
              `entitlement must be revoked, got ${sub.extraCredits} credits`
            );
            console.log("   \u2713 refund.processed \u2192 REFUNDED, +100 credits revoked");
          } finally {
            restoreFetch();
          }
        }
      );
    }

    console.log("\n=== ALL N-01/N-02 SECURITY TESTS PASSED ===");
    console.log("\nSummary:");
    console.log("  [A1] Orders API called: POST /v1/orders, Basic Auth, paise amount");
    console.log("  [A2] Orders API HTTP error → fail closed");
    console.log("  [A3] Malformed provider order payload → fail closed");
    console.log("  [A4] Invalid amounts rejected before any network call");
    console.log("  [A5] No credentials → fail closed, no local order ID");
    console.log("  [A6] Valid HMAC verifies (timing-safe)");
    console.log("  [A7] Wrong same-length HMAC rejected");
    console.log("  [A8] Malformed/different-length signatures fail cleanly");
    if (dbTestsEnabled) {
      console.log("  [B1] Provider-issued order ID stored + returned (no local ID)");
      console.log("  [B2] Wrong order_id → FAILED");
      console.log("  [B3] Wrong amount → FAILED");
      console.log("  [B4] Wrong currency → FAILED");
      console.log("  [B5] Valid captured payment → PAID + credits");
      console.log("  [B6] Invalid HMAC → FAILED, no fulfillment");
      console.log("  [B7] Concurrent verify/webhook → exactly-once fulfillment");
      console.log("  [B8] refund.processed webhook → REFUNDED + entitlement revoked");
    } else {
      console.log("  [B1-B8] DB tests SKIPPED (set N01_DB_TESTS=1 + test DATABASE_URL)");
    }
  } finally {
    if (process.env.N01_DB_TESTS === "1") {
      await cleanupTestData();
    }
    if (context.originalKeyId === undefined) {
      delete process.env.RAZORPAY_KEY_ID;
    } else {
      process.env.RAZORPAY_KEY_ID = context.originalKeyId;
    }
    if (context.originalKeySecret === undefined) {
      delete process.env.RAZORPAY_KEY_SECRET;
    } else {
      process.env.RAZORPAY_KEY_SECRET = context.originalKeySecret;
    }
    restoreFetch();
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("Security test execution failed:", err);
  restoreFetch();
  process.exit(1);
});
