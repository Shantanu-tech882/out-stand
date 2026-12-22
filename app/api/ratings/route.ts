import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import { prisma } from "@/lib/prisma";
import {
  getDailyRatingSnapshot,
  toPublicRatingSummary,
} from "@/lib/ratings/rating-snapshot";
import { validateRatingValue } from "@/lib/ratings/validation";
import {
  checkRateLimit,
  createRateLimitResponse,
  RATE_LIMIT_POLICIES,
} from "@/lib/rate-limiter";
import { logRouteError } from "@/lib/logging/safe-error";
import { parseJsonObject } from "@/lib/validations/api-requests";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { user } = await getAuthenticatedUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rateLimit = await checkRateLimit(
      `user:${user.id}:read:ratings`,
      RATE_LIMIT_POLICIES.API_READ
    );
    if (!rateLimit.allowed) {
      return createRateLimitResponse(rateLimit);
    }

    const [existing, snapshot] = await Promise.all([
      prisma.userRating.findUnique({
        where: { userId: user.id },
        select: { rating: true, updatedAt: true },
      }),
      getDailyRatingSnapshot(),
    ]);

    return NextResponse.json({
      userRating: existing
        ? {
            rating: existing.rating,
            updatedAt: existing.updatedAt.toISOString(),
          }
        : null,
      community: toPublicRatingSummary(snapshot),
    });
  } catch (error) {
    logRouteError("GET /api/ratings", error);
    return NextResponse.json(
      { error: "Unable to load ratings right now." },
      { status: 500 }
    );
  }
}

async function handleSubmitRating(request: Request) {
  try {
    const { user } = await getAuthenticatedUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rateLimit = await checkRateLimit(
      `user:${user.id}:user_rating`,
      RATE_LIMIT_POLICIES.USER_RATING
    );
    if (!rateLimit.allowed) {
      return createRateLimitResponse(rateLimit);
    }

    const json = await parseJsonObject(request);
    if (!json.ok) {
      return json.response;
    }

    const parsed = validateRatingValue(json.data.rating);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    // Enforce strictly one-time rating per account before insert and via P2002 fallback.
    const existing = await prisma.userRating.findUnique({
      where: { userId: user.id },
      select: { id: true },
    });
    if (existing) {
      return NextResponse.json(
        { error: "You have already submitted your rating." },
        { status: 409 }
      );
    }

    // Insert strictly 1 rating per user without mutating the 24-hour RatingSnapshot early.
    const saved = await prisma.userRating.create({
      data: {
        userId: user.id,
        rating: parsed.value,
      },
      select: {
        rating: true,
        updatedAt: true,
      },
    });

    return NextResponse.json(
      {
        userRating: {
          rating: saved.rating,
          updatedAt: saved.updatedAt.toISOString(),
        },
        message: "Thanks for rating! Included in the next 24-hour community update.",
      },
      { status: 201 }
    );
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: unknown }).code === "P2002"
    ) {
      return NextResponse.json(
        { error: "You have already submitted your rating." },
        { status: 409 }
      );
    }
    logRouteError("PUT /api/ratings", error);
    return NextResponse.json(
      { error: "Unable to save your rating right now. Please try again." },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  return handleSubmitRating(request);
}

export async function POST(request: Request) {
  return handleSubmitRating(request);
}
