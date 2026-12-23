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
import { parseJsonObject } from "@/lib/validations/api-requests";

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

    const parsedBody = await parseJsonObject(request);
    if (!parsedBody.ok) {
      return parsedBody.response;
    }

    const { orderId, paymentId, signature } = parsedBody.data;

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

    const isActiveSubConflict =
      message.includes("Active subscription already exists") ||
      message.includes("already has an active");
    if (isActiveSubConflict) {
      return NextResponse.json(
        {
          error:
            "Active subscription already exists. Your payment has been safely placed on hold and queued for automatic refund.",
        },
        { status: 409 }
      );
    }

    const isConfigError = message.includes("not configured") || message.includes("configuration is required");
    const explicitClientErrorMap: Record<string, string> = {
      "Payment order not found.": "Payment order not found.",
      "Invalid payment signature.": "Invalid payment signature.",
      "Payment verification failed.": "Payment verification failed.",
    };
    const safeExplicitMessage =
      explicitClientErrorMap[message] ||
      (message.startsWith("Payment cannot be fulfilled:") ? message : null);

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
