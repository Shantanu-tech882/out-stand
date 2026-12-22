import { NextResponse } from "next/server";
import crypto from "node:crypto";
import {
  recomputeDailyRatingSnapshot,
  toPublicRatingSummary,
} from "@/lib/ratings/rating-snapshot";
import { logRouteError } from "@/lib/logging/safe-error";

export const dynamic = "force-dynamic";

/**
 * Daily cron endpoint refreshing the singleton RatingSnapshot ("daily").
 * Strictly fail-closed (HTTP 401) when CRON_SECRET is missing or mismatched.
 */
export async function GET(request: Request) {
  try {
    const cronSecret = process.env.CRON_SECRET?.trim();
    if (!cronSecret) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const authHeader = request.headers.get("authorization") || "";
    if (!authHeader.startsWith("Bearer ")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const expectedBuf = Buffer.from(cronSecret);
    const tokenBuf = Buffer.from(token);
    if (
      expectedBuf.length !== tokenBuf.length ||
      !crypto.timingSafeEqual(expectedBuf, tokenBuf)
    ) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const snapshot = await recomputeDailyRatingSnapshot(new Date());
    return NextResponse.json({
      ok: true,
      summary: toPublicRatingSummary(snapshot),
    });
  } catch (error) {
    logRouteError("GET /api/cron/refresh-ratings", error);
    return NextResponse.json(
      { error: "Unable to refresh ratings snapshot." },
      { status: 500 }
    );
  }
}
