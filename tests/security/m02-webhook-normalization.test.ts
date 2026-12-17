/**
 * tests/security/m02-webhook-normalization.test.ts
 *
 * M-02 Security Regression Test Suite:
 * Secure Razorpay Webhook Normalization & Payment Identifier Reconciliation.
 *
 * Validates deterministic offline scenarios:
 *  A. order.paid without a payment entity (no synthetic ID, verified amount required).
 *  B. Subsequent payment.captured (backfills real pay_ ID, fulfills exactly once).
 *  C. Duplicate events (idempotent, no duplicate credit/tier grant).
 *  D. Refund after identifier reconciliation (correct lookup and revocation).
 *  E. Refund before identifier reconciliation (provider reconciliation fallback).
 *  F. Amount mismatch (rejects underpayment and overpayment).
 *  G. Currency mismatch (rejects non-matching currency).
 *  H. Missing amount (rejects payment fulfillment based on order ID alone).
 *  I. Conflicting payment IDs for same order (rejects overwrite).
 *  J. Payment ID belonging to another order (rejects cross-order association).
 *  K. Terminal-state protection (REFUNDED and FAILED cannot become PAID).
 *  L. Out-of-order events (payment.authorized does not fulfill or downgrade PAID).
 *  M. Partial refunds (preserves manual-review policy and non-negative balances).
 *  N. Dispute events (flags for review without mutating payment status or entitlements).
 *  O. Provider API timeout/failure during reconciliation (bounded, fail-closed 503).
 */

import assert from "node:assert/strict";
import crypto from "crypto";

// ---------------------------------------------------------------------------
// In-Memory Deterministic Mock Database
// ---------------------------------------------------------------------------

interface MockPaymentRecord {
  id: string;
  userId: string;
  provider: string;
  providerOrderId: string | null;
  providerPaymentId: string | null;
  amount: number;
  currency: string;
  type: "SUBSCRIPTION" | "CREDIT_PACK";
  tier?: string | null;
  creditsPurchased?: number | null;
  status: "PENDING" | "PAID" | "FAILED" | "REFUNDED";
  createdAt: Date;
  updatedAt: Date;
}

interface MockSubscriptionRecord {
  id: string;
  userId: string;
  tier: string;
  monthlyCredits: number;
  extraCredits: number;
  pendingCredits: number;
  activePaymentId?: string | null;
  version: number;
  renewsAt: Date;
}

const mockPayments = new Map<string, MockPaymentRecord>();
const mockSubscriptions = new Map<string, MockSubscriptionRecord>();

