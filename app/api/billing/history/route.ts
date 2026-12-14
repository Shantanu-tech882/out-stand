import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import { getUserPaymentHistory } from "@/lib/billing/payment-service";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { user } = await getAuthenticatedUser(request);

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const history = await getUserPaymentHistory(user.id);
    return NextResponse.json(history);
  } catch (error) {
    console.error("Error fetching payment history:", error);
    return NextResponse.json(
      {
        error:
          "Unable to process your payment request right now. Please try again shortly.",
      },
      { status: 500 }
    );
  }
}
