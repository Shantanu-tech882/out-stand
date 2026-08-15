import crypto from "crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  setUserSubscriptionTier,
  addPurchasedCredits,
} from "@/lib/ai/subscription-engine";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    const signature = request.headers.get("x-razorpay-signature");

    const webhookSecret =
      process.env.RAZORPAY_WEBHOOK_SECRET || process.env.RAZORPAY_KEY_SECRET;

    // Verify webhook signature if secret configured
    if (webhookSecret && signature) {
      const expectedSignature = crypto
        .createHmac("sha256", webhookSecret)
        .update(rawBody)
        .digest("hex");

      if (expectedSignature !== signature) {
        return NextResponse.json(
          { error: "Invalid webhook signature." },
          { status: 400 }
        );
      }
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

    // Idempotency: Ignore if already marked PAID
    if (payment.status === "PAID") {
      return NextResponse.json({ success: true, alreadyProcessed: true });
    }

    if (event === "payment.captured" || event === "order.paid") {
      // Fulfill subscription or credit pack
      if (payment.type === "SUBSCRIPTION" && payment.tier) {
        await setUserSubscriptionTier(payment.userId, payment.tier);
      } else if (payment.type === "CREDIT_PACK" && payment.creditsPurchased) {
        await addPurchasedCredits(payment.userId, payment.creditsPurchased);
      }

      await prisma.payment.update({
        where: { id: payment.id },
        data: {
          status: "PAID",
          providerPaymentId: paymentId || `wh_${Date.now()}`,
        },
      });
    } else if (event === "payment.failed") {
      await prisma.payment.update({
        where: { id: payment.id },
        data: {
          status: "FAILED",
          providerPaymentId: paymentId,
        },
      });
    }

    return NextResponse.json({ success: true, event });
  } catch (error: any) {
    console.error("Error processing Razorpay webhook:", error);
    return NextResponse.json(
      { error: error.message || "Webhook processing error." },
      { status: 500 }
    );
  }
}
