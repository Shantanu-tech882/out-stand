import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import {
  getUserSubscription,
  toClientSubscriptionDTO,
} from "@/lib/ai/subscription-engine";
import { getActiveModels, isTierAuthorized } from "@/lib/ai/model-registry";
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
      `user:${user.id}:read:subscription`,
      RATE_LIMIT_POLICIES.API_READ
    );
    if (!rateLimit.allowed) {
      return createRateLimitResponse(rateLimit);
    }

    const [sub, rawModels] = await Promise.all([
      getUserSubscription(user.id, user.email, { isEmailVerified: user.emailVerified }),
      getActiveModels(),
    ]);
    const models = rawModels.map((m) => ({
      ...m,
      isAuthorized: isTierAuthorized(sub.tier, m.requiredTier, sub.isAdmin),
    }));

    return NextResponse.json({
      subscription: toClientSubscriptionDTO(sub),
      models,
    });
  } catch (error) {
    console.error("Error fetching user subscription:", error);
    return NextResponse.json(
      { error: "Failed to fetch user subscription details." },
      { status: 500 }
    );
  }
}
