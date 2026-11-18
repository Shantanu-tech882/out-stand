import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import { createPaymentOrder } from "@/lib/billing/payment-service";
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
      RATE_LIMIT_POLICIES.BILLING_CREATE_ORDER
    );
    if (!rateLimit.allowed) {
      return createRateLimitResponse(rateLimit);
    }

    const body = await request.json();
    const { type, tier, creditPackId } = body;

    if (!type || !["SUBSCRIPTION", "CREDIT_PACK"].includes(type)) {
      return NextResponse.json(
        { error: "Valid type (SUBSCRIPTION or CREDIT_PACK) is required." },
        { status: 400 }
      );
    }

    const order = await createPaymentOrder({
      userId: user.id,
      type,
      tier,
      creditPackId,
    });

    return NextResponse.json(order);
  } catch (error: any) {
    const rawMessage = error?.message || "Failed to create payment order.";
    console.error("Error creating payment order:", rawMessage);
    const isConfigError =
      rawMessage.includes("not configured") ||
      rawMessage.includes("gateway") ||
      rawMessage.includes("placeholder") ||
      rawMessage.includes("Authentication failed") ||
      rawMessage.includes("HTTP 401") ||
      rawMessage.includes("HTTP 403");

    const userMessage = isConfigError
      ? "Payment checkout is currently unavailable in this environment. Please try again later or contact support."
      : rawMessage;

    return NextResponse.json(
      { error: userMessage },
      { status: isConfigError ? 503 : 400 }
    );
  }
}
