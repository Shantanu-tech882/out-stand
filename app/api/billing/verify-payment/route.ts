import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import { verifyAndProcessPayment } from "@/lib/billing/payment-service";
import {
  checkRateLimit,
  createRateLimitResponse,
  RATE_LIMIT_POLICIES,
} from "@/lib/rate-limiter";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const { user } = await getAuthenticatedUser(request);

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rateLimit = await checkRateLimit(
      `user:${user.id}`,
      RATE_LIMIT_POLICIES.BILLING_VERIFY_PAYMENT
    );
    if (!rateLimit.allowed) {
      return createRateLimitResponse(rateLimit);
    }

    const body = await request.json();
    const { orderId, paymentId, signature } = body;

    if (!orderId || !paymentId || !signature) {
      return NextResponse.json(
        { error: "orderId, paymentId, and signature are required." },
        { status: 400 }
      );
    }

    const result = await verifyAndProcessPayment({
      userId: user.id,
      orderId,
      paymentId,
      signature,
    });

    return NextResponse.json(result);
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Payment verification failed.";
    console.error("Error verifying payment:", error);

    const isConfigError = message.includes("not configured");
    const isAuthOrSigError =
      message.includes("signature") ||
      message.includes("not found") ||
      message.includes("mismatch");

    return NextResponse.json(
      {
        error: isAuthOrSigError
          ? message
          : "Unable to process your payment request right now. Please try again shortly.",
      },
      { status: isConfigError ? 503 : isAuthOrSigError ? 400 : 500 }
    );
  }
}
