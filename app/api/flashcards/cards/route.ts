import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import {
  createFirebaseFlashcardForApi,
  deleteFirebaseFlashcardForApi,
  isFirebaseSqlConnectFlashcardsEnabled,
} from "@/lib/firebase/flashcard-data";
import { getFirebaseDataConnectContext } from "@/lib/firebase/data-connect";
import { prisma } from "@/lib/prisma";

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
        topicId: topicId ? String(topicId).trim() : null,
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

    const card = await prisma.flashcard.create({
      data: {
        deckId: deck.id,
        front: trimmedFront,
        back: trimmedBack,
        topicId: topicId ? String(topicId).trim() : deck.topicId || null,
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

    await prisma.flashcard.delete({
      where: { id: cardId },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting flashcard:", error);
    return NextResponse.json(
      { error: "Failed to delete flashcard." },
      { status: 500 }
    );
  }
}

