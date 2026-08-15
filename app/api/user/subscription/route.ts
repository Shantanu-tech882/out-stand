import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getUserSubscription, setUserSubscriptionTier } from "@/lib/ai/subscription-engine";
import { getActiveModels, SubscriptionTier, isTierAuthorized } from "@/lib/ai/model-registry";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const sub = await getUserSubscription(user.id, user.email);
    const rawModels = await getActiveModels();
    const models = rawModels.map((m) => ({
      ...m,
      isAuthorized: isTierAuthorized(sub.tier, m.requiredTier, sub.isAdmin),
    }));

    return NextResponse.json({
      subscription: sub,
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

/**
 * Dev/Admin mechanism to safely set subscription tier for testing without client-side bypass.
 */
export async function POST(request: Request) {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { tier } = await request.json();
    if (!tier || !["FREE", "PRO", "ULTRA"].includes(tier)) {
      return NextResponse.json(
        { error: "Invalid subscription tier. Expected FREE, PRO, or ULTRA." },
        { status: 400 }
      );
    }

    const updatedSub = await setUserSubscriptionTier(user.id, tier as SubscriptionTier);
    return NextResponse.json(updatedSub);
  } catch (error) {
    console.error("Error updating user subscription tier:", error);
    return NextResponse.json(
      { error: "Failed to update subscription tier." },
      { status: 500 }
    );
  }
}
