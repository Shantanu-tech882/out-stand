import crypto from "crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  hasValidRazorpayCredentials,
  isRazorpayKeyPlaceholder,
  refundRazorpayPayment,
  RefundRazorpayResult,
} from "@/lib/billing/payment-service";
import {
  setUserSubscriptionTier,
  addPurchasedCredits,
  removePurchasedCredits,
  downgradeSubscriptionToFree,
  SUBSCRIPTION_ERROR_CODES,
} from "@/lib/ai/subscription-engine";

export const dynamic = "force-dynamic";

/**
 * Details returned from authoritative Razorpay payment lookup.
 */
interface ProviderPaymentDetails {
  orderId?: string;
  amount?: number;
  currency?: string;
  status?: string;
  amountRefunded?: number;
  refundStatus?: string;
}

/**
 * Queries Razorpay's API to fetch authoritative payment details including order association,
 * amount, currency, status, and cumulative refund status.
 * Used for refund/dispute reconciliation when providerPaymentId was not yet linked or when refund data is missing.
 */
async function fetchProviderPaymentDetails(paymentId: string): Promise<ProviderPaymentDetails | null> {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
  if (!hasValidRazorpayCredentials(keyId, keySecret)) {
    return null;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 5000);

  try {
    const authHeader = `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`;
    const res = await fetch(`https://api.razorpay.com/v1/payments/${paymentId}`, {
      method: "GET",
      headers: {
        Authorization: authHeader,
        "Content-Type": "application/json",
      },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = await res.json();
    return {
      orderId: typeof data.order_id === "string" && data.order_id.startsWith("order_") ? data.order_id : undefined,
      amount: typeof data.amount === "number" ? data.amount : undefined,
      currency: typeof data.currency === "string" ? data.currency : undefined,
      status: typeof data.status === "string" ? data.status.toLowerCase() : undefined,
      amountRefunded: typeof data.amount_refunded === "number" ? data.amount_refunded : undefined,
      refundStatus: typeof data.refund_status === "string" ? data.refund_status.toLowerCase() : undefined,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    const signature = request.headers.get("x-razorpay-signature");

    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim();

    // Fail closed: Webhook secret must be configured strictly (no fallback to API secret)
    if (!webhookSecret || isRazorpayKeyPlaceholder(webhookSecret)) {
      console.error("Razorpay webhook secret (RAZORPAY_WEBHOOK_SECRET) is not configured on the server.");
      return NextResponse.json(
        { error: "Webhook endpoint is not configured." },
        { status: 503 }
      );
    }

    // Fail closed: Signature header must be present
    if (!signature) {
      return NextResponse.json(
        { error: "Missing x-razorpay-signature header." },
        { status: 400 }
      );
    }

    // Verify webhook signature using timingSafeEqual
    const expectedSignature = crypto
      .createHmac("sha256", webhookSecret)
      .update(rawBody)
      .digest("hex");

    const sigBuffer = Buffer.from(signature);
    const expBuffer = Buffer.from(expectedSignature);

    if (
      sigBuffer.length !== expBuffer.length ||
      !crypto.timingSafeEqual(sigBuffer, expBuffer)
    ) {
      return NextResponse.json(
        { error: "Invalid webhook signature." },
        { status: 400 }
      );
    }

    let payload: any;
    try {
      payload = JSON.parse(rawBody);
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON webhook payload." },
        { status: 400 }
      );
    }
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      return NextResponse.json(
        { error: "Invalid JSON webhook payload." },
        { status: 400 }
      );
    }
    const event = typeof payload.event === "string" ? payload.event : "";
    const paymentEntity = payload.payload?.payment?.entity;
    const orderEntity = payload.payload?.order?.entity;
    const refundEntity = payload.payload?.refund?.entity;
    const disputeEntity = payload.payload?.dispute?.entity;

    // Event-aware ID extraction across order, payment, refund, and dispute payloads
    const orderId =
      (typeof orderEntity?.id === "string" && orderEntity.id.startsWith("order_") ? orderEntity.id : null) ||
      (typeof paymentEntity?.order_id === "string" && paymentEntity.order_id.startsWith("order_") ? paymentEntity.order_id : null);

    const paymentId =
      (typeof paymentEntity?.id === "string" && paymentEntity.id.startsWith("pay_") ? paymentEntity.id : null) ||
      (typeof refundEntity?.payment_id === "string" && refundEntity.payment_id.startsWith("pay_") ? refundEntity.payment_id : null) ||
      (typeof disputeEntity?.payment_id === "string" && disputeEntity.payment_id.startsWith("pay_") ? disputeEntity.payment_id : null);

    // Cross-entity validation: if both order and payment entities are present, their order IDs must match
    if (
      typeof orderEntity?.id === "string" &&
      typeof paymentEntity?.order_id === "string" &&
      orderEntity.id.startsWith("order_") &&
      paymentEntity.order_id.startsWith("order_") &&
      orderEntity.id !== paymentEntity.order_id
    ) {
      console.warn(
        `[Webhook] Order ID mismatch in payload: orderEntity.id=${orderEntity.id} vs paymentEntity.order_id=${paymentEntity.order_id}`
      );
      return NextResponse.json(
        { error: "Payload order entity and payment entity order_id mismatch." },
        { status: 400 }
      );
    }

    if (!orderId && !paymentId) {
      return NextResponse.json({
        received: true,
        ignored: true,
        reason: "No recognized order or payment identifier in payload.",
      });
    }

    // Consistent identifier resolution and conflict detection
    let payment: any = null;

    if (orderId && paymentId) {
      const paymentByOrder = await prisma.payment.findUnique({
        where: { providerOrderId: orderId },
      });
      const paymentByPay = await prisma.payment.findFirst({
        where: { providerPaymentId: paymentId },
      });

      // Conflict 1: orderId and paymentId map to two distinct internal payment records
      if (paymentByOrder && paymentByPay && paymentByOrder.id !== paymentByPay.id) {
        console.warn(
          `[Webhook] Conflicting payment records for orderId ${orderId} (${paymentByOrder.id}) and paymentId ${paymentId} (${paymentByPay.id})`
        );
        return NextResponse.json(
          { error: "Conflicting order and payment identifiers in webhook payload." },
          { status: 400 }
        );
      }

      // Conflict 2: payment found via paymentId belongs to an entirely different order
      if (paymentByPay && paymentByPay.providerOrderId && paymentByPay.providerOrderId !== orderId) {
        console.warn(
          `[Webhook] Order ID mismatch for payment ${paymentByPay.id}: expected ${paymentByPay.providerOrderId}, got ${orderId}`
        );
        return NextResponse.json({ error: "Order ID mismatch." }, { status: 400 });
      }

      // Conflict 3: payment found via orderId already has a DIFFERENT authoritative paymentId
      if (
        paymentByOrder &&
        paymentByOrder.providerPaymentId &&
        paymentByOrder.providerPaymentId !== paymentId &&
        paymentByOrder.providerPaymentId.startsWith("pay_")
      ) {
        console.warn(
          `[Webhook] Conflicting payment ID for order ${orderId}: record already bound to ${paymentByOrder.providerPaymentId}, incoming is ${paymentId}`
        );
        return NextResponse.json(
          { error: "Conflicting payment identifier for existing order." },
          { status: 400 }
        );
      }

      payment = paymentByOrder || paymentByPay;
    } else if (orderId) {
      payment = await prisma.payment.findUnique({
        where: { providerOrderId: orderId },
      });
    } else if (paymentId) {
      payment = await prisma.payment.findFirst({
        where: { providerPaymentId: paymentId },
      });

      // Self-healing / reconciliation fallback for refund/dispute events when providerPaymentId is missing in DB:
      if (!payment) {
        const providerData = await fetchProviderPaymentDetails(paymentId);
        if (providerData?.orderId) {
          const matchedByOrder = await prisma.payment.findUnique({
            where: { providerOrderId: providerData.orderId },
          });
          if (matchedByOrder) {
            // Reconcile missing providerPaymentId safely if currently null
            if (!matchedByOrder.providerPaymentId) {
              await prisma.payment.updateMany({
                where: { id: matchedByOrder.id, providerPaymentId: null },
                data: { providerPaymentId: paymentId },
              });
              matchedByOrder.providerPaymentId = paymentId;
            }
            payment = matchedByOrder;
          }
        }
      }
    }

    if (!payment) {
      // Return 503 retryable status so Razorpay retries webhook delivery if event raced internal commit
      return NextResponse.json(
        { error: "Payment record not found or not yet committed; retryable." },
        { status: 503 }
      );
    }

    // Inspect existing hold status: if already refunded or processed, acknowledge idempotently
    let existingMeta: Record<string, any> = {};
    try {
      existingMeta = payment.metadata ? JSON.parse(payment.metadata) : {};
    } catch {}

    if (existingMeta.holdReason === "STACKING_CAP_EXCEEDED" && (existingMeta.refundStatus === "PROCESSED" || payment.status === "REFUNDED")) {
      return NextResponse.json({
        success: true,
        event,
        alreadyProcessed: true,
        note: "Payment exceeded stacking cap and was previously refunded.",
      });
    }

    // Event Handler 1: payment.authorized
    // Authorized funds are held by the gateway, but capture has not yet occurred.
    // Must NOT fulfill entitlements, and must NOT downgrade a PAID payment.
    if (event === "payment.authorized") {
      if (paymentId && !payment.providerPaymentId && payment.status !== "REFUNDED" && payment.status !== "FAILED") {
        await prisma.payment.updateMany({
          where: { id: payment.id, providerPaymentId: null },
          data: { providerPaymentId: paymentId },
        });
      }
      return NextResponse.json({
        success: true,
        event,
        status: payment.status,
        note: "Payment authorized; awaiting payment.captured or order.paid for fulfillment.",
      });
    }

    // Event Handler 2: payment.captured and order.paid
    if (event === "payment.captured" || event === "order.paid") {
      // Terminal state protection: REFUNDED and FAILED cannot transition to PAID
      if (payment.status === "REFUNDED" || payment.status === "FAILED") {
        if (paymentId && !payment.providerPaymentId) {
          await prisma.payment.updateMany({
            where: { id: payment.id, providerPaymentId: null },
            data: { providerPaymentId: paymentId },
          });
        }
        return NextResponse.json({
          success: true,
          alreadyProcessed: true,
          status: payment.status,
          note: `Payment is in terminal status ${payment.status}; fulfillment blocked.`,
        });
      }

      // Idempotency & Safe Identifier Reconciliation:
      // If already PAID, do NOT fulfill a second time, but safely backfill providerPaymentId if null.
      if (payment.status === "PAID") {
        if (paymentId && !payment.providerPaymentId) {
          await prisma.payment.updateMany({
            where: {
              id: payment.id,
              status: "PAID",
              providerPaymentId: null,
            },
            data: {
              providerPaymentId: paymentId,
            },
          });
          return NextResponse.json({
            success: true,
            alreadyProcessed: true,
            reconciled: true,
          });
        }

        if (
          paymentId &&
          payment.providerPaymentId &&
          payment.providerPaymentId !== paymentId &&
          payment.providerPaymentId.startsWith("pay_")
        ) {
          console.warn(
            `[Webhook] Conflicting paymentId ${paymentId} received for already PAID payment ${payment.id} with providerPaymentId ${payment.providerPaymentId}`
          );
          return NextResponse.json(
            { error: "Conflicting payment identifier for already paid payment." },
            { status: 400 }
          );
        }

        return NextResponse.json({ success: true, alreadyProcessed: true });
      }

      // Amount, Currency, and Status Verification before fulfillment:
      const expectedAmountPaise = Math.round(payment.amount * 100);
      const expectedCurrency = payment.currency;

      let isVerified = false;

      if (event === "payment.captured") {
        const payAmount = typeof paymentEntity?.amount === "number" ? paymentEntity.amount : null;
        const payCurrency = typeof paymentEntity?.currency === "string" ? paymentEntity.currency : null;
        const payStatus = typeof paymentEntity?.status === "string" ? paymentEntity.status.toLowerCase() : null;

        if (
          payStatus === "captured" &&
          payAmount === expectedAmountPaise &&
          payCurrency === expectedCurrency
        ) {
          isVerified = true;
        } else {
          console.warn(
            `[Webhook] payment.captured validation failed for payment ${payment.id}: status=${payStatus}, amount=${payAmount} (expected ${expectedAmountPaise}), currency=${payCurrency} (expected ${expectedCurrency})`
          );
        }
      } else if (event === "order.paid") {
        const orderStatus = typeof orderEntity?.status === "string" ? orderEntity.status.toLowerCase() : null;
        // Require authoritative amount_paid > 0. Never fall back to merchant-requested order.amount.
        const orderPaidAmount =
          typeof orderEntity?.amount_paid === "number" && orderEntity.amount_paid > 0
            ? orderEntity.amount_paid
            : null;
        const orderCurrency = typeof orderEntity?.currency === "string" ? orderEntity.currency : null;

        const payStatus = typeof paymentEntity?.status === "string" ? paymentEntity.status.toLowerCase() : null;
        const payAmount = typeof paymentEntity?.amount === "number" ? paymentEntity.amount : null;
        const payCurrency = typeof paymentEntity?.currency === "string" ? paymentEntity.currency : null;

        if (paymentEntity) {
          // If a payment entity is present, its status MUST strictly be "captured"
          const paymentValid =
            payStatus === "captured" &&
            payAmount === expectedAmountPaise &&
            payCurrency === expectedCurrency;
          const orderValid =
            orderStatus === "paid" &&
            orderPaidAmount === expectedAmountPaise &&
            (orderCurrency === null || orderCurrency === expectedCurrency);

          if (paymentValid && orderValid) {
            isVerified = true;
          }
        } else if (
          orderStatus === "paid" &&
          orderPaidAmount === expectedAmountPaise &&
          orderCurrency === expectedCurrency
        ) {
          isVerified = true;
        }

        if (!isVerified) {
          console.warn(
            `[Webhook] order.paid validation failed for payment ${payment.id}: orderStatus=${orderStatus}, amount_paid=${orderPaidAmount} (expected ${expectedAmountPaise}), currency=${orderCurrency} (expected ${expectedCurrency})`
          );
        }
      }

      if (!isVerified) {
        return NextResponse.json(
          { error: "Payment verification failed: amount, currency, or status mismatch." },
          { status: 400 }
        );
      }

      // Authoritative payment identifier: NEVER write synthetic placeholders (e.g. wh_timestamp)
      const authoritativePaymentId = paymentId || payment.providerPaymentId || null;

      let isStackingCapError = false;
      try {
        // Atomic status update and entitlement fulfillment inside the exact same transaction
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
              ...(authoritativePaymentId ? { providerPaymentId: authoritativePaymentId } : {}),
            },
          });

          if (updateResult.count > 0) {
            // Fulfill subscription or credit pack inside the exact same transaction
            if (payment.type === "SUBSCRIPTION" && payment.tier) {
              await setUserSubscriptionTier(payment.userId, payment.tier, { tx, paymentId: payment.id });
            } else if (payment.type === "CREDIT_PACK" && payment.creditsPurchased) {
              await addPurchasedCredits(payment.userId, payment.creditsPurchased, { tx });
            }
          }
        });
      } catch (fulfillmentErr: any) {
        // Authoritative typed error code check (no fragile message string matching)
        const isConflictCode =
          fulfillmentErr?.code === SUBSCRIPTION_ERROR_CODES.ACTIVE_SUBSCRIPTION_EXISTS;

        if (isConflictCode) {
          isStackingCapError = true;
        } else {
          throw fulfillmentErr;
        }
      }

      if (isStackingCapError) {
        // Phase 1: Atomic Hold & Worker Lease Acquisition in DB via CAS
        let meta: Record<string, any> = {};
        try {
          meta = payment.metadata ? JSON.parse(payment.metadata) : {};
        } catch {}

        const nowIso = new Date().toISOString();
        const workerId = "webhook_" + Date.now();
        meta.holdReason = "ACTIVE_SUBSCRIPTION_EXISTS";
        meta.heldAt = meta.heldAt || nowIso;
        meta.capturedAmountPaise = expectedAmountPaise;
        meta.refundStatus = meta.refundStatus || "HOLD_ACQUIRED";
        meta.refundReceipt = meta.refundReceipt || "rfnd_active_" + payment.id;
        meta.claimLeaseExpiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();
        meta.claimedByWorkerId = workerId;

        const leaseResult = await prisma.payment.updateMany({
          where: {
            id: payment.id,
            status: "PENDING",
            updatedAt: payment.updatedAt,
          },
          data: {
            ...(authoritativePaymentId ? { providerPaymentId: authoritativePaymentId } : {}),
            metadata: JSON.stringify(meta),
            updatedAt: new Date(),
          },
        });

        if (leaseResult.count === 0) {
          // Concurrent worker acquired lease or updated record: fail closed with 503 for retry
          return NextResponse.json(
            { error: "Concurrent hold lease acquisition in progress; retryable." },
            { status: 503 }
          );
        }

        // Phase 2: Out-of-Transaction Gateway Refund Execution (with pre-flight check)
        let refundResult: RefundRazorpayResult = { success: false, error: "No payment ID available" };
        const rzpPaymentId = authoritativePaymentId;

        if (rzpPaymentId && rzpPaymentId.startsWith("pay_")) {
          refundResult = await refundRazorpayPayment({
            paymentId: rzpPaymentId,
            amountInPaise: expectedAmountPaise,
            reason: "Active subscription already exists. Automatic refund.",
            receipt: meta.refundReceipt,
          });
        }

        // Phase 3: Final State Transition & Reconciliation with Fail-Closed DB Guard
        meta.claimLeaseExpiresAt = null;

        if (refundResult.success) {
          meta.refundStatus = refundResult.isPendingGateway ? "REFUND_PENDING_GATEWAY" : "PROCESSED";
          meta.refundedAutomatically = true;
          if (refundResult.refundId) meta.refundId = refundResult.refundId;
          if (refundResult.isAlreadyRefunded) meta.alreadyRefunded = true;

          const commitResult = await prisma.payment.updateMany({
            where: { id: payment.id, status: "PENDING" },
            data: {
              status: refundResult.isPendingGateway ? "PENDING" : "REFUNDED",
              metadata: JSON.stringify(meta),
              updatedAt: new Date(),
            },
          });

          if (commitResult.count === 0 && !refundResult.isPendingGateway) {
            // Concurrent webhook already transitioned status; check if REFUNDED
            const fresh = await prisma.payment.findUnique({ where: { id: payment.id } });
            if (fresh?.status !== "REFUNDED") {
              console.error("[Webhook] Failed to persist refund state for payment", payment.id);
              return NextResponse.json(
                { error: "Unable to process your payment request right now. Please try again shortly." },
                { status: 503 }
              );
            }
          }

          return NextResponse.json({
            success: true,
            event,
            held: true,
            holdReason: "ACTIVE_SUBSCRIPTION_EXISTS",
            refunded: !refundResult.isPendingGateway,
            gatewayPending: refundResult.isPendingGateway,
            ...(refundResult.refundId ? { refundId: refundResult.refundId } : {}),
            note: refundResult.isPendingGateway
              ? "Active subscription already exists. Refund submitted and pending gateway settlement."
              : "Active subscription already exists. Payment refunded automatically.",
          });
        }

        if (refundResult.isRetryable) {
          meta.refundStatus = "RETRY_REQUIRED";
          meta.lastRefundError = refundResult.error;

          await prisma.payment.updateMany({
            where: { id: payment.id, status: "PENDING" },
            data: {
              metadata: JSON.stringify(meta),
              updatedAt: new Date(),
            },
          });

          return NextResponse.json(
            {
              error: "Active subscription exists; gateway refund temporarily unavailable. Retryable.",
              retryable: true,
            },
            { status: 503 }
          );
        }

        // Definitive Error (e.g. invalid merchant balance or account error)
        meta.refundStatus = "ADMIN_REVIEW_REQUIRED";
        meta.lastRefundError = refundResult.error;

        const dbSuccess = await prisma.payment.updateMany({
          where: { id: payment.id, status: "PENDING" },
          data: {
            metadata: JSON.stringify(meta),
            updatedAt: new Date(),
          },
        });

        // Fail-closed guard: only return 200 if DB successfully recorded ADMIN_REVIEW_REQUIRED
        if (dbSuccess.count === 0) {
          console.error("[Webhook] Failed to record administrative hold state for payment", payment.id);
          return NextResponse.json(
            { error: "Unable to process your payment request right now. Please try again shortly." },
            { status: 500 }
          );
        }

        console.warn(
          "[Webhook] Active subscription exists for payment " + payment.id + ". Refund requires admin review: " + refundResult.error
        );

        return NextResponse.json({
          success: true,
          event,
          held: true,
          holdReason: "ACTIVE_SUBSCRIPTION_EXISTS",
          refunded: false,
          adminReviewRequired: true,
          note: "Active subscription already exists. Payment held on account for administrative review.",
        });
      }
    } else if (event === "payment.failed") {
      await prisma.payment.updateMany({
        where: {
          id: payment.id,
          status: "PENDING",
        },
        data: {
          status: "FAILED",
          ...(paymentId && !payment.providerPaymentId ? { providerPaymentId: paymentId } : {}),
        },
      });
    } else if (event === "refund.created") {
      return NextResponse.json({ success: true, event, note: "awaiting refund.processed" });
    } else if (event === "refund.failed") {
      return NextResponse.json({ success: true, event, note: "refund failed, no action" });
    } else if (event === "refund.processed") {
      const expectedAmountPaise = Math.round(payment.amount * 100);

      // Extract this specific refund amount (paise)
      const thisRefundAmountPaise =
        typeof refundEntity?.amount === "number" && refundEntity.amount > 0
          ? refundEntity.amount
          : null;

      // Extract cumulative payment entity information if provided in webhook payload
      let cumulativeRefundedPaise =
        typeof paymentEntity?.amount_refunded === "number" && paymentEntity.amount_refunded >= 0
          ? paymentEntity.amount_refunded
          : null;
      let providerRefundStatus =
        typeof paymentEntity?.refund_status === "string"
          ? paymentEntity.refund_status.toLowerCase()
          : null;

      // If cumulative refund data is missing from payload, attempt server-side provider reconciliation
      if ((cumulativeRefundedPaise === null || providerRefundStatus === null) && paymentId) {
        const providerData = await fetchProviderPaymentDetails(paymentId);
        if (providerData) {
          if (providerData.amountRefunded !== undefined) {
            cumulativeRefundedPaise = providerData.amountRefunded;
          }
          if (providerData.refundStatus !== undefined) {
            providerRefundStatus = providerData.refundStatus;
          }
        }
      }

      // Check single full refund (this event alone covers 100% of expected payment amount)
      const isSingleFullRefund =
        thisRefundAmountPaise !== null && thisRefundAmountPaise === expectedAmountPaise;

      // Check cumulative full refund (cumulative refunded reaches or exceeds expected total)
      const isCumulativeFullRefund =
        (providerRefundStatus === "full" &&
          cumulativeRefundedPaise !== null &&
          cumulativeRefundedPaise >= expectedAmountPaise) ||
        (cumulativeRefundedPaise !== null &&
          cumulativeRefundedPaise >= expectedAmountPaise);

      const isVerifiedFullRefund = isSingleFullRefund || isCumulativeFullRefund;

      // Check whether this is a verified partial refund
      const isVerifiedPartialRefund =
        providerRefundStatus === "partial" ||
        (cumulativeRefundedPaise !== null &&
          cumulativeRefundedPaise > 0 &&
          cumulativeRefundedPaise < expectedAmountPaise) ||
        (thisRefundAmountPaise !== null && thisRefundAmountPaise < expectedAmountPaise);

      if (isVerifiedPartialRefund && !isVerifiedFullRefund) {
        console.warn(
          `[Webhook] Partial refund of ${thisRefundAmountPaise ?? "unknown"} paise received on payment ${payment.id} (cumulative: ${cumulativeRefundedPaise ?? "unknown"}/${expectedAmountPaise} paise). Automatic revocation skipped pending policy decision.`
        );
        return NextResponse.json({
          success: true,
          event,
          partial: true,
          refundAmount: thisRefundAmountPaise,
          cumulativeRefunded: cumulativeRefundedPaise,
          note: "Partial refund acknowledged; manual review required for partial entitlement revocation.",
        });
      }

      // Ambiguous or malformed refund: amount is missing, null, or cumulative status cannot be verified
      if (!isVerifiedFullRefund) {
        console.warn(
          `[Webhook] Ambiguous or malformed refund payload received for payment ${payment.id}. Missing or unverified cumulative refund data; automatic revocation skipped.`
        );
        return NextResponse.json({
          success: true,
          event,
          ambiguous: true,
          note: "Refund event acknowledged for manual review; unverified or missing refund amount.",
        });
      }

      // Verified full refund completed: money returned to customer → revoke entitlement.
      // Idempotency: If already REFUNDED, skip
      if (payment.status === "REFUNDED") {
        return NextResponse.json({ success: true, alreadyProcessed: true });
      }

      await prisma.$transaction(async (tx) => {
        // Attempt PAID→REFUNDED: entitlement was granted, must revoke
        const paidToRefunded = await tx.payment.updateMany({
          where: { id: payment.id, status: "PAID" },
          data: {
            status: "REFUNDED",
            ...(paymentId && !payment.providerPaymentId ? { providerPaymentId: paymentId } : {}),
          },
        });

        if (paidToRefunded.count > 0) {
          // Revoke what was granted
          if (payment.type === "CREDIT_PACK" && payment.creditsPurchased) {
            await removePurchasedCredits(
              payment.userId,
              payment.creditsPurchased,
              { tx }
            );
          } else if (payment.type === "SUBSCRIPTION" && payment.tier) {
            // Strict historical refund guard: only revoke if this payment activated the current subscription
            const currentSub = await tx.userSubscription.findUnique({
              where: { userId: payment.userId },
            });

            if (currentSub && currentSub.activePaymentId === payment.id) {
              await downgradeSubscriptionToFree(payment.userId, { tx });
            } else {
              console.log(
                `[Webhook] Historical or inactive subscription payment ${payment.id} refunded. Current subscription for user ${payment.userId} (activePaymentId: ${currentSub?.activePaymentId}) remains untouched.`
              );
            }
          }
          return;
        }

        // Attempt PENDING→REFUNDED: refund arrived before fulfillment,
        // nothing was ever granted so nothing to revoke.
        // This blocks the fulfillment gate (PENDING→PAID) from succeeding later.
        await tx.payment.updateMany({
          where: { id: payment.id, status: "PENDING" },
          data: {
            status: "REFUNDED",
            ...(paymentId && !payment.providerPaymentId ? { providerPaymentId: paymentId } : {}),
          },
        });
      });
    } else if (event === "payment.dispute.created") {
      // Dispute opened by customer/bank. Money is under review by payment gateway.
      // Must NOT automatically revoke subscription or credits merely because a dispute was opened.
      // Flag as review-required without mutating payment status or entitlements.
      console.warn(
        `[Webhook] Dispute opened on payment ${payment.id} (status: ${payment.status}). Entitlements unchanged, flagged for manual dispute review.`
      );
      return NextResponse.json({
        success: true,
        event,
        note: "Dispute opened; flagged for manual review without mutating payment status or entitlements.",
      });
    } else if (
      event === "payment.dispute.won" ||
      event === "payment.dispute.lost" ||
      event === "payment.dispute.closed"
    ) {
      console.log(`[Webhook] Dispute outcome (${event}) received for payment ${payment.id}. Manual review required.`);
      return NextResponse.json({
        success: true,
        event,
        note: `Dispute outcome (${event}) acknowledged; requires manual administrative review.`,
      });
    }

    return NextResponse.json({ success: true, event });
  } catch (error: any) {
    console.error("Error processing Razorpay webhook:", error?.message || "Internal error");
    return NextResponse.json(
      { error: "Webhook processing error." },
      { status: 500 }
    );
  }
}
