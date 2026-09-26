import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import {
  SUBSCRIPTION_ENTITLEMENTS,
  CREDIT_PACKS,
  SubscriptionTier,
} from "@/lib/ai/model-registry";
import {
  getUserSubscription,
  setUserSubscriptionTier,
  addPurchasedCredits,
  UserEntitlementStatus,
} from "@/lib/ai/subscription-engine";

export interface CreateOrderParams {
  userId: string;
  type: "SUBSCRIPTION" | "CREDIT_PACK";
  tier?: SubscriptionTier;
  creditPackId?: string;
}

export interface VerifyPaymentParams {
  userId: string;
  orderId: string;
  paymentId: string;
  signature?: string;
}

/**
 * Internal classification of Razorpay verification failures.
 * Used by callers to decide whether to mark the Payment FAILED (definitive)
 * or leave it PENDING for retry (temporary).
 */
type RazorpayVerificationFailure =
  | { kind: "DEFINITIVE_MISMATCH" }
  | { kind: "TEMPORARY_PROVIDER_ERROR" };

/**
 * Queries Razorpay's API to verify that a payment has been captured with
 * the correct amount, currency, and order association.
 *
 * - Uses trusted `expectedCurrency` (never hardcodes "INR").
 * - Bounded by a 5-second AbortController timeout active through response.json().
 * - Classifies failures into DEFINITIVE_MISMATCH vs TEMPORARY_PROVIDER_ERROR.
 * - Does NOT modify any Payment record (pure verification).
 */
