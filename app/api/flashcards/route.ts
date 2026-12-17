import { NextResponse } from "next/server";
import {
  createFirebaseFlashcardDeckForApi,
  deleteFirebaseFlashcardDeckForApi,
  getFirebaseFlashcardDecksForApi,
  resolveFlashcardApiBackend,
} from "@/lib/firebase/flashcard-data";
import { getFirebaseSubjectsForApi } from "@/lib/firebase/subject-data";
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
    const backend = await resolveFlashcardApiBackend(request);
    if (backend.kind === "unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (backend.kind === "firebase") {
      const decks = await getFirebaseFlashcardDecksForApi(backend.context);
      return NextResponse.json(decks);
    }

    const decks = await prisma.flashcardDeck.findMany({
      where: { userId: backend.userId },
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
    const backend = await resolveFlashcardApiBackend(request);
    if (backend.kind === "unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // 2. Enforce per-user write rate limit
    const rateLimit = await checkRateLimit(
      `user:${backend.userId}:study_write`,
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

    if (backend.kind === "firebase") {
      if (cleanSubjectId || cleanTopicId) {
        const subjects = await getFirebaseSubjectsForApi(backend.context);
        if (cleanSubjectId) {
          const subject = subjects.find((s) => s.id === cleanSubjectId);
          if (!subject) {
            return NextResponse.json(
              { error: "Subject not found or access denied." },
              { status: 404 }
            );
          }
          if (cleanTopicId && !subject.topics.some((t) => t.id === cleanTopicId)) {
            return NextResponse.json(
              { error: "Topic does not belong to the specified subject." },
              { status: 400 }
            );
          }
        } else if (cleanTopicId) {
          const hasTopic = subjects.some((s) =>
            s.topics.some((t) => t.id === cleanTopicId)
          );
          if (!hasTopic) {
            return NextResponse.json(
              { error: "Topic not found or access denied." },
              { status: 404 }
            );
          }
        }
      }

      const deck = await createFirebaseFlashcardDeckForApi(backend.context, {
        title: cleanTitle,
        subjectId: cleanSubjectId,
        topicId: cleanTopicId,
      });

      if (!deck) {
        return NextResponse.json(
          { error: "Failed to create flashcard deck" },
          { status: 400 }
        );
      }

      return NextResponse.json(deck);
    }

    // 4. Verify ownership of optional subjectId / topicId before creating deck
    const refs = await verifyOwnedStudyRefs(prisma, backend.userId, {
      subjectId: cleanSubjectId,
      topicId: cleanTopicId,
    });
    if (!refs.ok) {
      return NextResponse.json({ error: refs.error }, { status: refs.status });
    }

    const deck = await prisma.flashcardDeck.create({
      data: {
        userId: backend.userId,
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
    const backend = await resolveFlashcardApiBackend(request);
    if (backend.kind === "unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rateLimit = await checkRateLimit(
      `user:${backend.userId}:study_write`,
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

    if (backend.kind === "firebase") {
      const deleted = await deleteFirebaseFlashcardDeckForApi(backend.context, id);
      if (!deleted) {
        return NextResponse.json(
          { error: "Flashcard deck not found or access denied" },
          { status: 404 }
        );
      }

      return NextResponse.json({ success: true });
    }

    const deleted = await deleteUserFlashcardDeck(prisma, id, backend.userId);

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
