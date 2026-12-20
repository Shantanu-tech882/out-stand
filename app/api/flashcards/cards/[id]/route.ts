import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import { deleteUserFlashcardCard } from "@/lib/study/content-deletion";
import { prisma } from "@/lib/prisma";
import { parseJsonObject, parseOptionalId } from "@/lib/validations/api-requests";
import {
  checkRateLimit,
  createRateLimitResponse,
  RATE_LIMIT_POLICIES,
} from "@/lib/rate-limiter";
import { logRouteError } from "@/lib/logging/safe-error";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: Promise<{ id: string }>;
}

/**
 * PATCH /api/flashcards/cards/[id]
 * Updates front (question) and/or back (answer) of an owned flashcard.
 * Preserves review metadata (reviewStage, lastReviewedAt, nextReviewAt).
 */
export async function PATCH(request: Request, context: RouteParams) {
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

    const rawParams = await context.params;
    const cardId = rawParams?.id?.trim();

    if (!cardId) {
      return NextResponse.json(
        { error: "Card ID is required." },
        { status: 400 }
      );
    }

    const parsedBody = await parseJsonObject(request);
    if (!parsedBody.ok) {
      return parsedBody.response;
    }

    const { front, back, topicId } = parsedBody.data;

    if (front !== undefined && (typeof front !== "string" || !front.trim())) {
      return NextResponse.json(
        { error: "Card front cannot be empty." },
        { status: 400 }
      );
    }

    if (back !== undefined && (typeof back !== "string" || !back.trim())) {
      return NextResponse.json(
        { error: "Card back cannot be empty." },
        { status: 400 }
      );
    }

    if (front === undefined && back === undefined && topicId === undefined) {
      return NextResponse.json(
        { error: "At least one of front, back, or topicId must be provided." },
        { status: 400 }
      );
    }

    const trimmedFront = front !== undefined ? front.trim() : undefined;
    const trimmedBack = back !== undefined ? back.trim() : undefined;

    if (trimmedFront && trimmedFront.length > 2000) {
      return NextResponse.json(
        { error: "Card front exceeds maximum length of 2000 characters." },
        { status: 400 }
      );
    }

    if (trimmedBack && trimmedBack.length > 5000) {
      return NextResponse.json(
        { error: "Card back exceeds maximum length of 5000 characters." },
        { status: 400 }
      );
    }

    let verifiedTopicIdUpdate: string | null | undefined = undefined;
    if (topicId !== undefined) {
      const topicParsed = parseOptionalId(topicId);
      if (!topicParsed.ok) {
        return NextResponse.json(
          { error: "Invalid topicId parameter." },
          { status: 400 }
        );
      }
      verifiedTopicIdUpdate = topicParsed.id;
    }

    // PostgreSQL / Prisma
    const existing = await prisma.flashcard.findFirst({
      where: {
        id: cardId,
        deck: {
          userId: user.id,
        },
      },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Flashcard not found or access denied." },
        { status: 404 }
      );
    }

    if (typeof verifiedTopicIdUpdate === "string") {
      const ownedTopic = await prisma.topic.findFirst({
        where: {
          id: verifiedTopicIdUpdate,
          subject: { userId: user.id },
        },
        select: { id: true },
      });
      if (!ownedTopic) {
        return NextResponse.json(
          { error: "Topic not found or access denied." },
          { status: 404 }
        );
      }
    }

    const updated = await prisma.flashcard.update({
      where: { id: cardId },
      data: {
        ...(trimmedFront !== undefined ? { front: trimmedFront } : {}),
        ...(trimmedBack !== undefined ? { back: trimmedBack } : {}),
        ...(verifiedTopicIdUpdate !== undefined ? { topicId: verifiedTopicIdUpdate } : {}),
      },
    });

    return NextResponse.json({ success: true, card: updated });
  } catch (error) {
    logRouteError("PATCH /api/flashcards/cards/[id]", error);
    return NextResponse.json(
      { error: "Failed to update flashcard." },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/flashcards/cards/[id]
 * Deletes a single flashcard verified by user ownership of the parent deck.
 */
export async function DELETE(request: Request, context: RouteParams) {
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

    const rawParams = await context.params;
    const cardId = rawParams?.id?.trim();

    if (!cardId) {
      return NextResponse.json(
        { error: "Card ID is required." },
        { status: 400 }
      );
    }

    // PostgreSQL / Prisma
    const deleted = await deleteUserFlashcardCard(prisma, cardId, user.id);
    if (!deleted) {
      return NextResponse.json(
        { error: "Flashcard not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    logRouteError("DELETE /api/flashcards/cards/[id]", error);
    return NextResponse.json(
      { error: "Unable to delete flashcard right now. Please try again." },
      { status: 500 }
    );
  }
}

