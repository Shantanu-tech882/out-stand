import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import { prisma } from "@/lib/prisma";
import { getAIProvider } from "@/lib/ai/providers/factory";
import { AIProviderError } from "@/lib/ai/providers/types";
import {
  validateAndReserveCredit,
  settleCreditReservation,
  releaseCreditReservation,
} from "@/lib/ai/credit-engine";
import {
  isKnownOrLegacyModelId,
  resolveCanonicalModelId,
} from "@/lib/ai/model-registry";
import { SubscriptionDatabaseError } from "@/lib/ai/subscription-engine";
import {
  checkRateLimit,
  createRateLimitResponse,
  RATE_LIMIT_POLICIES,
} from "@/lib/rate-limiter";
import {
  parseGenerationCount,
  parseJsonObject,
  verifyOwnedStudyRefs,
} from "@/lib/validations/api-requests";

export async function POST(request: Request) {
  let userId = "";
  let modelId = "fast";
  let reservationId = "";

  try {
    const { user } = await getAuthenticatedUser(request);

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rateLimit = await checkRateLimit(
      `user:${user.id}:ai_generation`,
      RATE_LIMIT_POLICIES.AI_GENERATION
    );
    if (!rateLimit.allowed) {
      return createRateLimitResponse(rateLimit);
    }

    userId = user.id;
    const parsedBody = await parseJsonObject(request);
    if (!parsedBody.ok) {
      return parsedBody.response;
    }

    const {
      title,
      subjectId,
      topicId,
      noteId,
      count: rawCount,
      modelId: requestedModelId,
      deckId,
    } = parsedBody.data;

    if (title !== undefined && title !== null && typeof title !== "string") {
      return NextResponse.json({ error: "Invalid deck title." }, { status: 400 });
    }
    const cleanTitle = typeof title === "string" ? title.trim().slice(0, 200) : "";

    const countResult = parseGenerationCount(rawCount, 5);
    if (!countResult.ok) {
      return NextResponse.json({ error: countResult.error }, { status: 400 });
    }
    const count = countResult.count;

    if (requestedModelId !== undefined && requestedModelId !== null && requestedModelId !== "") {
      if (typeof requestedModelId !== "string" || !isKnownOrLegacyModelId(requestedModelId)) {
        return NextResponse.json(
          { error: "Invalid AI model selected.", code: "INVALID_MODEL" },
          { status: 400 }
        );
      }
      modelId = resolveCanonicalModelId(requestedModelId);
    }

    if (deckId !== undefined && deckId !== null && deckId !== "" && typeof deckId !== "string") {
      return NextResponse.json({ error: "Invalid deckId." }, { status: 400 });
    }

    let targetDeck: { id: string; title: string; subjectId: string | null; topicId: string | null } | null = null;
    if (typeof deckId === "string" && deckId.trim()) {
      targetDeck = await prisma.flashcardDeck.findFirst({
        where: { id: deckId.trim(), userId: user.id },
      });
      if (!targetDeck) {
        return NextResponse.json(
          { error: "Flashcard deck not found or access denied." },
          { status: 404 }
        );
      }
    }

    const requestedRefs = await verifyOwnedStudyRefs(prisma, user.id, {
      subjectId: subjectId !== undefined && subjectId !== null && subjectId !== "" ? subjectId : undefined,
      topicId: topicId !== undefined && topicId !== null && topicId !== "" ? topicId : undefined,
      noteId,
    });
    if (!requestedRefs.ok) {
      return NextResponse.json({ error: requestedRefs.error }, { status: requestedRefs.status });
    }

    // Fallback to owned parent deck links only when caller omitted subjectId/topicId
    const effectiveSubjectId = requestedRefs.subjectId ?? targetDeck?.subjectId ?? null;
    const effectiveTopicId = requestedRefs.topicId ?? targetDeck?.topicId ?? null;

    let subjectName = requestedRefs.subjectName;
    let topicName = requestedRefs.topicName;
    const noteContent = requestedRefs.noteContent;

    if (!subjectName && effectiveSubjectId) {
      const s = await prisma.subject.findFirst({
        where: { id: effectiveSubjectId, userId: user.id },
        select: { name: true },
      });
      if (s) subjectName = s.name;
    }

    if (!topicName && effectiveTopicId) {
      const t = await prisma.topic.findFirst({
        where: { id: effectiveTopicId, subject: { userId: user.id } },
        select: { name: true },
      });
      if (t) topicName = t.name;
    }

    const deckTitle =
      targetDeck?.title ||
      cleanTitle ||
      (topicName ? `${topicName} Deck` : subjectName ? `${subjectName} Deck` : "Revision Deck");

    const creditCheck = await validateAndReserveCredit(userId, modelId, user.email, "FLASHCARDS", {
      isEmailVerified: user.emailVerified,
    });
    if (!creditCheck.allowed) {
      // Insufficient credits: return 403 immediately (no settlement/release needed)
      return NextResponse.json(
        { error: creditCheck.errorMessage, code: creditCheck.errorCode },
        { status: 403 }
      );
    }

    reservationId = creditCheck.reservationId!;
    const provider = getAIProvider(creditCheck.modelDef.id);
    const cardsData = await provider.generateFlashcards({
      subjectName,
      topicName,
      noteContent: noteContent ? noteContent.slice(0, 30_000) : noteContent,
      count,
    });

    let deck;
    if (targetDeck) {
      // Add cards to existing deck without overwriting previous cards
      await prisma.flashcard.createMany({
        data: cardsData.map((c) => ({
          deckId: targetDeck!.id,
          topicId: effectiveTopicId,
          front: c.front,
          back: c.back,
          reviewStage: 0,
        })),
      });

      deck = await prisma.flashcardDeck.findUnique({
        where: { id: targetDeck.id },
        include: {
          cards: { orderBy: { createdAt: "asc" } },
        },
      });
    } else {
      deck = await prisma.flashcardDeck.create({
        data: {
          userId: user.id,
          subjectId: effectiveSubjectId,
          topicId: effectiveTopicId,
          title: deckTitle,
          cards: {
            create: cardsData.map((c) => ({
              topicId: effectiveTopicId,
              front: c.front,
              back: c.back,
              reviewStage: 0,
            })),
          },
        },
        include: {
          cards: true,
        },
      });
    }

    const actualCredits = creditCheck.userSub.isAdmin ? 0 : creditCheck.creditsRequired;

    // Settle reservation (PENDING -> SETTLED, upsert aggregated AIUsageSummary)
    await settleCreditReservation({
      reservationId,
      creditsUsed: actualCredits,
      modelId: creditCheck.modelDef.id,
    });

    return NextResponse.json(deck);
  } catch (error) {
    // Phase 2 (error path): Release reservation if one was created
    if (reservationId) {
      if (error instanceof AIProviderError || error instanceof SubscriptionDatabaseError) {
        await releaseCreditReservation({
          reservationId,
          failureReason: error instanceof Error ? error.message : "Provider error",
        }).catch((releaseErr) => {
          console.error("Failed to release credit reservation:", releaseErr);
        });

        const isMissingKey =
          error instanceof AIProviderError &&
          (error.code === "ANTHROPIC_API_KEY_MISSING" ||
            error.code === "NVIDIA_API_KEY_MISSING" ||
            error.code === "GEMINI_API_KEY_MISSING");
        const status = isMissingKey ? 503 : 500;

        console.error("Error generating flashcard deck:", error);
        return NextResponse.json(
          {
            error:
              "Something went wrong while processing your request. Please try again.",
            code: isMissingKey ? "SERVICE_UNAVAILABLE" : "INTERNAL_ERROR",
          },
          { status }
        );
      }

      // Unexpected error: attempt release, then 500
      await releaseCreditReservation({
        reservationId,
        failureReason: "Unexpected error",
      }).catch((releaseErr) => {
        console.error("Failed to release credit reservation:", releaseErr);
      });

      console.error("Error generating flashcard deck:", error);
      return NextResponse.json(
        {
          error:
            "Something went wrong while processing your request. Please try again.",
          code: "INTERNAL_ERROR",
        },
        { status: 500 }
      );
    }

    // No reservation was made (error before creditCheck)
    if (error instanceof AIProviderError) {
      const isMissingKey =
        error.code === "ANTHROPIC_API_KEY_MISSING" ||
        error.code === "NVIDIA_API_KEY_MISSING" ||
        error.code === "GEMINI_API_KEY_MISSING";
      const status = isMissingKey ? 503 : 500;
      console.error("Error generating flashcard deck:", error);
      return NextResponse.json(
        {
          error:
            "Something went wrong while processing your request. Please try again.",
          code: isMissingKey ? "SERVICE_UNAVAILABLE" : "INTERNAL_ERROR",
        },
        { status }
      );
    }

    console.error("Error generating flashcard deck:", error);
    return NextResponse.json(
      {
        error:
          "Something went wrong while processing your request. Please try again.",
        code: "INTERNAL_ERROR",
      },
      { status: 500 }
    );
  }
}
