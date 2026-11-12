import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import {
  deleteFirebaseFlashcardForApi,
  findFirebaseFlashcardForApi,
  isFirebaseSqlConnectFlashcardsEnabled,
  updateFirebaseFlashcardForApi,
} from "@/lib/firebase/flashcard-data";
import { getFirebaseDataConnectContext } from "@/lib/firebase/data-connect";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: Promise<{ id: string }> | { id: string };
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

    const rawParams = await context.params;
    const cardId = rawParams?.id?.trim();

    if (!cardId) {
      return NextResponse.json(
        { error: "Card ID is required." },
        { status: 400 }
      );
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 }
      );
    }

    const { front, back, topicId } = body;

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

    // Path A: Firebase Data Connect
    if (isFirebaseSqlConnectFlashcardsEnabled()) {
      const fbContext = await getFirebaseDataConnectContext(request);
      if (!fbContext) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }

      const existingRecord = await findFirebaseFlashcardForApi(fbContext, cardId);
      if (!existingRecord) {
        return NextResponse.json(
          { error: "Flashcard not found or access denied." },
          { status: 404 }
        );
      }

      const updated = await updateFirebaseFlashcardForApi(fbContext, cardId, {
        front: trimmedFront ?? existingRecord.card.front,
        back: trimmedBack ?? existingRecord.card.back,
        reviewStage: existingRecord.card.reviewStage,
        topicId: topicId !== undefined ? (topicId ? String(topicId).trim() : null) : existingRecord.card.topicId,
        lastReviewedAt: existingRecord.card.lastReviewedAt,
        nextReviewAt: existingRecord.card.nextReviewAt,
      });

      if (!updated) {
        return NextResponse.json(
          { error: "Failed to update flashcard." },
          { status: 400 }
        );
      }

      return NextResponse.json({ success: true, card: updated });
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

    const updated = await prisma.flashcard.update({
      where: { id: cardId },
      data: {
        ...(trimmedFront !== undefined ? { front: trimmedFront } : {}),
        ...(trimmedBack !== undefined ? { back: trimmedBack } : {}),
        ...(topicId !== undefined ? { topicId: topicId ? String(topicId).trim() : null } : {}),
      },
    });

    return NextResponse.json({ success: true, card: updated });
  } catch (error) {
    console.error("Error updating flashcard:", error);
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

    const rawParams = await context.params;
    const cardId = rawParams?.id?.trim();

    if (!cardId) {
      return NextResponse.json(
        { error: "Card ID is required." },
        { status: 400 }
      );
    }

    // Path A: Firebase Data Connect
    if (isFirebaseSqlConnectFlashcardsEnabled()) {
      const fbContext = await getFirebaseDataConnectContext(request);
      if (!fbContext) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }

      const deleted = await deleteFirebaseFlashcardForApi(fbContext, cardId);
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

