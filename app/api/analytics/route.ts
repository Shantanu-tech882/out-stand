import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { calculateAdvancedAnalytics } from "@/lib/analytics-engine";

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
