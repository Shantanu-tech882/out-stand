import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import {
  createFirebaseFlashcardDeckForApi,
  deleteFirebaseFlashcardDeckForApi,
  getFirebaseFlashcardDecksForApi,
  isFirebaseSqlConnectFlashcardsEnabled,
} from "@/lib/firebase/flashcard-data";
import { getFirebaseDataConnectContext } from "@/lib/firebase/data-connect";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    if (isFirebaseSqlConnectFlashcardsEnabled()) {
      const context = await getFirebaseDataConnectContext(request);
      if (!context) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }

      const decks = await getFirebaseFlashcardDecksForApi(context);
      return NextResponse.json(decks);
    }

    const { user } = await getAuthenticatedUser(request);

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const decks = await prisma.flashcardDeck.findMany({
      where: { userId: user.id },
      include: {
        cards: {
          orderBy: { createdAt: "asc" },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(decks);
  } catch (error) {
    console.error("Error fetching flashcard decks:", error);
    return NextResponse.json(
      { error: "Failed to fetch flashcard decks" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const { title, subjectId, topicId } = await request.json();

    if (!title || typeof title !== "string" || !title.trim()) {
      return NextResponse.json(
        { error: "Deck title is required" },
        { status: 400 }
      );
    }

    if (isFirebaseSqlConnectFlashcardsEnabled()) {
      const context = await getFirebaseDataConnectContext(request);
      if (!context) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }

      const deck = await createFirebaseFlashcardDeckForApi(context, {
        title: title.trim(),
        subjectId: subjectId || null,
        topicId: topicId || null,
      });

      if (!deck) {
        return NextResponse.json(
          { error: "Failed to create flashcard deck" },
          { status: 400 }
        );
      }

      return NextResponse.json(deck);
    }

    const { user } = await getAuthenticatedUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const deck = await prisma.flashcardDeck.create({
      data: {
        userId: user.id,
        title: title.trim(),
        subjectId: subjectId || null,
        topicId: topicId || null,
      },
      include: {
        cards: true,
      },
    });

    return NextResponse.json(deck);
  } catch (error) {
    console.error("Error creating flashcard deck:", error);
    return NextResponse.json(
      { error: "Failed to create flashcard deck" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        { error: "Deck ID is required" },
        { status: 400 }
      );
    }

    if (isFirebaseSqlConnectFlashcardsEnabled()) {
      const context = await getFirebaseDataConnectContext(request);
      if (!context) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }

      const deleted = await deleteFirebaseFlashcardDeckForApi(context, id);
      if (!deleted) {
        return NextResponse.json(
          { error: "Flashcard deck not found or access denied" },
          { status: 404 }
        );
      }

      return NextResponse.json({ success: true });
    }

    const { user } = await getAuthenticatedUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const existing = await prisma.flashcardDeck.findFirst({
      where: { id, userId: user.id },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Flashcard deck not found" },
        { status: 404 }
      );
    }

    await prisma.flashcardDeck.delete({
      where: { id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting flashcard deck:", error);
    return NextResponse.json(
      { error: "Failed to delete flashcard deck" },
      { status: 500 }
    );
  }
}

