import { NextResponse } from "next/server";
import crypto from "crypto";
import { reconcileStaleReservations } from "@/lib/ai/credit-engine";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return POST(request);
}

export async function POST(request: Request) {
  try {
    const cronSecret = process.env.CRON_SECRET?.trim();

    // Fail closed: the secret must exist
    if (!cronSecret) {
      console.error("CRON_SECRET is not configured on the server.");
      return NextResponse.json(
        { error: "Cron endpoint is not configured." },
        { status: 503 }
      );
    }

    // Get the authorization token
    const authHeader = request.headers.get("authorization");
    let token = "";
    if (authHeader && authHeader.startsWith("Bearer ")) {
      token = authHeader.substring(7).trim();
    } else {
      token = (request.headers.get("x-cron-secret") || "").trim();
    }

    if (!token) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    // Use timing-safe compare
    const expectedBuffer = Buffer.from(cronSecret);
    const tokenBuffer = Buffer.from(token);

    if (
      expectedBuffer.length !== tokenBuffer.length ||
      !crypto.timingSafeEqual(expectedBuffer, tokenBuffer)
    ) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    // Read optional batchSize from body (or default to 50 in engine)
    let batchSize: number | undefined;
    try {
      const body = await request.json();
      if (typeof body?.batchSize === "number" && body.batchSize > 0) {
        batchSize = Math.min(body.batchSize, 500); // capped limit
      }
    } catch {
      // Body is not JSON or doesn't exist, ignore
    }

    // Reconcile stale reservations
    const result = await reconcileStaleReservations({ batchSize });

    return NextResponse.json({
      success: true,
      markedStale: result.markedStale,
      expired: result.expired,
    });
  } catch (error: any) {
    console.error("Cron /reconcile-credits error:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