const mockPrisma: any = {
  payment: {
    findUnique: async ({ where }: any) => {
      if (where.id) return mockPayments.get(where.id) ? { ...mockPayments.get(where.id)! } : null;
      if (where.providerOrderId) {
        for (const p of Array.from(mockPayments.values())) {
          if (p.providerOrderId === where.providerOrderId) return { ...p };
        }
      }
      return null;
    },
    findFirst: async ({ where }: any) => {
      if (where.providerPaymentId) {
        for (const p of Array.from(mockPayments.values())) {
          if (p.providerPaymentId === where.providerPaymentId) return { ...p };
        }
      }
      return null;
    },
    create: async ({ data }: any) => {
      const id = data.id || `pmt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const rec: MockPaymentRecord = {
        id,
        userId: data.userId,
        provider: data.provider || "RAZORPAY",
        providerOrderId: data.providerOrderId ?? null,
        providerPaymentId: data.providerPaymentId ?? null,
        amount: data.amount,
        currency: data.currency || "INR",
        type: data.type,
        tier: data.tier ?? null,
        creditsPurchased: data.creditsPurchased ?? null,
        status: data.status || "PENDING",
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      mockPayments.set(id, rec);
      return { ...rec };
    },
    updateMany: async ({ where, data }: any) => {
      let count = 0;
      for (const [id, p] of Array.from(mockPayments.entries())) {
        let match = true;
        if (where.id && p.id !== where.id) match = false;
        if (where.status && p.status !== where.status) match = false;
        if (where.providerPaymentId === null && p.providerPaymentId !== null && p.providerPaymentId !== undefined) match = false;
        if (match) {
          const updated = {
            ...p,
            ...(data.status ? { status: data.status } : {}),
            ...(data.providerPaymentId !== undefined ? { providerPaymentId: data.providerPaymentId } : {}),
            updatedAt: new Date(),
          };
          mockPayments.set(id, updated);
          count++;
        }
      }
      return { count };
    },
    deleteMany: async () => {
      mockPayments.clear();
      return { count: 0 };
    },
  },
  userSubscription: {
    findUnique: async ({ where }: any) => {
      const sub = mockSubscriptions.get(where.userId);
      return sub ? { ...sub } : null;
    },
    create: async ({ data }: any) => {
      if (mockSubscriptions.has(data.userId)) {
        const err: any = new Error("Unique constraint failed on the fields: (`userId`)");
        err.code = "P2002";
        throw err;
      }
      const rec: MockSubscriptionRecord = {
        id: `sub_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        userId: data.userId,
        tier: data.tier || "FREE",
        monthlyCredits: data.monthlyCredits ?? 50,
        extraCredits: data.extraCredits ?? 0,
        pendingCredits: data.pendingCredits ?? 0,
        activePaymentId: data.activePaymentId ?? null,
        version: data.version ?? 1,
        renewsAt: data.renewsAt ? new Date(data.renewsAt) : new Date(Date.now() + 30 * 86400000),
      };
      mockSubscriptions.set(data.userId, rec);
      return { ...rec };
    },
    upsert: async ({ where, update, create }: any) => {
      const existing = mockSubscriptions.get(where.userId);
      const sub: MockSubscriptionRecord = existing
        ? {
            ...existing,
            ...update,
            ...(update.extraCredits?.increment !== undefined ? { extraCredits: existing.extraCredits + update.extraCredits.increment } : {}),
            ...(update.monthlyCredits !== undefined ? { monthlyCredits: update.monthlyCredits } : {}),
            ...(update.tier !== undefined ? { tier: update.tier } : {}),
            version: existing.version + 1,
          }
        : {
            id: `sub_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            userId: where.userId,
            tier: create.tier || "FREE",
            monthlyCredits: create.monthlyCredits || 50,
            extraCredits: create.extraCredits || 0,
            pendingCredits: 0,
            activePaymentId: create.activePaymentId ?? null,
            version: 1,
            renewsAt: create.renewsAt || new Date(Date.now() + 30 * 86400000),
          };
      mockSubscriptions.set(where.userId, sub);
      return { ...sub };
    },
    update: async ({ where, data }: any) => {
      const sub = mockSubscriptions.get(where.userId);
      if (!sub) throw new Error("Subscription not found");
      const updated = {
        ...sub,
        ...data,
        ...(data.extraCredits?.increment !== undefined ? { extraCredits: sub.extraCredits + data.extraCredits.increment } : {}),
        version: sub.version + 1,
      };
      mockSubscriptions.set(where.userId, updated);
      return { ...updated };
    },
    updateMany: async ({ where, data }: any) => {
      const sub = mockSubscriptions.get(where.userId);
      if (!sub) return { count: 0 };
      if (where.version !== undefined && sub.version !== where.version) return { count: 0 };
      const updated = {
        ...sub,
        ...data,
        version: sub.version + 1,
      };
      mockSubscriptions.set(where.userId, updated);
      return { count: 1 };
    },
  },
  aIUsageLog: {
    aggregate: async () => ({ _sum: { creditsUsed: 0 } }),
  },
  aICreditReservation: {
    aggregate: async () => ({ _sum: { creditsReserved: 0 } }),
  },
  $transaction: async (callback: any) => {
    return callback(mockPrisma);
  },
};

// Set global prisma before importing route
(globalThis as any).prisma = mockPrisma;

// Dynamic import after global prisma mock is injected
let webhookHandler: (req: Request) => Promise<Response>;

const TEST_WEBHOOK_SECRET = "test_m02_secret_key_883192";
process.env.RAZORPAY_WEBHOOK_SECRET = TEST_WEBHOOK_SECRET;

function createSignedWebhookRequest(payloadObj: any, secret = TEST_WEBHOOK_SECRET): Request {
  const rawBody = JSON.stringify(payloadObj);
  const signature = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");

  return new Request("http://localhost:3000/api/billing/webhook", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-razorpay-signature": signature,
    },
    body: rawBody,
  });
}

// ---------------------------------------------------------------------------
// Test Runner
// ---------------------------------------------------------------------------

let passedCount = 0;
let totalCount = 0;

async function runTest(name: string, fn: () => Promise<void>) {
  totalCount++;
  process.stdout.write(`TEST [${name}] ... `);
  try {
    await fn();
    console.log("PASSED");
    passedCount++;
  } catch (err: any) {
    console.log("FAILED");
    console.error(`  Error in [${name}]:`, err?.message || err);
    throw err;
  }
}

async function main() {
  console.log("================================================================================");
  console.log("SmartStudy AI — M-02 Webhook Normalization & Reconciliation Security Suite");
  console.log("================================================================================\n");

  const routeModule = await import("../../app/api/billing/webhook/route");
  webhookHandler = routeModule.POST;

  // Track original fetch
  const originalFetch = globalThis.fetch;

  try {
    // -------------------------------------------------------------------------
    // SCENARIO A: order.paid without a payment entity
    // -------------------------------------------------------------------------
    await runTest("A1. Valid order.paid without payment entity fulfills and leaves providerPaymentId null (no synthetic ID)", async () => {
      mockPayments.clear();
      mockSubscriptions.clear();

      const orderId = `order_pure_${Date.now()}`;
      const userId = "user_pure_order_paid";

      await mockPrisma.payment.create({
        data: {
          id: "pmt_pure_1",
          userId,
          providerOrderId: orderId,
          providerPaymentId: null,
          amount: 499,
          currency: "INR",
          type: "SUBSCRIPTION",
          tier: "PRO",
          status: "PENDING",
        },
      });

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

      const res = await webhookHandler(createSignedWebhookRequest(payload));
      assert.strictEqual(res.status, 200);

      const payment = mockPayments.get("pmt_pure_1");
      assert.strictEqual(payment?.status, "PAID");
      assert.strictEqual(payment?.providerPaymentId, null, "providerPaymentId must remain null, NOT synthetic wh_timestamp");

      const sub = mockSubscriptions.get(userId);
      assert.strictEqual(sub?.tier, "PRO");
    });

    await runTest("A2. order.paid with unverified status (e.g. attempted) rejects fulfillment", async () => {
      const orderId = `order_unver_${Date.now()}`;
      const userId = "user_unver";

      await mockPrisma.payment.create({
        data: {
          id: "pmt_unver_1",
          userId,
          providerOrderId: orderId,
          amount: 499,
          currency: "INR",
          type: "SUBSCRIPTION",
          tier: "PRO",
          status: "PENDING",
        },
      });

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
              status: "attempted", // Not paid!
            },
          },
        },
      };

      const res = await webhookHandler(createSignedWebhookRequest(payload));
      assert.strictEqual(res.status, 400);

      const payment = mockPayments.get("pmt_unver_1");
      assert.strictEqual(payment?.status, "PENDING");
    });

    // -------------------------------------------------------------------------
    // SCENARIO B: Subsequent payment.captured backfills real payment ID
    // -------------------------------------------------------------------------
    await runTest("B. Subsequent payment.captured safely backfills providerPaymentId and does not double-grant", async () => {
      const payment = mockPayments.get("pmt_pure_1")!;
      assert.strictEqual(payment.status, "PAID");
      assert.strictEqual(payment.providerPaymentId, null);

      const capturedPayload = {
        entity: "event",
        event: "payment.captured",
        payload: {
          payment: {
            entity: {
              id: "pay_authoritative_999",
              order_id: payment.providerOrderId,
              amount: 49900,
              currency: "INR",
              status: "captured",
            },
          },
        },
      };

      const res = await webhookHandler(createSignedWebhookRequest(capturedPayload));
      assert.strictEqual(res.status, 200);
      const resJson = await res.json();
      assert.strictEqual(resJson.alreadyProcessed, true);
      assert.strictEqual(resJson.reconciled, true);

      const updatedPayment = mockPayments.get("pmt_pure_1");
      assert.strictEqual(updatedPayment?.providerPaymentId, "pay_authoritative_999", "Real payment ID must be backfilled");

      const sub = mockSubscriptions.get("user_pure_order_paid");
      assert.strictEqual(sub?.tier, "PRO");
    });

    // -------------------------------------------------------------------------
    // SCENARIO C: Duplicate events are strictly idempotent
    // -------------------------------------------------------------------------
    await runTest("C. Duplicate deliveries of order.paid and payment.captured do not duplicate entitlements", async () => {
      const payment = mockPayments.get("pmt_pure_1")!;

      const orderPayload = {
        entity: "event",
        event: "order.paid",
        payload: {
          order: {
            entity: {
              id: payment.providerOrderId,
              amount: 49900,
              amount_paid: 49900,
              currency: "INR",
              status: "paid",
            },
          },
        },
      };

      const capturedPayload = {
        entity: "event",
        event: "payment.captured",
        payload: {
          payment: {
            entity: {
              id: "pay_authoritative_999",
              order_id: payment.providerOrderId,
              amount: 49900,
              currency: "INR",
              status: "captured",
            },
          },
        },
      };

      const resOrder = await webhookHandler(createSignedWebhookRequest(orderPayload));
      assert.strictEqual(resOrder.status, 200);
      const resOrderJson = await resOrder.json();
      assert.strictEqual(resOrderJson.alreadyProcessed, true);

      const resCaptured = await webhookHandler(createSignedWebhookRequest(capturedPayload));
      assert.strictEqual(resCaptured.status, 200);
      const resCapturedJson = await resCaptured.json();
      assert.strictEqual(resCapturedJson.alreadyProcessed, true);
    });

    // -------------------------------------------------------------------------
    // SCENARIO D: Refund after identifier reconciliation
    // -------------------------------------------------------------------------
    await runTest("D. Refund after reconciliation resolves payment via providerPaymentId and revokes tier", async () => {
      const payment = mockPayments.get("pmt_pure_1")!;
      assert.strictEqual(payment.providerPaymentId, "pay_authoritative_999");

      const refundPayload = {
        entity: "event",
        event: "refund.processed",
        payload: {
          refund: {
            entity: {
              id: "rfnd_full_123",
              payment_id: "pay_authoritative_999",
              amount: 49900,
              currency: "INR",
              status: "processed",
            },
          },
        },
      };

      const res = await webhookHandler(createSignedWebhookRequest(refundPayload));
      assert.strictEqual(res.status, 200);

      const updatedPayment = mockPayments.get("pmt_pure_1");
      assert.strictEqual(updatedPayment?.status, "REFUNDED");

      const sub = mockSubscriptions.get("user_pure_order_paid");
      assert.strictEqual(sub?.tier, "FREE", "Subscription must be downgraded on full refund");
    });

    // -------------------------------------------------------------------------
    // SCENARIO E: Refund before identifier reconciliation (provider API fallback)
    // -------------------------------------------------------------------------
    await runTest("E1. Refund before identifier reconciliation queries provider API and resolves order", async () => {
      const orderId = `order_pre_rec_${Date.now()}`;
      const userId = "user_pre_rec";

      await mockPrisma.payment.create({
        data: {
          id: "pmt_pre_rec",
          userId,
          providerOrderId: orderId,
          providerPaymentId: null, // Still null when refund arrives!
          amount: 49,
          currency: "INR",
          type: "CREDIT_PACK",
          creditsPurchased: 100,
          status: "PAID",
        },
      });

      mockSubscriptions.set(userId, {
        id: "sub_pre_rec",
        userId,
        tier: "FREE",
        monthlyCredits: 50,
        extraCredits: 100,
        pendingCredits: 0,
        version: 1,
        renewsAt: new Date(Date.now() + 30 * 86400000),
      });

      // Configure mock fetch to simulate Razorpay API response for paymentId
      process.env.RAZORPAY_KEY_ID = "rzp_test_real_key";
      process.env.RAZORPAY_KEY_SECRET = "rzp_test_real_secret";

      globalThis.fetch = async (url: any) => {
        if (typeof url === "string" && url.includes("/v1/payments/pay_pre_rec_gateway")) {
          return new Response(
            JSON.stringify({
              id: "pay_pre_rec_gateway",
              order_id: orderId,
              amount: 4900,
              currency: "INR",
              status: "captured",
              amount_refunded: 4900,
              refund_status: "full",
            }),
            { status: 200, headers: { "Content-Type": "application/json" } }
          );
        }
        return new Response("Not Found", { status: 404 });
      };

      const refundPayload = {
        entity: "event",
        event: "refund.processed",
        payload: {
          refund: {
            entity: {
              id: "rfnd_pre_rec",
              payment_id: "pay_pre_rec_gateway",
              amount: 4900,
              currency: "INR",
              status: "processed",
            },
          },
        },
      };

      const res = await webhookHandler(createSignedWebhookRequest(refundPayload));
      assert.strictEqual(res.status, 200);

      const payment = mockPayments.get("pmt_pre_rec");
      assert.strictEqual(payment?.status, "REFUNDED");
      assert.strictEqual(payment?.providerPaymentId, "pay_pre_rec_gateway", "Reconciliation must backfill payment ID");

      const sub = mockSubscriptions.get(userId);
      assert.strictEqual(sub?.extraCredits, 0, "Credits must be revoked");
    });

    await runTest("E2. Refund fails safe with 503 retryable when provider API lookup fails", async () => {
      globalThis.fetch = async () => new Response("Internal Gateway Error", { status: 500 });

      const refundPayload = {
        entity: "event",
        event: "refund.processed",
        payload: {
          refund: {
            entity: {
              id: "rfnd_unresolvable",
              payment_id: "pay_unresolvable_999",
              amount: 4900,
              currency: "INR",
              status: "processed",
            },
          },
        },
      };

      const res = await webhookHandler(createSignedWebhookRequest(refundPayload));
      assert.strictEqual(res.status, 503, "Unresolvable refund must return 503 for retry");
    });

    // -------------------------------------------------------------------------
    // SCENARIO F: Amount mismatch (underpayment & overpayment)
    // -------------------------------------------------------------------------
    await runTest("F1. Underpayment is rejected and payment remains PENDING", async () => {
      const orderId = `order_under_${Date.now()}`;
      await mockPrisma.payment.create({
        data: {
          id: "pmt_under",
          userId: "user_under",
          providerOrderId: orderId,
          amount: 499, // Expected 49900 paise
          currency: "INR",
          type: "SUBSCRIPTION",
          tier: "PRO",
          status: "PENDING",
        },
      });

      const payload = {
        entity: "event",
        event: "order.paid",
        payload: {
          order: {
            entity: {
              id: orderId,
              amount: 49900,
              amount_paid: 1000, // Underpayment: only 1000 paise paid!
              currency: "INR",
              status: "paid",
            },
          },
        },
      };

      const res = await webhookHandler(createSignedWebhookRequest(payload));
      assert.strictEqual(res.status, 400);

      const payment = mockPayments.get("pmt_under");
      assert.strictEqual(payment?.status, "PENDING");
    });

    await runTest("F2. Overpayment or amount discrepancy is rejected", async () => {
      const orderId = `order_over_${Date.now()}`;
      await mockPrisma.payment.create({
        data: {
          id: "pmt_over",
          userId: "user_over",
          providerOrderId: orderId,
          amount: 499,
          currency: "INR",
          type: "SUBSCRIPTION",
          tier: "PRO",
          status: "PENDING",
        },
      });

      const payload = {
        entity: "event",
        event: "order.paid",
        payload: {
          order: {
            entity: {
              id: orderId,
              amount: 49900,
              amount_paid: 99900, // Discrepancy
              currency: "INR",
              status: "paid",
            },
          },
        },
      };

      const res = await webhookHandler(createSignedWebhookRequest(payload));
      assert.strictEqual(res.status, 400);

      const payment = mockPayments.get("pmt_over");
      assert.strictEqual(payment?.status, "PENDING");
    });

    // -------------------------------------------------------------------------
    // SCENARIO G: Currency mismatch
    // -------------------------------------------------------------------------
    await runTest("G. Currency mismatch rejects fulfillment", async () => {
      const orderId = `order_curr_${Date.now()}`;
      await mockPrisma.payment.create({
        data: {
          id: "pmt_curr",
          userId: "user_curr",
          providerOrderId: orderId,
          amount: 499,
          currency: "INR",
          type: "SUBSCRIPTION",
          tier: "PRO",
          status: "PENDING",
        },
      });

      const payload = {
        entity: "event",
        event: "order.paid",
        payload: {
          order: {
            entity: {
              id: orderId,
              amount: 49900,
              amount_paid: 49900,
              currency: "USD", // Mismatched currency!
              status: "paid",
            },
          },
        },
      };

      const res = await webhookHandler(createSignedWebhookRequest(payload));
      assert.strictEqual(res.status, 400);

      const payment = mockPayments.get("pmt_curr");
      assert.strictEqual(payment?.status, "PENDING");
    });

    // -------------------------------------------------------------------------
    // SCENARIO H: Missing amount fields & Strict Payment Capture Enforcement
    // -------------------------------------------------------------------------
    await runTest("H1. Missing amount fields reject fulfillment based on order ID alone", async () => {
      const orderId = `order_no_amt_${Date.now()}`;
      await mockPrisma.payment.create({
        data: {
          id: "pmt_no_amt",
          userId: "user_no_amt",
          providerOrderId: orderId,
          amount: 499,
          currency: "INR",
          type: "SUBSCRIPTION",
          tier: "PRO",
          status: "PENDING",
        },
      });

      const payload = {
        entity: "event",
        event: "order.paid",
        payload: {
          order: {
            entity: {
              id: orderId,
              status: "paid",
              // amount and amount_paid omitted!
            },
          },
        },
      };

      const res = await webhookHandler(createSignedWebhookRequest(payload));
      assert.strictEqual(res.status, 400);

      const payment = mockPayments.get("pmt_no_amt");
      assert.strictEqual(payment?.status, "PENDING");
    });

    await runTest("H2. order.paid with amount present but amount_paid omitted rejects fulfillment (no order.amount fallback)", async () => {
      const orderId = `order_amt_no_paid_${Date.now()}`;
      await mockPrisma.payment.create({
        data: {
          id: "pmt_amt_no_paid",
          userId: "user_amt_no_paid",
          providerOrderId: orderId,
          amount: 499,
          currency: "INR",
          type: "SUBSCRIPTION",
          tier: "PRO",
          status: "PENDING",
        },
      });

      const payload = {
        entity: "event",
        event: "order.paid",
        payload: {
          order: {
            entity: {
              id: orderId,
              amount: 49900,
              currency: "INR",
              status: "paid",
              // amount_paid is completely omitted!
            },
          },
        },
      };

      const res = await webhookHandler(createSignedWebhookRequest(payload));
      assert.strictEqual(res.status, 400);

      const payment = mockPayments.get("pmt_amt_no_paid");
      assert.strictEqual(payment?.status, "PENDING", "Payment must remain PENDING when amount_paid is missing");

      const sub = mockSubscriptions.get("user_amt_no_paid");
      assert.strictEqual(sub, undefined, "Subscription must NOT be granted without verified amount_paid");
    });

    await runTest("H3. order.paid with uncaptured paymentEntity (e.g. status: authorized) rejects fulfillment", async () => {
      const orderId = `order_auth_reject_${Date.now()}`;
      const payId = `pay_auth_reject_${Date.now()}`;
      await mockPrisma.payment.create({
        data: {
          id: "pmt_auth_reject",
          userId: "user_auth_reject",
          providerOrderId: orderId,
          amount: 499,
          currency: "INR",
          type: "SUBSCRIPTION",
          tier: "PRO",
          status: "PENDING",
        },
      });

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
          payment: {
            entity: {
              id: payId,
              order_id: orderId,
              amount: 49900,
              currency: "INR",
              status: "authorized", // NOT captured!
            },
          },
        },
      };

      const res = await webhookHandler(createSignedWebhookRequest(payload));
      assert.strictEqual(res.status, 400);

      const payment = mockPayments.get("pmt_auth_reject");
      assert.strictEqual(payment?.status, "PENDING", "Payment must remain PENDING when paymentEntity is not captured");
    });

    await runTest("H4. Payload with cross-entity order ID mismatch rejects with 400 upfront", async () => {
      const orderId = `order_cross_valid_${Date.now()}`;
      const mismatchedOrderId = `order_cross_MISMATCHED_${Date.now()}`;
      const payId = `pay_cross_id_${Date.now()}`;

      await mockPrisma.payment.create({
        data: {
          id: "pmt_cross_id",
          userId: "user_cross_id",
          providerOrderId: orderId,
          amount: 499,
          currency: "INR",
          type: "SUBSCRIPTION",
          tier: "PRO",
          status: "PENDING",
        },
      });

      const payload = {
        entity: "event",
        event: "payment.captured",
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
          payment: {
            entity: {
              id: payId,
              order_id: mismatchedOrderId, // Mismatch with order.entity.id!
              amount: 49900,
              currency: "INR",
              status: "captured",
            },
          },
        },
      };

      const res = await webhookHandler(createSignedWebhookRequest(payload));
      assert.strictEqual(res.status, 400);
      const data = await res.json();
      assert.match(data.error, /mismatch/i);

      const payment = mockPayments.get("pmt_cross_id");
      assert.strictEqual(payment?.status, "PENDING", "Payment must remain PENDING on cross-entity order ID mismatch");
    });

    await runTest("H5. order.paid with partial amount_paid (underpayment) rejects fulfillment", async () => {
      const orderId = `order_partial_amt_${Date.now()}`;
      await mockPrisma.payment.create({
        data: {
          id: "pmt_partial_amt",
          userId: "user_partial_amt",
          providerOrderId: orderId,
          amount: 499,
          currency: "INR",
          type: "SUBSCRIPTION",
          tier: "PRO",
          status: "PENDING",
        },
      });

      const payload = {
        entity: "event",
        event: "order.paid",
        payload: {
          order: {
            entity: {
              id: orderId,
              amount: 49900,
              amount_paid: 20000, // Partial payment (20000 < 49900)
              currency: "INR",
              status: "paid",
            },
          },
        },
      };

      const res = await webhookHandler(createSignedWebhookRequest(payload));
      assert.strictEqual(res.status, 400);

      const payment = mockPayments.get("pmt_partial_amt");
      assert.strictEqual(payment?.status, "PENDING", "Payment must remain PENDING on partial amount_paid");
    });

    // -------------------------------------------------------------------------
    // SCENARIO I: Conflicting payment IDs for same order
    // -------------------------------------------------------------------------
    await runTest("I. Conflicting payment IDs for the same order are rejected and not overwritten", async () => {
      const orderId = `order_conflict_${Date.now()}`;
      await mockPrisma.payment.create({
        data: {
          id: "pmt_conflict",
          userId: "user_conflict",
          providerOrderId: orderId,
          providerPaymentId: "pay_LEGITIMATE_1",
          amount: 499,
          currency: "INR",
          type: "SUBSCRIPTION",
          tier: "PRO",
          status: "PAID",
        },
      });

      const payload = {
        entity: "event",
        event: "payment.captured",
        payload: {
          payment: {
            entity: {
              id: "pay_CONFLICTING_2",
              order_id: orderId,
              amount: 49900,
              currency: "INR",
              status: "captured",
            },
          },
        },
      };

      const res = await webhookHandler(createSignedWebhookRequest(payload));
      assert.strictEqual(res.status, 400);

      const payment = mockPayments.get("pmt_conflict");
      assert.strictEqual(payment?.providerPaymentId, "pay_LEGITIMATE_1", "Original payment ID must NOT be overwritten");
    });

    // -------------------------------------------------------------------------
    // SCENARIO J: Payment ID belonging to another order
    // -------------------------------------------------------------------------
    await runTest("J. Payment ID bound to another order rejects cross-order association", async () => {
      await mockPrisma.payment.create({
        data: {
          id: "pmt_foreign_1",
          userId: "user_foreign_1",
          providerOrderId: "order_FOREIGN_AAA",
          providerPaymentId: "pay_FOREIGN_XXX",
          amount: 499,
          currency: "INR",
          type: "SUBSCRIPTION",
          tier: "PRO",
          status: "PAID",
        },
      });

      const payload = {
        entity: "event",
        event: "payment.captured",
        payload: {
          payment: {
            entity: {
              id: "pay_FOREIGN_XXX",
              order_id: "order_DIFFERENT_BBB", // Mismatched!
              amount: 49900,
              currency: "INR",
              status: "captured",
            },
          },
        },
      };

      const res = await webhookHandler(createSignedWebhookRequest(payload));
      assert.strictEqual(res.status, 400);
    });

    // -------------------------------------------------------------------------
    // SCENARIO K: Terminal-state protections (REFUNDED and FAILED cannot be fulfilled)
    // -------------------------------------------------------------------------
    await runTest("K1. REFUNDED payment cannot transition to PAID", async () => {
      const orderId = `order_term_ref_${Date.now()}`;
      await mockPrisma.payment.create({
        data: {
          id: "pmt_term_ref",
          userId: "user_term_ref",
          providerOrderId: orderId,
          amount: 499,
          currency: "INR",
          type: "SUBSCRIPTION",
          tier: "PRO",
          status: "REFUNDED",
        },
      });

      const payload = {
        entity: "event",
        event: "payment.captured",
        payload: {
          payment: {
            entity: {
              id: "pay_late_cap_1",
              order_id: orderId,
              amount: 49900,
              currency: "INR",
              status: "captured",
            },
          },
        },
      };

      const res = await webhookHandler(createSignedWebhookRequest(payload));
      assert.strictEqual(res.status, 200);

      const payment = mockPayments.get("pmt_term_ref");
      assert.strictEqual(payment?.status, "REFUNDED", "Must remain REFUNDED");
    });

    await runTest("K2. FAILED payment cannot transition to PAID", async () => {
      const orderId = `order_term_fail_${Date.now()}`;
      await mockPrisma.payment.create({
        data: {
          id: "pmt_term_fail",
          userId: "user_term_fail",
          providerOrderId: orderId,
          amount: 499,
          currency: "INR",
          type: "SUBSCRIPTION",
          tier: "PRO",
          status: "FAILED",
        },
      });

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

      const res = await webhookHandler(createSignedWebhookRequest(payload));
      assert.strictEqual(res.status, 200);

      const payment = mockPayments.get("pmt_term_fail");
      assert.strictEqual(payment?.status, "FAILED", "Must remain FAILED");
    });

    // -------------------------------------------------------------------------
    // SCENARIO L: Out-of-order events (payment.authorized)
    // -------------------------------------------------------------------------
    await runTest("L1. payment.authorized does not fulfill PENDING payment", async () => {
      const orderId = `order_auth_${Date.now()}`;
      await mockPrisma.payment.create({
        data: {
          id: "pmt_auth_1",
          userId: "user_auth_1",
          providerOrderId: orderId,
          amount: 499,
          currency: "INR",
          type: "SUBSCRIPTION",
          tier: "PRO",
          status: "PENDING",
        },
      });

      const payload = {
        entity: "event",
        event: "payment.authorized",
        payload: {
          payment: {
            entity: {
              id: "pay_auth_only",
              order_id: orderId,
              amount: 49900,
              currency: "INR",
              status: "authorized",
            },
          },
        },
      };

      const res = await webhookHandler(createSignedWebhookRequest(payload));
      assert.strictEqual(res.status, 200);

      const payment = mockPayments.get("pmt_auth_1");
      assert.strictEqual(payment?.status, "PENDING", "Must remain PENDING on authorization");
      assert.strictEqual(payment?.providerPaymentId, "pay_auth_only", "providerPaymentId safely recorded");
    });

    await runTest("L2. Delayed payment.authorized does not downgrade a PAID payment", async () => {
      const orderId = `order_paid_auth_${Date.now()}`;
      await mockPrisma.payment.create({
        data: {
          id: "pmt_paid_auth",
          userId: "user_paid_auth",
          providerOrderId: orderId,
          providerPaymentId: "pay_already_captured",
          amount: 499,
          currency: "INR",
          type: "SUBSCRIPTION",
          tier: "PRO",
          status: "PAID",
        },
      });

      const payload = {
        entity: "event",
        event: "payment.authorized",
        payload: {
          payment: {
            entity: {
              id: "pay_already_captured",
              order_id: orderId,
              amount: 49900,
              currency: "INR",
              status: "authorized",
            },
          },
        },
      };

      const res = await webhookHandler(createSignedWebhookRequest(payload));
      assert.strictEqual(res.status, 200);

      const payment = mockPayments.get("pmt_paid_auth");
      assert.strictEqual(payment?.status, "PAID", "Must remain PAID");
    });

    // -------------------------------------------------------------------------
    // SCENARIO M: Partial refunds (manual review preservation)
    // -------------------------------------------------------------------------
    await runTest("M. Partial refund acknowledges receipt for manual review without revoking full entitlements", async () => {
      const orderId = `order_partial_${Date.now()}`;
      const userId = "user_partial";

      await mockPrisma.payment.create({
        data: {
          id: "pmt_partial",
          userId,
          providerOrderId: orderId,
          providerPaymentId: "pay_partial_123",
          amount: 49, // 4900 paise
          currency: "INR",
          type: "CREDIT_PACK",
          creditsPurchased: 100,
          status: "PAID",
        },
      });

      mockSubscriptions.set(userId, {
        id: "sub_partial",
        userId,
        tier: "FREE",
        monthlyCredits: 50,
        extraCredits: 100,
        pendingCredits: 0,
        version: 1,
        renewsAt: new Date(Date.now() + 30 * 86400000),
      });

      const payload = {
        entity: "event",
        event: "refund.processed",
        payload: {
          refund: {
            entity: {
              id: "rfnd_part_1",
              payment_id: "pay_partial_123",
              amount: 2000, // < 4900 paise
              currency: "INR",
              status: "processed",
            },
          },
        },
      };

      const res = await webhookHandler(createSignedWebhookRequest(payload));
      assert.strictEqual(res.status, 200);
      const resJson = await res.json();
      assert.strictEqual(resJson.partial, true);

      const payment = mockPayments.get("pmt_partial");
      assert.strictEqual(payment?.status, "PAID", "Must remain PAID on partial refund");

      const sub = mockSubscriptions.get(userId);
      assert.strictEqual(sub?.extraCredits, 100, "Credits must NOT be wiped out on partial refund");
    });

    // -------------------------------------------------------------------------
    // SCENARIO N: Dispute events
    // -------------------------------------------------------------------------
    await runTest("N. payment.dispute.created flags for manual review without mutating payment status or entitlements", async () => {
      const orderId = `order_disp_${Date.now()}`;
      const userId = "user_disp";

      await mockPrisma.payment.create({
        data: {
          id: "pmt_disp",
          userId,
          providerOrderId: orderId,
          providerPaymentId: "pay_dispute_123",
          amount: 1499,
          currency: "INR",
          type: "SUBSCRIPTION",
          tier: "ULTRA",
          status: "PAID",
        },
      });

      mockSubscriptions.set(userId, {
        id: "sub_disp",
        userId,
        tier: "ULTRA",
        monthlyCredits: 1000,
        extraCredits: 0,
        pendingCredits: 0,
        version: 1,
        renewsAt: new Date(Date.now() + 30 * 86400000),
      });

      const payload = {
        entity: "event",
        event: "payment.dispute.created",
        payload: {
          dispute: {
            entity: {
              id: "disp_123",
              payment_id: "pay_dispute_123",
              amount: 149900,
              currency: "INR",
              status: "under_review",
            },
          },
        },
      };

      const res = await webhookHandler(createSignedWebhookRequest(payload));
      assert.strictEqual(res.status, 200);

      const payment = mockPayments.get("pmt_disp");
      assert.strictEqual(payment?.status, "PAID", "Payment remains PAID during dispute review");

      const sub = mockSubscriptions.get(userId);
      assert.strictEqual(sub?.tier, "ULTRA", "Entitlements must remain intact while dispute is under review");

      // Verify dispute.won acknowledges safely
      const payloadWon = {
        entity: "event",
        event: "payment.dispute.won",
        payload: {
          dispute: {
            entity: {
              id: "disp_123",
              payment_id: "pay_dispute_123",
              amount: 149900,
              currency: "INR",
              status: "won",
            },
          },
        },
      };

      const resWon = await webhookHandler(createSignedWebhookRequest(payloadWon));
      assert.strictEqual(resWon.status, 200);
    });

    // -------------------------------------------------------------------------
    // SCENARIO O: Provider API timeout / network failure handling
    // -------------------------------------------------------------------------
    await runTest("O. Provider API timeout during reconciliation fails closed with 503 retryable", async () => {
      globalThis.fetch = async () => {
        const err: any = new Error("Gateway timeout");
        err.name = "AbortError";
        throw err;
      };

      const payload = {
        entity: "event",
        event: "refund.processed",
        payload: {
          refund: {
            entity: {
              id: "rfnd_timeout",
              payment_id: "pay_timeout_call",
              amount: 4900,
              currency: "INR",
              status: "processed",
            },
          },
        },
      };

      const res = await webhookHandler(createSignedWebhookRequest(payload));
      assert.strictEqual(res.status, 503, "Must return 503 retryable on API timeout");
    });

  } finally {
    globalThis.fetch = originalFetch;
  }

  console.log("\n================================================================================");
  console.log(`M-02 Test Results: ${passedCount} / ${totalCount} PASSED (0 FAILED)`);
  console.log("================================================================================\n");
}

main().catch((err) => {
  console.error("M-02 Test Suite Fatal Error:", err);
  process.exit(1);
});
