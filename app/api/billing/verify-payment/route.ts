import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import { verifyAndProcessPayment } from "@/lib/billing/payment-service";
import { validateSameOrigin } from "@/lib/security/csrf";
import {
  isPaymentsEnabled,
  PAYMENTS_UNAVAILABLE_CODE,
  PAYMENTS_UNAVAILABLE_MESSAGE,
} from "@/lib/billing/payments-config";
import {
  checkRateLimit,
  createRateLimitResponse,
  RATE_LIMIT_POLICIES,
} from "@/lib/rate-limiter";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const csrf = validateSameOrigin(request);
    if (!csrf.ok) {
      return csrf.response;
    }

    const { user } = await getAuthenticatedUser(request);

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!isPaymentsEnabled()) {
      return NextResponse.json(
        {
          error: PAYMENTS_UNAVAILABLE_MESSAGE,
          code: PAYMENTS_UNAVAILABLE_CODE,
        },
        { status: 503 }
      );
    }

    const rateLimit = await checkRateLimit(
      `user:${user.id}:billing_verify_payment`,
      RATE_LIMIT_POLICIES.BILLING_VERIFY_PAYMENT
    );
    if (!rateLimit.allowed) {
      return createRateLimitResponse(rateLimit);
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid request payload." },
        { status: 400 }
      );
    }

    const { orderId, paymentId, signature } =
      body && typeof body === "object"
        ? (body as Record<string, unknown>)
        : {};

    if (
      typeof orderId !== "string" ||
      !orderId.trim() ||
      typeof paymentId !== "string" ||
      !paymentId.trim() ||
      typeof signature !== "string" ||
      !signature.trim()
    ) {
      return NextResponse.json(
        { error: "orderId, paymentId, and signature are required." },
        { status: 400 }
      );
    }

    const result = await verifyAndProcessPayment({
      userId: user.id,
      orderId: orderId.trim(),
      paymentId: paymentId.trim(),
      signature: signature.trim(),
    });

    return NextResponse.json(result);
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Payment verification failed.";
    console.error("Error verifying payment:", error);

    const isConfigError = message.includes("not configured") || message.includes("configuration is required");
    const explicitClientErrorMap: Record<string, string> = {
      "Payment order not found.": "Payment order not found.",
      "Invalid payment signature.": "Invalid payment signature.",
      "Payment verification failed.": "Payment verification failed.",
    };
    const safeExplicitMessage =
      explicitClientErrorMap[message] ||
      (message.startsWith("Payment cannot be fulfilled:") ||
      message.includes("already has an active")
        ? message
        : null);

    return NextResponse.json(
      {
        error:
          safeExplicitMessage ||
          "Unable to process your payment request right now. Please try again shortly.",
      },
      { status: isConfigError ? 503 : safeExplicitMessage ? 400 : 500 }
    );
  }
}
