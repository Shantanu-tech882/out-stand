import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import {
  createFirebaseFlashcardForApi,
  deleteFirebaseFlashcardForApi,
  isFirebaseSqlConnectFlashcardsEnabled,
} from "@/lib/firebase/flashcard-data";
import { getFirebaseDataConnectContext } from "@/lib/firebase/data-connect";
import { deleteUserFlashcardCard } from "@/lib/study/content-deletion";
import { prisma } from "@/lib/prisma";
import { parseOptionalId } from "@/lib/validations/api-requests";
import {
  checkRateLimit,
  createRateLimitResponse,
  RATE_LIMIT_POLICIES,
} from "@/lib/rate-limiter";

export const dynamic = "force-dynamic";

/**
 * POST /api/flashcards/cards
 * Creates a single flashcard belonging to an owned deck.
 *
 * Body:
 * {
 *   deckId: string;
 *   front: string;
 *   back: string;
 *   topicId?: string | null;
 * }
 */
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

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 }
      );
    }

    const { deckId, front, back, topicId } = body;

    if (!deckId || typeof deckId !== "string" || !deckId.trim()) {
      return NextResponse.json(
        { error: "deckId is required." },
        { status: 400 }
      );
    }

    if (!front || typeof front !== "string" || !front.trim()) {
      return NextResponse.json(
        { error: "Card front (question/prompt) is required." },
        { status: 400 }
      );
    }

    if (!back || typeof back !== "string" || !back.trim()) {
      return NextResponse.json(
        { error: "Card back (answer/explanation) is required." },
        { status: 400 }
      );
    }

    const trimmedFront = front.trim();
    const trimmedBack = back.trim();

    if (trimmedFront.length > 2000) {
      return NextResponse.json(
        { error: "Card front exceeds maximum length of 2000 characters." },
        { status: 400 }
      );
    }

    if (trimmedBack.length > 5000) {
      return NextResponse.json(
        { error: "Card back exceeds maximum length of 5000 characters." },
        { status: 400 }
      );
    }

    const topicIdParsed = parseOptionalId(topicId);
    if (!topicIdParsed.ok) {
      return NextResponse.json(
        { error: "Invalid topicId parameter." },
        { status: 400 }
      );
    }
    const cleanTopicId = topicIdParsed.id;

    // Path A: Firebase Data Connect
    if (isFirebaseSqlConnectFlashcardsEnabled()) {
      const context = await getFirebaseDataConnectContext(request);
      if (!context) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }

      const card = await createFirebaseFlashcardForApi(context, {
        deckId: deckId.trim(),
        front: trimmedFront,
        back: trimmedBack,
        topicId: cleanTopicId,
      });

      if (!card) {
        return NextResponse.json(
          { error: "Flashcard deck not found or access denied." },
          { status: 404 }
        );
      }

      return NextResponse.json({ success: true, card }, { status: 201 });
    }

    // Path B: PostgreSQL / Prisma
    const deck = await prisma.flashcardDeck.findFirst({
      where: {
        id: deckId.trim(),
        userId: user.id,
      },
    });

    if (!deck) {
      return NextResponse.json(
        { error: "Flashcard deck not found or access denied." },
        { status: 404 }
      );
    }

    let verifiedTopicId: string | null = deck.topicId || null;
    if (cleanTopicId) {
      const ownedTopic = await prisma.topic.findFirst({
        where: {
          id: cleanTopicId,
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
      verifiedTopicId = ownedTopic.id;
    }

    const card = await prisma.flashcard.create({
      data: {
        deckId: deck.id,
        front: trimmedFront,
        back: trimmedBack,
        topicId: verifiedTopicId,
        reviewStage: 0,
      },
    });

    return NextResponse.json({ success: true, card }, { status: 201 });
  } catch (error) {
    console.error("Error creating flashcard:", error);
    return NextResponse.json(
      { error: "Failed to create flashcard." },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/flashcards/cards?id=:cardId
 * Query-param convenience route for card deletion.
 */
export async function DELETE(request: Request) {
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

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id || !id.trim()) {
      return NextResponse.json(
        { error: "Card ID is required." },
        { status: 400 }
      );
    }

    const cardId = id.trim();

    // Path A: Firebase Data Connect
    if (isFirebaseSqlConnectFlashcardsEnabled()) {
      const context = await getFirebaseDataConnectContext(request);
      if (!context) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }

      const deleted = await deleteFirebaseFlashcardForApi(context, cardId);
      if (!deleted) {
        return NextResponse.json(
          { error: "Flashcard not found or access denied." },
          { status: 404 }
        );
      }

      return NextResponse.json({ success: true });
    }

    // Path B: PostgreSQL / Prisma
    const deleted = await deleteUserFlashcardCard(prisma, cardId, user.id);
    if (!deleted) {
      return NextResponse.json(
        { error: "Flashcard not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting flashcard:", error);
    return NextResponse.json(
      { error: "Unable to delete flashcard right now. Please try again." },
      { status: 500 }
    );
  }
}

