import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createPaymentOrder } from "@/lib/billing/payment-service";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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
    console.error("Error creating payment order:", error);
    return NextResponse.json(
      { error: error.message || "Failed to create payment order." },
      { status: 500 }
    );
  }
}
