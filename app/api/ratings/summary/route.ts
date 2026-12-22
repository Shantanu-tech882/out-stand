import { NextResponse } from "next/server";
import {
  getDailyRatingSnapshot,
  toPublicRatingSummary,
} from "@/lib/ratings/rating-snapshot";
import { logRouteError } from "@/lib/logging/safe-error";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const snapshot = await getDailyRatingSnapshot();
    const summary = toPublicRatingSummary(snapshot);

    return NextResponse.json(summary, {
      status: 200,
      headers: {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
      },
    });
  } catch (error) {
    logRouteError("GET /api/ratings/summary", error);
    return NextResponse.json(
      { error: "Community ratings are temporarily unavailable." },
      { status: 500 }
    );
  }
}