async function verifyPaymentWithRazorpayAPI(params: {
  paymentId: string;
  expectedAmountInPaise: number;
  expectedCurrency: string;
  expectedOrderId: string;
  keyId: string;
  keySecret: string;
}): Promise<void> {
  const {
    paymentId,
    expectedAmountInPaise,
    expectedCurrency,
    expectedOrderId,
    keyId,
    keySecret,
  } = params;

  const authHeader = `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 5000);

  try {
    const response = await fetch(
      `https://api.razorpay.com/v1/payments/${paymentId}`,
      {
        method: "GET",
        headers: {
          Authorization: authHeader,
          "Content-Type": "application/json",
        },
        signal: controller.signal,
      }
    );

    if (!response.ok) {
      throw { kind: "TEMPORARY_PROVIDER_ERROR" as const, reason: `HTTP ${response.status}` };
    }

    const razorpayPayment = await response.json();

    if (!razorpayPayment || typeof razorpayPayment !== "object") {
      throw { kind: "TEMPORARY_PROVIDER_ERROR" as const, reason: "invalid response format" };
    }

    const razorpayAmount = razorpayPayment.amount;
    const razorpayCurrency = razorpayPayment.currency;
    const razorpayOrderId = razorpayPayment.order_id;
    const razorpayStatus = razorpayPayment.status;

    // Definitive integrity failures (valid Razorpay response but doesn't match expectations)
    if (razorpayStatus !== "captured") {
      throw { kind: "DEFINITIVE_MISMATCH" as const, reason: `status=${razorpayStatus}` };
    }

    if (Math.round(razorpayAmount) !== expectedAmountInPaise) {
      throw { kind: "DEFINITIVE_MISMATCH" as const, reason: "amount mismatch" };
    }

    if (razorpayCurrency !== expectedCurrency) {
      throw { kind: "DEFINITIVE_MISMATCH" as const, reason: "currency mismatch" };
    }

    if (razorpayOrderId !== expectedOrderId) {
      throw { kind: "DEFINITIVE_MISMATCH" as const, reason: "order_id mismatch" };
    }

    // All checks passed - payment is valid
  } catch (err: any) {
    // Preserve our classified error types, convert anything else to temporary error
    if (err.kind === "DEFINITIVE_MISMATCH" || err.kind === "TEMPORARY_PROVIDER_ERROR") {
      throw err;
    }
    throw { kind: "TEMPORARY_PROVIDER_ERROR" as const, reason: err?.message ?? "unknown" };
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Creates a server-authoritative payment record and order.
 */
export async function createPaymentOrder(params: CreateOrderParams) {
  const { userId, type, tier, creditPackId } = params;

  let amount = 0;
  let creditsPurchased = 0;
  let metadata: Record<string, any> = { type };

  if (type === "SUBSCRIPTION") {
    if (!tier || !SUBSCRIPTION_ENTITLEMENTS[tier]) {
      throw new Error("Invalid subscription tier selected.");
    }
    const entitlement = SUBSCRIPTION_ENTITLEMENTS[tier];
    amount = entitlement.priceInr;
    creditsPurchased = entitlement.monthlyCredits;
    metadata.tier = tier;
  } else if (type === "CREDIT_PACK") {
    const pack = CREDIT_PACKS.find((p) => p.id === creditPackId);
    if (!pack) {
      throw new Error("Invalid credit pack selected.");
    }
    amount = pack.priceInr;
    creditsPurchased = pack.credits;
    metadata.packId = pack.id;
    metadata.credits = pack.credits;
  } else {
    throw new Error("Unsupported payment type.");
  }

  // Generate server-authoritative order ID
  const orderId = `order_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;

  const payment = await prisma.payment.create({
    data: {
      userId,
      provider: "RAZORPAY",
      providerOrderId: orderId,
      amount,
      currency: "INR",
      type,
      tier: tier || null,
      creditsPurchased,
      status: "PENDING",
      metadata: JSON.stringify(metadata),
    },
  });

  return {
    orderId: payment.providerOrderId,
    amount: payment.amount,
    currency: payment.currency,
    type: payment.type,
    credits: creditsPurchased,
    keyId: process.env.RAZORPAY_KEY_ID || "rzp_test_mock_mode",
  };
}

/**
 * Verifies payment signature and idempotently grants subscription tier or extra credits.
 */
export async function verifyAndProcessPayment(params: VerifyPaymentParams) {
  const { userId, orderId, paymentId, signature } = params;

  const payment = await prisma.payment.findFirst({
    where: { providerOrderId: orderId, userId },
  });

  if (!payment) {
    throw new Error("Payment order not found.");
  }

  // Idempotency: If already paid, return latest subscription without double granting
  if (payment.status === "PAID") {
    const sub = await getUserSubscription(userId);
    return {
      success: true,
      alreadyProcessed: true,
      subscription: sub,
    };
  }

  // Terminal state guard: REFUNDED and FAILED payments cannot be fulfilled
  if (payment.status === "REFUNDED" || payment.status === "FAILED") {
    throw new Error(
      `Payment cannot be fulfilled: current status is ${payment.status}.`
    );
  }

  // Server-side Signature Verification for Razorpay (if webhook/secret configured)
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (secret && signature) {
    const generatedSignature = crypto
      .createHmac("sha256", secret)
      .update(`${orderId}|${paymentId}`)
      .digest("hex");

    if (generatedSignature !== signature) {
      await prisma.payment.update({
        where: { id: payment.id },
        data: {
          status: "FAILED",
          providerPaymentId: paymentId,
        },
      });
      throw new Error("Invalid payment signature.");
    }
  }

  // Independent Razorpay API verification before entitlement fulfillment.
  // Mandatory for payment fulfillment - must have credentials and pass verification
  const razorpayKeyId = process.env.RAZORPAY_KEY_ID?.trim();
  const razorpayKeySecret = process.env.RAZORPAY_KEY_SECRET?.trim();

  if (!razorpayKeyId || !razorpayKeySecret) {
    throw new Error("Razorpay payment gateway configuration is required to verify payment integrity.");
  }

  const expectedAmountInPaise = Math.round(payment.amount * 100);

  try {
    await verifyPaymentWithRazorpayAPI({
      paymentId,
      expectedAmountInPaise,
      expectedCurrency: payment.currency,
      expectedOrderId: orderId,
      keyId: razorpayKeyId,
      keySecret: razorpayKeySecret,
    });
  } catch (err: any) {
    if (err?.kind === "DEFINITIVE_MISMATCH") {
      // Definitive payment integrity failure: mark Payment FAILED
      await prisma.payment.update({
        where: { id: payment.id, status: { not: "PAID" } },
        data: {
          status: "FAILED",
          providerPaymentId: paymentId,
        },
      });
      throw new Error("Payment verification failed.");
    }

    // TEMPORARY_PROVIDER_ERROR: fail closed for this attempt,
    // leave Payment PENDING for a later legitimate verification retry
    throw new Error("Payment verification temporarily unavailable. Please try again.");
  }

  // Atomic exactly-once fulfillment transaction.
  //
  // The conditional updateMany is the authoritative concurrency gate: only the
  // thread that successfully transitions this Payment from a non-PAID state to
  // PAID may grant entitlement. Concurrent verify/webhook/verify paths all
  // serialize on this single gate, so exactly one of them fulfills.
  //
  // The Payment status transition and the entitlement fulfillment live in the
  // SAME transaction and use the SAME transaction client, so they commit or
  // roll back together. A rollback also rolls back the -> PAID transition.
  let fulfilled = false;
  let updatedSub: UserEntitlementStatus | undefined;

  await prisma.$transaction(async (tx) => {
    const updateResult = await tx.payment.updateMany({
      where: {
        id: payment.id,
        // Strict PENDING→PAID gate: only a PENDING payment is awaiting fulfillment.
        // Blocks invalid transitions: REFUNDED→PAID, FAILED→PAID.
        status: "PENDING",
      },
      data: {
        status: "PAID",
        providerPaymentId: paymentId,
      },
    });

    if (updateResult.count === 0) {
      // Another concurrent path already fulfilled this payment.
      // Do NOT grant credits/tier.
      return;
    }

    fulfilled = true;

    if (payment.type === "SUBSCRIPTION" && payment.tier) {
      updatedSub = await setUserSubscriptionTier(userId, payment.tier, { tx });
    } else if (payment.type === "CREDIT_PACK" && payment.creditsPurchased) {
      updatedSub = await addPurchasedCredits(userId, payment.creditsPurchased, { tx });
    } else {
      updatedSub = await getUserSubscription(userId, null, { tx });
    }
  });

  if (!fulfilled) {
    const sub = await getUserSubscription(userId);
    return {
      success: true,
      alreadyProcessed: true,
      subscription: sub,
    };
  }

  return {
    success: true,
    alreadyProcessed: false,
    subscription: updatedSub!,
  };
}

/**
 * Fetches user payment history.
 */
export async function getUserPaymentHistory(userId: string) {
  return prisma.payment.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: 20,
  });
}
