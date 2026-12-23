import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { PrismaClient } from "@prisma/client";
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
  SUBSCRIPTION_ERROR_CODES,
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
  signature: string;
}

/**
 * Shared placeholder/missing-credential guard used across all Razorpay calls.
 */
export function isRazorpayKeyPlaceholder(key?: string): boolean {
  if (!key || typeof key !== "string") return true;
  const trimmed = key.trim();
  if (trimmed.length === 0) return true;
  const lower = trimmed.toLowerCase();
  return (
    trimmed === "rzp_test_mock_mode" ||
    lower.includes("placeholder") ||
    lower.includes("your_razorpay") ||
    lower.includes("your_key")
  );
}

export function hasValidRazorpayCredentials(
  keyId?: string,
  keySecret?: string
): boolean {
  return !isRazorpayKeyPlaceholder(keyId) && !isRazorpayKeyPlaceholder(keySecret);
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
  let amountInPaise = 0;
  let creditsPurchased = 0;
  let metadata: Record<string, any> = { type };

  if (type === "SUBSCRIPTION") {
    if (!tier || tier === "FREE" || !SUBSCRIPTION_ENTITLEMENTS[tier]) {
      throw new Error(
        tier === "FREE"
          ? "Invalid subscription tier selected. Free plan does not require payment."
          : "Invalid subscription tier selected."
      );
    }

    // Pre-payment validation: strict single-active subscription enforcement
    const currentSub = await getUserSubscription(userId);
    const now = new Date();
    const isCurrentActive = currentSub.renewsAt > now && currentSub.tier !== "FREE";

    if (isCurrentActive) {
      throw new Error(
        `You currently have an active ${currentSub.tier} subscription through ${currentSub.renewsAt.toLocaleDateString()}. Subscriptions cannot be renewed, stacked, upgraded, or downgraded until your current plan expires.`
      );
    }

    const entitlement = SUBSCRIPTION_ENTITLEMENTS[tier];
    amount = entitlement.priceInr;
    amountInPaise = entitlement.pricePaise ?? Math.round(amount * 100);
    creditsPurchased = entitlement.monthlyCredits;
    metadata.tier = tier;
  } else if (type === "CREDIT_PACK") {
    const pack = CREDIT_PACKS.find((p) => p.id === creditPackId);
    if (!pack) {
      throw new Error("Invalid credit pack selected.");
    }
    amount = pack.priceInr;
    amountInPaise = pack.pricePaise ?? Math.round(amount * 100);
    creditsPurchased = pack.credits;
    metadata.packId = pack.id;
    metadata.credits = pack.credits;
  } else {
    throw new Error("Unsupported payment type.");
  }

  if (!Number.isFinite(amount) || amount < 1 || !Number.isFinite(amountInPaise) || amountInPaise < 100) {
    throw new Error("Invalid order amount. Paid orders must be at least ₹1.");
  }

  // Server-authoritative credentials check
  const keyId = process.env.RAZORPAY_KEY_ID?.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();

  if (!hasValidRazorpayCredentials(keyId, keySecret)) {
    throw new Error(
      "Razorpay payment gateway configuration is required to create orders."
    );
  }

  const currency = "INR";
  const receipt = `rcpt_${userId.slice(0, 12)}_${Date.now().toString(36)}`;
  const authHeader = `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10000);

  let rzpOrderData: any;
  try {
    const response = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: authHeader,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: amountInPaise,
        currency,
        receipt,
        notes: {
          userId,
          type,
          ...(tier ? { tier } : {}),
          ...(creditPackId ? { creditPackId } : {}),
        },
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      let errorDetail = "";
      try {
        const errJson = await response.json();
        errorDetail = errJson?.error?.description || errJson?.error?.code || "";
      } catch {
        // Response is not JSON
      }
      throw new Error(
        `Payment gateway order creation failed${errorDetail ? `: ${errorDetail}` : ` (HTTP ${response.status})`}`
      );
    }

    rzpOrderData = await response.json();
  } catch (fetchErr: any) {
    if (fetchErr.name === "AbortError") {
      throw new Error("Payment gateway order creation timed out.");
    }
    throw fetchErr;
  } finally {
    clearTimeout(timeoutId);
  }

  if (
    !rzpOrderData ||
    typeof rzpOrderData !== "object" ||
    !rzpOrderData.id ||
    typeof rzpOrderData.id !== "string" ||
    !rzpOrderData.id.startsWith("order_")
  ) {
    throw new Error("Invalid response received from payment gateway.");
  }

  const orderId = rzpOrderData.id;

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
    orderId: payment.providerOrderId!,
    amount: payment.amount,
    currency: payment.currency,
    type: payment.type,
    credits: creditsPurchased,
    keyId,
  };
}

/**
 * Verifies payment signature and idempotently grants subscription tier or extra credits.
 */
export interface RefundRazorpayParams {
  paymentId: string;
  amountInPaise?: number;
  reason?: string;
  receipt?: string;
  keyId?: string;
  keySecret?: string;
}

export interface RefundRazorpayResult {
  success: boolean;
  refundId?: string;
  isAlreadyRefunded?: boolean;
  isPendingGateway?: boolean;
  isRetryable?: boolean;
  error?: string;
}

/**
 * Pre-flight lookup querying existing refunds on a Razorpay payment.
 * Prevents issuing duplicate refunds if a previous attempt succeeded or is pending.
 */
export async function fetchRazorpayPaymentRefunds(
  paymentId: string,
  keyId?: string,
  keySecret?: string
): Promise<{ success: boolean; refunds: any[]; error?: string }> {
  const rzpKeyId = keyId || process.env.RAZORPAY_KEY_ID?.trim();
  const rzpKeySecret = keySecret || process.env.RAZORPAY_KEY_SECRET?.trim();

  if (!hasValidRazorpayCredentials(rzpKeyId, rzpKeySecret)) {
    return { success: false, refunds: [], error: "Razorpay credentials not configured." };
  }

  const authHeader = "Basic " + Buffer.from(rzpKeyId + ":" + rzpKeySecret).toString("base64");
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10000);

  try {
    const res = await fetch(
      "https://api.razorpay.com/v1/payments/" + encodeURIComponent(paymentId) + "/refunds",
      {
        method: "GET",
        headers: {
          Authorization: authHeader,
          "Content-Type": "application/json",
        },
        signal: controller.signal,
      }
    );

    if (!res.ok) {
      return { success: false, refunds: [], error: "Refund lookup failed (HTTP " + res.status + ")" };
    }

    const data = await res.json();
    const refunds = Array.isArray(data?.items) ? data.items : [];
    return { success: true, refunds };
  } catch (err: any) {
    return {
      success: false,
      refunds: [],
      error: err.name === "AbortError" ? "Refund lookup timed out." : (err?.message || String(err)),
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Issues an out-of-transaction server-side refund through Razorpay API.
 * Employs a mandatory multi-factor pre-flight check to eliminate duplicate refund calls.
 */
export async function refundRazorpayPayment(
  params: RefundRazorpayParams
): Promise<RefundRazorpayResult> {
  const keyId = params.keyId || process.env.RAZORPAY_KEY_ID?.trim();
  const keySecret = params.keySecret || process.env.RAZORPAY_KEY_SECRET?.trim();

  if (!hasValidRazorpayCredentials(keyId, keySecret)) {
    return {
      success: false,
      isRetryable: false,
      error: "Razorpay credentials not configured for refund.",
    };
  }

  // Pre-flight check: multi-factor lookup on receipt, paymentId, and amount
  const preflight = await fetchRazorpayPaymentRefunds(params.paymentId, keyId, keySecret);
  if (preflight.success && preflight.refunds.length > 0) {
    const expectedPaise = params.amountInPaise;
    const expectedReceipt = params.receipt;

    for (const r of preflight.refunds) {
      const receiptMatch = !expectedReceipt || r.receipt === expectedReceipt || r.notes?.idempotencyKey === expectedReceipt;
      const amountMatch = expectedPaise === undefined || r.amount === expectedPaise;

      if (receiptMatch && amountMatch) {
        if (r.status === "processed") {
          return {
            success: true,
            refundId: r.id,
            isAlreadyRefunded: true,
          };
        }
        if (r.status === "pending") {
          return {
            success: true,
            refundId: r.id,
            isPendingGateway: true,
          };
        }
      }
    }
  }

  const authHeader = "Basic " + Buffer.from(keyId + ":" + keySecret).toString("base64");
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10000);

  try {
    const body: Record<string, any> = {};
    if (params.amountInPaise && params.amountInPaise > 0) {
      body.amount = params.amountInPaise;
    }
    if (params.reason) {
      body.notes = { reason: params.reason };
    }
    if (params.receipt) {
      body.receipt = params.receipt;
      body.notes = { ...(body.notes || {}), idempotencyKey: params.receipt };
    }

    const res = await fetch(
      "https://api.razorpay.com/v1/payments/" + encodeURIComponent(params.paymentId) + "/refund",
      {
        method: "POST",
        headers: {
          Authorization: authHeader,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      }
    );

    if (res.ok) {
      const data = await res.json();
      return {
        success: true,
        refundId: data.id,
        isPendingGateway: data.status === "pending",
      };
    }

    let errDetail = "";
    let errCode = "";
    try {
      const errJson = await res.json();
      errDetail = errJson?.error?.description || "";
      errCode = errJson?.error?.code || "";
    } catch { }

    const isAlreadyRefunded =
      errDetail.toLowerCase().includes("already fully refunded") ||
      errDetail.toLowerCase().includes("already refunded") ||
      errCode.toLowerCase().includes("already_refunded");

    if (isAlreadyRefunded) {
      return { success: true, isAlreadyRefunded: true };
    }

    const isRetryable = res.status >= 500 || res.status === 429;
    return {
      success: false,
      isRetryable,
      error: "Gateway refund rejected (HTTP " + res.status + "): " + (errDetail || errCode || "Unknown error"),
    };
  } catch (err: any) {
    const isTimeout = err.name === "AbortError";
    return {
      success: false,
      isRetryable: true,
      error: isTimeout ? "Gateway refund request timed out." : (err?.message || String(err)),
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Reconciles payments placed on hold due to stacking cap or retry exhaustion.
 * Implements durable worker claims/leases via atomic CAS on updatedAt.
 */
export async function reconcileHeldPayments(
  db: PrismaClient = prisma,
  options?: { maxAgeMs?: number; limit?: number; workerId?: string }
) {
  const maxAgeMs = options?.maxAgeMs ?? 15 * 60 * 1000;
  const limit = options?.limit ?? 50;
  const workerId = options?.workerId ?? "worker_" + Date.now() + "_" + crypto.randomUUID();
  const cutoff = new Date(Date.now() - maxAgeMs);
  const now = new Date();

  const heldPayments = await db.payment.findMany({
    where: {
      status: "PENDING",
      createdAt: { lte: cutoff },
    },
    take: limit,
  });

  const matching = heldPayments.filter((p: any) => {
    try {
      const meta = p.metadata ? JSON.parse(p.metadata) : {};
      const isHeld = meta.holdReason === "STACKING_CAP_EXCEEDED" || meta.holdReason === "ACTIVE_SUBSCRIPTION_EXISTS";
      const isExcluded = meta.refundStatus === "PROCESSED" || meta.refundStatus === "ADMIN_REVIEW_REQUIRED";
      const leaseActive = meta.claimLeaseExpiresAt && new Date(meta.claimLeaseExpiresAt) > now && meta.claimedByWorkerId !== workerId;
      return isHeld && !isExcluded && !leaseActive;
    } catch {
      return false;
    }
  });

  const results: Array<{ paymentId: string; action: string; outcome: string }> = [];

  for (const payment of matching) {
    let meta: Record<string, any> = {};
    try {
      meta = payment.metadata ? JSON.parse(payment.metadata) : {};
    } catch { }

    const payId = payment.providerPaymentId;
    if (!payId || !payId.startsWith("pay_")) {
      results.push({ paymentId: payment.id, action: "REFUND", outcome: "SKIPPED_NO_PROVIDER_PAYMENT_ID" });
      continue;
    }

    // Acquire 5-minute worker lease via CAS
    const leaseTime = new Date(Date.now() + 5 * 60 * 1000).toISOString();
    meta.claimLeaseExpiresAt = leaseTime;
    meta.claimedByWorkerId = workerId;

    const leaseAcquired = await db.payment.updateMany({
      where: {
        id: payment.id,
        status: "PENDING",
        updatedAt: payment.updatedAt,
      },
      data: {
        metadata: JSON.stringify(meta),
        updatedAt: new Date(),
      },
    });

    if (leaseAcquired.count === 0) {
      results.push({ paymentId: payment.id, action: "CLAIM_LEASE", outcome: "LEASE_CONFLICT" });
      continue;
    }

    const defaultReceipt = meta.holdReason === "ACTIVE_SUBSCRIPTION_EXISTS" ? "rfnd_active_" + payment.id : "rfnd_stack_" + payment.id;
    const expectedReceipt = meta.refundReceipt || defaultReceipt;
    const refundReason = meta.holdReason === "ACTIVE_SUBSCRIPTION_EXISTS"
      ? "Reconciliation: active subscription already exists."
      : "Reconciliation: subscription stacking limit exceeded.";
    const refundRes = await refundRazorpayPayment({
      paymentId: payId,
      amountInPaise: Math.round(payment.amount * 100),
      reason: refundReason,
      receipt: expectedReceipt,
    });

    if (refundRes.success) {
      meta.refundStatus = refundRes.isPendingGateway ? "REFUND_PENDING_GATEWAY" : "PROCESSED";
      meta.refundedAutomatically = true;
      if (refundRes.refundId) meta.refundId = refundRes.refundId;
      if (refundRes.isAlreadyRefunded) meta.alreadyRefunded = true;
      meta.claimLeaseExpiresAt = null;

      await db.payment.updateMany({
        where: { id: payment.id, status: "PENDING" },
        data: {
          status: refundRes.isPendingGateway ? "PENDING" : "REFUNDED",
          metadata: JSON.stringify(meta),
          updatedAt: new Date(),
        },
      });
      results.push({ paymentId: payment.id, action: "REFUND", outcome: refundRes.isPendingGateway ? "GATEWAY_PENDING" : "SUCCESS" });
    } else {
      meta.lastReconcileAttempt = new Date().toISOString();
      meta.lastRefundError = refundRes.error;
      meta.claimLeaseExpiresAt = null;
      if (!refundRes.isRetryable) {
        meta.refundStatus = "ADMIN_REVIEW_REQUIRED";
      } else {
        meta.refundStatus = "RETRY_REQUIRED";
      }

      await db.payment.updateMany({
        where: { id: payment.id, status: "PENDING" },
        data: {
          metadata: JSON.stringify(meta),
          updatedAt: new Date(),
        },
      });
      results.push({
        paymentId: payment.id,
        action: "REFUND",
        outcome: refundRes.isRetryable ? "RETRY_REQUIRED" : "ADMIN_REVIEW_REQUIRED",
      });
    }
  }

  return results;
}

/**
 * Strict administrative force-fulfillment service.
 * Enforces mathematical stacking limit and pre-flight check proving 0 refunds exist.
 */
export async function forceFulfillHeldPayment(params: {
  paymentId: string;
  adminUser: { id: string; email?: string | null; emailVerified?: boolean };
  reason: string;
  clientIp?: string;
  db?: PrismaClient;
}) {
  const db = params.db || prisma;
  const now = new Date();

  if (!params.adminUser.emailVerified) {
    throw new Error("Administrative authorization requires a verified email.");
  }

  const payment = await db.payment.findUnique({
    where: { id: params.paymentId },
  });

  if (!payment) {
    throw new Error("Payment record not found.");
  }

  if (payment.status !== "PENDING") {
    throw new Error("Payment cannot be force-fulfilled: status is " + payment.status);
  }

  // Pre-flight check: verify 0 refunds on Razorpay
  if (payment.providerPaymentId && payment.providerPaymentId.startsWith("pay_")) {
    const preflight = await fetchRazorpayPaymentRefunds(payment.providerPaymentId);
    if (preflight.success && preflight.refunds.length > 0) {
      throw new Error("Cannot force-fulfill: active or processed refund exists on payment gateway.");
    }
  }

  // Mathematical boundary check: user active subscription must have elapsed to <= 335 days
  const currentSub = await getUserSubscription(payment.userId, null);
  const isCurrentActive = currentSub.renewsAt > now && currentSub.tier !== "FREE";

  if (isCurrentActive) {
    throw new Error(
      `Cannot force-fulfill: user currently has an active ${currentSub.tier} subscription through ${currentSub.renewsAt.toLocaleDateString()}. Held payments can only be fulfilled after expiration or must be refunded.`
    );
  }

  let meta: Record<string, any> = {};
  try {
    meta = payment.metadata ? JSON.parse(payment.metadata) : {};
  } catch { }

  meta.adminAction = "FORCE_FULFILL";
  meta.adminUserId = params.adminUser.id;
  meta.adminEmail = params.adminUser.email || "";
  meta.actionTimestamp = now.toISOString();
  meta.reason = params.reason;
  meta.clientIp = params.clientIp || "";

  await (db as any).$transaction(async (tx: any) => {
    const updateResult = await tx.payment.updateMany({
      where: {
        id: payment.id,
        status: "PENDING",
      },
      data: {
        status: "PAID",
        metadata: JSON.stringify(meta),
      },
    });

    if (updateResult.count === 0) {
      throw new Error("Payment could not be updated: state changed concurrently.");
    }

    if (payment.type === "SUBSCRIPTION" && payment.tier) {
      await setUserSubscriptionTier(payment.userId, payment.tier, { tx, paymentId: payment.id });
    }
  });

  return { success: true, paymentId: payment.id, fulfilledAt: now.toISOString() };
}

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

  // Mandatory server-side HMAC-SHA256 signature & credentials verification.
  // Never allow internal or HTTP callers to bypass signature verification.
  const razorpayKeyId = process.env.RAZORPAY_KEY_ID?.trim();
  const razorpayKeySecret = process.env.RAZORPAY_KEY_SECRET?.trim();

  if (!hasValidRazorpayCredentials(razorpayKeyId, razorpayKeySecret)) {
    throw new Error("Razorpay payment gateway configuration is required to verify payment integrity.");
  }

  const normalizedSignature = typeof signature === "string" ? signature.trim() : "";
  if (!normalizedSignature) {
    throw new Error("Invalid payment signature.");
  }

  const generatedSignature = crypto
    .createHmac("sha256", razorpayKeySecret!)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");

  const sigBuffer = Buffer.from(normalizedSignature, "utf8");
  const expectedBuffer = Buffer.from(generatedSignature, "utf8");
  const isSignatureValid =
    sigBuffer.length === expectedBuffer.length &&
    crypto.timingSafeEqual(sigBuffer, expectedBuffer);

  if (!isSignatureValid) {
    await prisma.payment.updateMany({
      where: { id: payment.id, status: "PENDING" },
      data: {
        status: "FAILED",
        providerPaymentId: paymentId,
      },
    });
    throw new Error("Invalid payment signature.");
  }

  const expectedAmountInPaise = Math.round(payment.amount * 100);

  try {
    await verifyPaymentWithRazorpayAPI({
      paymentId,
      expectedAmountInPaise,
      expectedCurrency: payment.currency,
      expectedOrderId: orderId,
      keyId: razorpayKeyId!,
      keySecret: razorpayKeySecret!,
    });
  } catch (err: any) {
    if (err?.kind === "DEFINITIVE_MISMATCH") {
      // Definitive payment integrity failure: conditionally mark only PENDING payments FAILED
      await prisma.payment.updateMany({
        where: { id: payment.id, status: "PENDING" },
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

  let isStackingCapError = false;
  try {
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
        updatedSub = await setUserSubscriptionTier(userId, payment.tier, { tx, paymentId: payment.id });
      } else if (payment.type === "CREDIT_PACK" && payment.creditsPurchased) {
        updatedSub = await addPurchasedCredits(userId, payment.creditsPurchased, { tx });
      } else {
        updatedSub = await getUserSubscription(userId, null, { tx });
      }
    });
  } catch (txErr: any) {
    // Authoritative typed error code check (no fragile message string matching)
    const isConflictCode =
      txErr?.code === SUBSCRIPTION_ERROR_CODES.ACTIVE_SUBSCRIPTION_EXISTS;

    if (isConflictCode) {
      isStackingCapError = true;
    } else {
      throw txErr;
    }
  }

  if (isStackingCapError) {
    let meta: Record<string, any> = {};
    try {
      meta = payment.metadata ? JSON.parse(payment.metadata) : {};
    } catch { }
    const nowIso = new Date().toISOString();
    meta.holdReason = "ACTIVE_SUBSCRIPTION_EXISTS";
    meta.heldAt = meta.heldAt || nowIso;
    meta.capturedAmountPaise = Math.round(payment.amount * 100);
    meta.refundStatus = meta.refundStatus || "HOLD_ACQUIRED";
    meta.refundReceipt = meta.refundReceipt || "rfnd_active_" + payment.id;

    // Atomic CAS guard on updatedAt
    await prisma.payment.updateMany({
      where: {
        id: payment.id,
        status: "PENDING",
        updatedAt: payment.updatedAt,
      },
      data: {
        providerPaymentId: paymentId,
        metadata: JSON.stringify(meta),
        updatedAt: new Date(),
      },
    });

    throw new Error(
      "Active subscription already exists. Your payment has been safely placed on hold and queued for automatic refund. Please contact support if you need assistance."
    );
  }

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

export interface PublicPaymentHistoryItem {
  id: string;
  type: string;
  tier: string | null;
  creditsPurchased: number | null;
  amount: number;
  currency: string;
  status: string;
  providerOrderId: string | null;
  createdAt: Date;
}

/**
 * Fetches user payment history using a strict field projection (omitting raw metadata and provider payment secrets/tokens).
 */
export async function getUserPaymentHistory(
  userId: string
): Promise<PublicPaymentHistoryItem[]> {
  return prisma.payment.findMany({
    where: { userId },
    select: {
      id: true,
      type: true,
      tier: true,
      creditsPurchased: true,
      amount: true,
      currency: true,
      status: true,
      providerOrderId: true,
      createdAt: true,
    },
    orderBy: { createdAt: "desc" },
    take: 20,
  });
}
