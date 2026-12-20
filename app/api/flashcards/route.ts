import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import { deleteUserFlashcardDeck } from "@/lib/study/content-deletion";
import { prisma } from "@/lib/prisma";
import {
  checkRateLimit,
  createRateLimitResponse,
  RATE_LIMIT_POLICIES,
} from "@/lib/rate-limiter";
import {
  parseJsonObject,
  parseOptionalId,
  verifyOwnedStudyRefs,
} from "@/lib/validations/api-requests";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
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
    // 1. Authenticate BEFORE reading request payload
    const { user } = await getAuthenticatedUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // 2. Enforce per-user write rate limit
    const rateLimit = await checkRateLimit(
      `user:${user.id}:study_write`,
      RATE_LIMIT_POLICIES.STUDY_WRITE
    );
    if (!rateLimit.allowed) {
      return createRateLimitResponse(rateLimit);
    }

    // 3. Parse JSON safely (400 on malformed JSON)
    const parsedBody = await parseJsonObject(request);
    if (!parsedBody.ok) {
      return parsedBody.response;
    }

    const { title, subjectId, topicId } = parsedBody.data;

    if (!title || typeof title !== "string" || !title.trim()) {
      return NextResponse.json(
        { error: "Deck title is required" },
        { status: 400 }
      );
    }

    const cleanTitle = title.trim().slice(0, 200);

    const subjParsed = parseOptionalId(subjectId);
    if (!subjParsed.ok) {
      return NextResponse.json({ error: "Invalid subjectId." }, { status: 400 });
    }
    const topicParsed = parseOptionalId(topicId);
    if (!topicParsed.ok) {
      return NextResponse.json({ error: "Invalid topicId." }, { status: 400 });
    }

    const cleanSubjectId = subjParsed.id;
    const cleanTopicId = topicParsed.id;

    // 4. Verify ownership of optional subjectId / topicId before creating deck
    const refs = await verifyOwnedStudyRefs(prisma, user.id, {
      subjectId: cleanSubjectId,
      topicId: cleanTopicId,
    });
    if (!refs.ok) {
      return NextResponse.json({ error: refs.error }, { status: refs.status });
    }

    const deck = await prisma.flashcardDeck.create({
      data: {
        userId: user.id,
        title: cleanTitle,
        subjectId: refs.subjectId,
        topicId: refs.topicId,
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
    const id = searchParams.get("id")?.trim();

    if (!id) {
      return NextResponse.json(
        { error: "Deck ID is required" },
        { status: 400 }
      );
    }

    const deleted = await deleteUserFlashcardDeck(prisma, id, user.id);

    if (!deleted) {
      return NextResponse.json(
        { error: "Flashcard deck not found" },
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
