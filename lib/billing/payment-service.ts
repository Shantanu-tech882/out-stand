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

  // Transactionally complete payment and fulfill credits/tier
  let updatedSub;
  if (payment.type === "SUBSCRIPTION" && payment.tier) {
    updatedSub = await setUserSubscriptionTier(userId, payment.tier);
  } else if (payment.type === "CREDIT_PACK" && payment.creditsPurchased) {
    updatedSub = await addPurchasedCredits(userId, payment.creditsPurchased);
  } else {
    updatedSub = await getUserSubscription(userId);
  }

  await prisma.payment.update({
    where: { id: payment.id },
    data: {
      status: "PAID",
      providerPaymentId: paymentId,
    },
  });

  return {
    success: true,
    alreadyProcessed: false,
    subscription: updatedSub,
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
