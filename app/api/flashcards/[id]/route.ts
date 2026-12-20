import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import { deleteUserFlashcardDeck } from "@/lib/study/content-deletion";
import { prisma } from "@/lib/prisma";
import {
  checkRateLimit,
  createRateLimitResponse,
  RATE_LIMIT_POLICIES,
} from "@/lib/rate-limiter";

export const dynamic = "force-dynamic";

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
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

    const { id } = await params;
    const deckId = id?.trim();
    if (!deckId) {
      return NextResponse.json({ error: "Deck ID is required." }, { status: 400 });
    }

    const deleted = await deleteUserFlashcardDeck(prisma, deckId, user.id);
    if (!deleted) {
      return NextResponse.json(
        { error: "Flashcard deck not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting flashcard deck:", error);
    return NextResponse.json(
      { error: "Unable to delete flashcard deck right now. Please try again." },
      { status: 500 }
    );
  }
}
