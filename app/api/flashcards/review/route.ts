import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import { prisma } from "@/lib/prisma";
import { calculateNextReviewDate } from "@/lib/spaced-repetition";
import { REVIEW_IDEMPOTENCY_WINDOW_MS } from "@smartstudy/shared";
import {
  checkRateLimit,
  createRateLimitResponse,
  RATE_LIMIT_POLICIES,
} from "@/lib/rate-limiter";
import { parseJsonObject } from "@/lib/validations/api-requests";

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

    const { cardId, rating } = parsedBody.data; // rating: 1 (Again), 2 (Hard), 3 (Good), 4 (Easy)

    if (
      typeof cardId !== "string" ||
      !cardId.trim() ||
      typeof rating !== "number" ||
      !Number.isInteger(rating) ||
      rating < 1 ||
      rating > 4
    ) {
      return NextResponse.json(
        { error: "cardId and integer rating (1-4) are required." },
        { status: 400 }
      );
    }
    const cleanCardId = cardId.trim();

    const card = await prisma.flashcard.findFirst({
      where: { id: cleanCardId, deck: { userId: user.id } },
    });

    if (!card) {
      return NextResponse.json(
        { error: "Flashcard not found or access denied." },
        { status: 404 }
      );
    }

    const now = new Date();

    // IDEMPOTENCY GUARD 1: Rapid Duplicate / Replay Cooldown Window (60 seconds)
    // If the card was reviewed within the last 60 seconds, treat this submission as an idempotent
    // replay. Returns the existing card without advancing the spaced repetition stage again.
    if (
      card.lastReviewedAt &&
      now.getTime() - new Date(card.lastReviewedAt).getTime() < REVIEW_IDEMPOTENCY_WINDOW_MS
    ) {
      return NextResponse.json({
        success: true,
        card,
        alreadyReviewed: true,
        message: "Card review already processed recently.",
      });
    }

    let nextStage = card.reviewStage;
    if (rating === 1) {
      nextStage = 1; // Reset to stage 1
    } else if (rating === 2) {
      nextStage = Math.max(1, card.reviewStage);
    } else if (rating === 3) {
      nextStage = Math.min(5, card.reviewStage + 1);
    } else if (rating === 4) {
      nextStage = Math.min(5, card.reviewStage + 2);
    }

    const nextReviewAt = calculateNextReviewDate(now, nextStage);

    // IDEMPOTENCY GUARD 2: Optimistic Concurrency Control (OCC)
    // Uses the existing updatedAt timestamp to prevent parallel/concurrent requests at the exact same
    // millisecond from advancing the review stage twice. If another in-flight request updated the
    // record first, updateMany returns count === 0.
    const updateResult = await prisma.flashcard.updateMany({
      where: {
        id: cardId,
        deck: { userId: user.id },
        updatedAt: card.updatedAt,
      },
      data: {
        reviewStage: nextStage,
        lastReviewedAt: now,
        nextReviewAt,
      },
    });

    if (updateResult.count === 0) {
      // Concurrent update race lost to another thread; return fresh card safely
      const freshCard = await prisma.flashcard.findUnique({
        where: { id: cardId },
      });
      return NextResponse.json({
        success: true,
        card: freshCard || card,
        alreadyReviewed: true,
        message: "Concurrent review already processed.",
      });
    }

    if (card.topicId) {
      const topicUpdate = await prisma.topic.updateMany({
        where: {
          id: card.topicId,
          subject: { userId: user.id },
        },
        data: {
          reviewStage: nextStage,
          lastReviewedAt: now,
          nextReviewAt,
        },
      });

      if (topicUpdate.count === 0) {
        // Referenced topic no longer exists; silently clear stale topicId on card and deck
        await Promise.all([
          prisma.flashcard.updateMany({
            where: { id: card.id, deck: { userId: user.id }, topicId: card.topicId },
            data: { topicId: null },
          }),
          prisma.flashcardDeck.updateMany({
            where: { id: card.deckId, userId: user.id, topicId: card.topicId },
            data: { topicId: null },
          }),
        ]);
      }
    }

    const updatedCard = await prisma.flashcard.findUnique({
      where: { id: cardId },
    });

    return NextResponse.json({
      success: true,
      card: updatedCard || card,
      alreadyReviewed: false,
    });
  } catch (error) {
    console.error("Error updating flashcard review:", error);
    return NextResponse.json(
      { error: "Failed to record flashcard review." },
      { status: 500 }
    );
  }
}
