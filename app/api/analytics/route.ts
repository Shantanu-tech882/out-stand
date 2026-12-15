import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import { calculateAdvancedAnalytics } from "@/lib/analytics-engine";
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
      `user:${user.id}:analytics`,
      RATE_LIMIT_POLICIES.ANALYTICS_READ
    );
    if (!rateLimit.allowed) {
      return createRateLimitResponse(rateLimit);
    }

    const analytics = await calculateAdvancedAnalytics(user.id);
    return NextResponse.json(analytics);
  } catch (error) {
    console.error("Error fetching analytics:", error);
    return NextResponse.json(
      { error: "Failed to calculate analytics." },
      { status: 500 }
    );
  }
}
