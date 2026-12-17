import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import { getActiveModels, isTierAuthorized } from "@/lib/ai/model-registry";
import { getUserSubscription } from "@/lib/ai/subscription-engine";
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
      `user:${user.id}:read:ai_models`,
      RATE_LIMIT_POLICIES.API_READ
    );
    if (!rateLimit.allowed) {
      return createRateLimitResponse(rateLimit);
    }

    const sub = await getUserSubscription(user.id, user.email, { isEmailVerified: user.emailVerified });
    const allModels = await getActiveModels();

    const models = allModels.map((m) => ({
      ...m,
      isAuthorized: isTierAuthorized(sub.tier, m.requiredTier, sub.isAdmin),
    }));

    return NextResponse.json(models);
  } catch (error) {
    console.error("Error fetching AI models:", error);
    return NextResponse.json(
      { error: "Something went wrong while processing your request. Please try again." },
      { status: 500 }
    );
  }
}
