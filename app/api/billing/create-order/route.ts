import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import { createPaymentOrder } from "@/lib/billing/payment-service";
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
      `user:${user.id}:billing_create_order`,
      RATE_LIMIT_POLICIES.BILLING_CREATE_ORDER
    );
    if (!rateLimit.allowed) {
      return createRateLimitResponse(rateLimit);
    }

    const parsedBody = await parseJsonObject(request);
    if (!parsedBody.ok) {
      return parsedBody.response;
    }
    const { type, tier, creditPackId } = parsedBody.data as {
      type?: unknown;
      tier?: unknown;
      creditPackId?: unknown;
    };

    if (typeof type !== "string" || !["SUBSCRIPTION", "CREDIT_PACK"].includes(type)) {
      return NextResponse.json(
        { error: "Valid type (SUBSCRIPTION or CREDIT_PACK) is required." },
        { status: 400 }
      );
    }

    const order = await createPaymentOrder({
      userId: user.id,
      type: type as "SUBSCRIPTION" | "CREDIT_PACK",
      tier: typeof tier === "string" ? (tier as any) : undefined,
      creditPackId: typeof creditPackId === "string" ? creditPackId : undefined,
    });

    return NextResponse.json(order);
  } catch (error: unknown) {
    const rawMessage =
      error instanceof Error ? error.message : "Failed to create payment order.";
    console.error("Error creating payment order:", error);

    const isExpectedValidationError =
      rawMessage.includes("Invalid subscription tier") ||
      rawMessage.includes("Invalid credit pack") ||
      rawMessage.includes("Invalid order amount") ||
      rawMessage.includes("Unsupported payment type") ||
      rawMessage.includes("currently have an active");

    if (isExpectedValidationError) {
      return NextResponse.json({ error: rawMessage }, { status: 400 });
    }

    const isUnavailable =
      rawMessage.includes("not configured") ||
      rawMessage.includes("gateway") ||
      rawMessage.includes("placeholder") ||
      rawMessage.includes("Authentication failed") ||
      rawMessage.includes("HTTP 401") ||
      rawMessage.includes("HTTP 403") ||
      rawMessage.includes("Database unavailable");

    return NextResponse.json(
      {
        error:
          "Unable to process your payment request right now. Please try again shortly.",
      },
      { status: isUnavailable ? 503 : 500 }
    );
  }
}
