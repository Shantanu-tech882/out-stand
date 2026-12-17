import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import { prisma } from "@/lib/prisma";
import { calculateNextReviewDate } from "@/lib/spaced-repetition";
import { getFirebaseDataConnectContext } from "@/lib/firebase/data-connect";
import {
  getFirebaseReviewsForApi,
  isFirebaseSqlConnectReviewsEnabled,
  updateFirebaseReviewTopicForApi,
} from "@/lib/firebase/review-data";
import {
  checkRateLimit,
  createRateLimitResponse,
  RATE_LIMIT_POLICIES,
} from "@/lib/rate-limiter";
import { parseJsonObject } from "@/lib/validations/api-requests";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { user } = await getAuthenticatedUser(request);

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (isFirebaseSqlConnectReviewsEnabled()) {
      const context = await getFirebaseDataConnectContext(request);
      if (!context) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
      const reviews = await getFirebaseReviewsForApi(context);
      return NextResponse.json({ reviews });
    }

    const topics = await prisma.topic.findMany({
      where: {
        subject: { userId: user.id },
        nextReviewAt: { not: null },
      },
      include: { subject: true },
      orderBy: { nextReviewAt: "asc" },
    });

    const now = new Date();
    const todayStr = now.toISOString().split("T")[0];

    const reviews = topics.map((t) => {
      const reviewDateStr = t.nextReviewAt
        ? t.nextReviewAt.toISOString().split("T")[0]
        : todayStr;
      const diffMs =
        new Date(reviewDateStr + "T00:00:00.000Z").getTime() -
        new Date(todayStr + "T00:00:00.000Z").getTime();
      const daysUntilReview = Math.max(0, Math.ceil(diffMs / 86400000));

      return {
        topicId: t.id,
        topicName: t.name,
        subjectName: t.subject.name,
        reviewStage: t.reviewStage || 1,
        nextReviewAt: reviewDateStr,
        daysUntilReview,
      };
    });

    return NextResponse.json({ reviews });
  } catch (error) {
    console.error("Error fetching reviews:", error);
    return NextResponse.json(
      { error: "Failed to fetch review schedule." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const { user } = await getAuthenticatedUser(request);

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rateLimit = await checkRateLimit(
      `user:${user.id}:study_write`,
      RATE_LIMIT_POLICIES.STUDY_WRITE
    );
    if (!rateLimit.allowed) {
      return createRateLimitResponse(rateLimit);
    }

    const parsedBody = await parseJsonObject(request);
    if (!parsedBody.ok) {
      return parsedBody.response;
    }
    const { topicId } = parsedBody.data;

    if (!topicId || typeof topicId !== "string") {
      return NextResponse.json(
        { error: "Valid topicId is required." },
        { status: 400 }
      );
    }

    if (isFirebaseSqlConnectReviewsEnabled()) {
      const context = await getFirebaseDataConnectContext(request);
      if (!context) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
      const updatedTopic = await updateFirebaseReviewTopicForApi(context, topicId);
      if (!updatedTopic) {
        return NextResponse.json(
          { error: "Topic not found or access denied." },
          { status: 404 }
        );
      }
      return NextResponse.json({ success: true, topic: updatedTopic });
    }

    const topic = await prisma.topic.findUnique({
      where: { id: topicId },
      include: { subject: true },
    });

    if (!topic || topic.subject.userId !== user.id) {
      return NextResponse.json(
        { error: "Topic not found or access denied." },
        { status: 404 }
      );
    }

    const now = new Date();
    const nextStage = Math.min(5, (topic.reviewStage || 0) + 1);
    const nextReviewAt = calculateNextReviewDate(now, nextStage);

    const updatedTopic = await prisma.topic.update({
      where: { id: topic.id },
      data: {
        reviewStage: nextStage,
        lastReviewedAt: now,
        nextReviewAt,
        status: nextStage >= 4 ? "COMPLETED" : topic.status,
      },
    });

    return NextResponse.json({ success: true, topic: updatedTopic });
  } catch (error) {
    console.error("Error updating review:", error);
    return NextResponse.json(
      { error: "Failed to schedule review." },
      { status: 500 }
    );
  }
}
