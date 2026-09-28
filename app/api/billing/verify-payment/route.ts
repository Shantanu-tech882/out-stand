import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/supabase/auth-helper";
import { verifyAndProcessPayment } from "@/lib/billing/payment-service";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const { user } = await getAuthenticatedUser(request);

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { orderId, paymentId, signature } = body;

    if (!orderId || !paymentId || !signature) {
      return NextResponse.json(
        { error: "orderId, paymentId, and signature are required." },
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
    const message = error?.message || "Payment verification failed.";
    console.error("Error verifying payment:", message);
    const isConfigError = message.includes("not configured");
    const isAuthOrSigError =
      message.includes("signature") || message.includes("not found");
    return NextResponse.json(
      { error: message },
      { status: isConfigError ? 503 : isAuthOrSigError ? 400 : 500 }
    );
  }
}
