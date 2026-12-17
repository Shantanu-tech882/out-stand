import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import { getUserPaymentHistory } from "@/lib/billing/payment-service";
import {
  checkRateLimit,
  createRateLimitResponse,
  RATE_LIMIT_POLICIES,
} from "@/lib/rate-limiter";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { user } = await getAuthenticatedUser(request);

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rateLimit = await checkRateLimit(
      `user:${user.id}:read:billing_history`,
      RATE_LIMIT_POLICIES.API_READ
    );
    if (!rateLimit.allowed) {
      return createRateLimitResponse(rateLimit);
    }

    const history = await getUserPaymentHistory(user.id);
    return NextResponse.json(history);
  } catch (error) {
    console.error("Error fetching payment history:", error);
    return NextResponse.json(
      {
        error:
          "Unable to process your payment request right now. Please try again shortly.",
      },
      { status: 500 }
    );
  }
}
