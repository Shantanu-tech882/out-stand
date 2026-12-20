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
  parseQuizDifficulty,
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
      difficulty: rawDifficulty,
      modelId: requestedModelId,
    } = parsedBody.data;

    if (title !== undefined && title !== null && typeof title !== "string") {
      return NextResponse.json({ error: "Invalid quiz title." }, { status: 400 });
    }
    const cleanTitle = typeof title === "string" ? title.trim().slice(0, 200) : "";

    const countResult = parseGenerationCount(rawCount, 5);
    if (!countResult.ok) {
      return NextResponse.json({ error: countResult.error }, { status: 400 });
    }
    const count = countResult.count;

    const difficultyResult = parseQuizDifficulty(rawDifficulty, "MEDIUM");
    if (!difficultyResult.ok) {
      return NextResponse.json({ error: difficultyResult.error }, { status: 400 });
    }
    const difficulty = difficultyResult.difficulty;

    if (requestedModelId !== undefined && requestedModelId !== null && requestedModelId !== "") {
      if (typeof requestedModelId !== "string" || !isKnownOrLegacyModelId(requestedModelId)) {
        return NextResponse.json(
          { error: "Invalid AI model selected.", code: "INVALID_MODEL" },
          { status: 400 }
        );
      }
      modelId = resolveCanonicalModelId(requestedModelId);
    }

    const refs = await verifyOwnedStudyRefs(prisma, user.id, {
      subjectId,
      topicId,
      noteId,
    });
    if (!refs.ok) {
      return NextResponse.json({ error: refs.error }, { status: refs.status });
    }

    const {
      subjectId: verifiedSubjectId,
      subjectName,
      topicId: verifiedTopicId,
      topicName,
      noteId: verifiedNoteId,
      noteContent,
    } = refs;

    const quizTitle =
      cleanTitle ||
      (topicName ? `${topicName} Quiz` : subjectName ? `${subjectName} Quiz` : "Practice Quiz");

    const creditCheck = await validateAndReserveCredit(userId, modelId, user.email, "QUIZ", {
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
    const questionsData = await provider.generateQuiz({
      subjectName,
      topicName,
      noteContent: noteContent ? noteContent.slice(0, 30_000) : noteContent,
      count,
      difficulty,
    });

    const createdQuiz = await prisma.quiz.create({
      data: {
        userId: user.id,
        subjectId: verifiedSubjectId,
        topicId: verifiedTopicId,
        noteId: verifiedNoteId,
        title: quizTitle,
        difficulty,
        questions: {
          create: questionsData.map((q) => ({
            question: q.question,
            type: q.type || "MCQ",
            options: JSON.stringify(q.options),
            answer: q.answer,
            explanation: q.explanation,
          })),
        },
      },
      include: {
        questions: true,
        attempts: true,
      },
    });

    const actualCredits = creditCheck.userSub.isAdmin ? 0 : creditCheck.creditsRequired;

    // Settle reservation (PENDING -> SETTLED, upsert aggregated AIUsageSummary)
    await settleCreditReservation({
      reservationId,
      creditsUsed: actualCredits,
      modelId: creditCheck.modelDef.id,
    });

    return NextResponse.json(createdQuiz);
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

        console.error("Error generating quiz:", error);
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

      console.error("Error generating quiz:", error);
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
      console.error("Error generating quiz:", error);
      return NextResponse.json(
        {
          error:
            "Something went wrong while processing your request. Please try again.",
          code: isMissingKey ? "SERVICE_UNAVAILABLE" : "INTERNAL_ERROR",
        },
        { status }
      );
    }

    console.error("Error generating quiz:", error);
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
