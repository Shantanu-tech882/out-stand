import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getUserPaymentHistory } from "@/lib/billing/payment-service";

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

    const history = await getUserPaymentHistory(user.id);
    return NextResponse.json(history);
  } catch (error) {
    console.error("Error fetching payment history:", error);
    return NextResponse.json(
      { error: "Failed to fetch billing history." },
      { status: 500 }
    );
  }
}
