import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import { prisma } from "@/lib/prisma";
import { getUserSubscription } from "@/lib/ai/subscription-engine";
import { buildNotificationCenterPayload } from "@/lib/notifications/notification-builder";
import {
  checkRateLimit,
  createRateLimitResponse,
  RATE_LIMIT_POLICIES,
} from "@/lib/rate-limiter";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { user } = await getAuthenticatedUser(request);

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rateLimit = await checkRateLimit(
      `user:${user.id}:read:notifications`,
      RATE_LIMIT_POLICIES.API_READ
    );
    if (!rateLimit.allowed) {
      return createRateLimitResponse(rateLimit);
    }

    const now = new Date();

    const [subjects, subscription, dueFlashcardsCount] = await Promise.all([
      prisma.subject.findMany({
        where: { userId: user.id },
        select: {
          id: true,
          name: true,
          examDate: true,
          topics: {
            select: {
              status: true,
            },
          },
        },
        orderBy: { examDate: "asc" },
      }),
      getUserSubscription(user.id, user.email, {
        isEmailVerified: user.emailVerified,
        now,
      }),
      prisma.flashcard.count({
        where: {
          deck: { userId: user.id },
          nextReviewAt: { lte: now },
        },
      }),
    ]);

    const payload = buildNotificationCenterPayload({
      subjects,
      subscription,
      dueFlashcardsCount,
      now,
    });

    return NextResponse.json(payload);
  } catch (error) {
    console.error("Error fetching notifications:", error);
    return NextResponse.json(
      { error: "Failed to fetch notifications." },
      { status: 500 }
    );
  }
}
