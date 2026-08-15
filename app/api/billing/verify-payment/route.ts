import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { verifyAndProcessPayment } from "@/lib/billing/payment-service";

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
    const { orderId, paymentId, signature } = body;

    if (!orderId || !paymentId) {
      return NextResponse.json(
        { error: "orderId and paymentId are required." },
        { status: 400 }
      );
    }

    const result = await verifyAndProcessPayment({
      userId: user.id,
      orderId,
      paymentId,
      signature,
    });

    return NextResponse.json(result);
  } catch (error: any) {
    console.error("Error verifying payment:", error);
    return NextResponse.json(
      { error: error.message || "Payment verification failed." },
      { status: 500 }
    );
  }
}
