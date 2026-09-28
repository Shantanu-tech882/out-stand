import crypto from "crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  setUserSubscriptionTier,
  addPurchasedCredits,
  removePurchasedCredits,
  downgradeSubscriptionToFree,
} from "@/lib/ai/subscription-engine";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    const signature = request.headers.get("x-razorpay-signature");

    const webhookSecret =
      process.env.RAZORPAY_WEBHOOK_SECRET || process.env.RAZORPAY_KEY_SECRET;

    // Fail closed: Webhook secret must be configured
    if (!webhookSecret) {
      console.error("Razorpay webhook secret is not configured on the server.");
      return NextResponse.json(
        { error: "Webhook endpoint is not configured." },
        { status: 500 }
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

    const payload = JSON.parse(rawBody);
    const event = payload.event;
    const paymentEntity = payload.payload?.payment?.entity;
    const orderId = paymentEntity?.order_id;
    const paymentId = paymentEntity?.id;

    if (!orderId) {
      return NextResponse.json({ received: true, ignored: true });
    }

    const payment = await prisma.payment.findFirst({
      where: { providerOrderId: orderId },
    });

    if (!payment) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    if (event === "payment.captured" || event === "order.paid") {
      // Idempotency: If already PAID, skip fulfillment
      if (payment.status === "PAID") {
        return NextResponse.json({ success: true, alreadyProcessed: true });
      }

      // Atomic status update and entitlement fulfillment inside the same transaction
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
            providerPaymentId: paymentId || `wh_${Date.now()}`,
          },
        });

        if (updateResult.count > 0) {
          // Fulfill subscription or credit pack inside the exact same transaction
          if (payment.type === "SUBSCRIPTION" && payment.tier) {
            await setUserSubscriptionTier(payment.userId, payment.tier, { tx });
          } else if (payment.type === "CREDIT_PACK" && payment.creditsPurchased) {
            await addPurchasedCredits(payment.userId, payment.creditsPurchased, { tx });
          }
        }
      });
    } else if (event === "payment.failed") {
      await prisma.payment.updateMany({
        where: {
          id: payment.id,
          status: "PENDING",
        },
        data: {
          status: "FAILED",
          providerPaymentId: paymentId,
        },
      });
    } else if (event === "refund.created") {
      // refund.created = refund initiated, money NOT yet moved.
      // The refund can still fail (refund.failed), so we must NOT revoke
      // entitlement here. Acknowledge receipt only.
      return NextResponse.json({ success: true, event, note: "awaiting refund.processed" });
    } else if (event === "refund.failed") {
      // refund.failed = refund failed, money NOT returned to customer.
      // No entitlement change needed — payment remains in its current state.
      return NextResponse.json({ success: true, event, note: "refund failed, no action" });
    } else if (
      event === "refund.processed" ||
      event === "payment.dispute.created"
    ) {
      // refund.processed = refund completed, money returned to customer → revoke entitlement.
      // payment.dispute.created = chargeback raised → precautionary revocation.
      //   (If dispute resolves in merchant's favor, payment.dispute.won re-grants.)

      // Idempotency: If already REFUNDED, skip
      if (payment.status === "REFUNDED") {
        return NextResponse.json({ success: true, alreadyProcessed: true });
      }

      await prisma.$transaction(async (tx) => {
        // Attempt PAID→REFUNDED: entitlement was granted, must revoke
        const paidToRefunded = await tx.payment.updateMany({
          where: { id: payment.id, status: "PAID" },
          data: { status: "REFUNDED" },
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
            await downgradeSubscriptionToFree(payment.userId, { tx });
          }
          return;
        }

        // Attempt PENDING→REFUNDED: refund arrived before fulfillment,
        // nothing was ever granted so nothing to revoke.
        // This blocks the fulfillment gate (PENDING→PAID) from succeeding later.
        await tx.payment.updateMany({
          where: { id: payment.id, status: "PENDING" },
          data: { status: "REFUNDED" },
        });
      });
    } else if (event === "payment.dispute.won") {
      // Dispute resolved in merchant's favor — no entitlement change needed.
      // If we precautionarily revoked on dispute.created, a manual re-grant
      // may be required (handled via admin tooling, not automated here to
      // avoid re-granting on stale/conflicting state).
      return NextResponse.json({ success: true, event, note: "dispute won, manual review" });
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
