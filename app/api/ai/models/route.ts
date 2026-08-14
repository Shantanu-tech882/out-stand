import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getActiveModels } from "@/lib/ai/model-registry";
import { getUserSubscription } from "@/lib/ai/subscription-engine";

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

    const sub = await getUserSubscription(user.id);
    const allModels = await getActiveModels();

    const models = allModels.map((m) => {
      const tierLevels = { FREE: 1, PRO: 2, ULTRA: 3 };
      const userLevel = tierLevels[sub.tier] || 1;
      const modelLevel = tierLevels[m.requiredTier] || 1;
      return {
        ...m,
        isAuthorized: userLevel >= modelLevel,
      };
    });

    return NextResponse.json(models);
  } catch (error) {
    console.error("Error fetching AI models:", error);
    return NextResponse.json(
      { error: "Failed to fetch available AI models." },
      { status: 500 }
    );
  }
}
