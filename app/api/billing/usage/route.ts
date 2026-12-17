import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import {
  getUserSubscription,
  toClientSubscriptionDTO,
} from "@/lib/ai/subscription-engine";
import { getUserUsageAnalytics } from "@/lib/ai/usage-analytics";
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
      `user:${user.id}:read:billing_usage`,
      RATE_LIMIT_POLICIES.API_READ
    );
    if (!rateLimit.allowed) {
      return createRateLimitResponse(rateLimit);
    }

    const [subscription, usageAnalytics] = await Promise.all([
      getUserSubscription(user.id, user.email, {
        isEmailVerified: user.emailVerified,
      }),
      getUserUsageAnalytics(user.id),
    ]);

    return NextResponse.json({
      subscription: toClientSubscriptionDTO(subscription),
      totalCreditsConsumed: usageAnalytics.totalCreditsConsumed,
      totalRequests: usageAnalytics.totalRequests,
      featureStats: usageAnalytics.featureStats,
      modelStats: usageAnalytics.modelStats,
    });
  } catch (error) {
    console.error("Error fetching AI usage stats:", error);
    return NextResponse.json(
      {
        error:
          "Unable to process your payment request right now. Please try again shortly.",
      },
      { status: 500 }
    );
  }
}
