import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { calculateNextReviewDate } from "@/lib/spaced-repetition";
import { addXpAndCheckAchievements } from "@/lib/gamification";

export async function POST(request: Request) {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { cardId, rating } = await request.json(); // rating: 1 (Again), 2 (Hard), 3 (Good), 4 (Easy)

    if (!cardId || typeof rating !== "number") {
      return NextResponse.json(
        { error: "cardId and rating (1-4) are required." },
        { status: 400 }
      );
    }

    const card = await prisma.flashcard.findFirst({
      where: { id: cardId, deck: { userId: user.id } },
    });

    if (!card) {
      return NextResponse.json(
        { error: "Flashcard not found or access denied." },
        { status: 404 }
      );
    }

    const now = new Date();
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

    const updatedCard = await prisma.flashcard.update({
      where: { id: cardId },
      data: {
        reviewStage: nextStage,
        lastReviewedAt: now,
        nextReviewAt,
      },
    });

    if (card.topicId) {
      await prisma.topic.update({
        where: { id: card.topicId },
        data: {
          reviewStage: nextStage,
          lastReviewedAt: now,
          nextReviewAt,
        },
      }).catch(() => {});
    }

    // Award Gamification XP for completing review
    await addXpAndCheckAchievements(user.id, 40, "REVIEW_COMPLETED");

    return NextResponse.json({ success: true, card: updatedCard });
  } catch (error) {
    console.error("Error updating flashcard review:", error);
    return NextResponse.json(
      { error: "Failed to record flashcard review." },
      { status: 500 }
    );
  }
}
