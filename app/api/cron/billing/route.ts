import { NextResponse } from "next/server";
import crypto from "crypto";
import { reconcileHeldPayments } from "@/lib/billing/payment-service";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return POST(request);
}

/**
 * Internal scheduled cron route to reconcile held payments and recover from webhook retry exhaustion.
 * Strictly protected by CRON_SECRET authorization.
 */
export async function POST(request: Request) {
  try {
    const cronSecret = process.env.CRON_SECRET?.trim();
    if (!cronSecret) {
      console.error("[Cron Billing] CRON_SECRET is not configured on server.");
      return NextResponse.json({ error: "Cron endpoint not configured." }, { status: 503 });
    }

    const authHeader = request.headers.get("authorization");
    let token = "";
    if (authHeader && authHeader.startsWith("Bearer ")) {
      token = authHeader.substring(7).trim();
    } else {
      token = (request.headers.get("x-cron-secret") || "").trim();
    }

    if (!token) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const expectedBuffer = Buffer.from(cronSecret);
    const tokenBuffer = Buffer.from(token);

    if (
      expectedBuffer.length !== tokenBuffer.length ||
      !crypto.timingSafeEqual(expectedBuffer, tokenBuffer)
    ) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const results = await reconcileHeldPayments();

    return NextResponse.json({
      success: true,
      reconciledCount: results.length,
      details: results,
    });
  } catch (error: any) {
    console.error("[Cron Billing] Reconciliation error:", error?.message || error);
    return NextResponse.json(
      { error: "Internal reconciliation failure." },
      { status: 500 }
    );
  }
}

