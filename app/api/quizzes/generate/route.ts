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
      `user:${user.id}`,
      RATE_LIMIT_POLICIES.AI_GENERATION
    );
    if (!rateLimit.allowed) {
      return createRateLimitResponse(rateLimit);
    }

    userId = user.id;
    const body = await request.json();
    const {
      title,
      subjectId,
      topicId,
      noteId,
      count = 5,
      difficulty = "MEDIUM",
      modelId: requestedModelId,
    } = body;

    if (requestedModelId !== undefined && requestedModelId !== null && requestedModelId !== "") {
      if (typeof requestedModelId !== "string" || !isKnownOrLegacyModelId(requestedModelId)) {
        return NextResponse.json(
          { error: "Invalid AI model selected.", code: "INVALID_MODEL" },
          { status: 400 }
        );
      }
      modelId = resolveCanonicalModelId(requestedModelId);
    }

    let subjectName = "";
    let topicName = "";
    let noteContent = "";

    if (subjectId) {
      const s = await prisma.subject.findFirst({
        where: { id: subjectId, userId: user.id },
      });
      if (s) subjectName = s.name;
    }

    if (topicId) {
      const t = await prisma.topic.findFirst({
        where: { id: topicId, subject: { userId: user.id } },
      });
      if (t) topicName = t.name;
    }

    if (noteId) {
      const n = await prisma.note.findFirst({
        where: { id: noteId, userId: user.id },
      });
      if (n) noteContent = n.content;
    }

    const quizTitle =
      title ||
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
      noteContent,
      count,
      difficulty,
    });

    const createdQuiz = await prisma.quiz.create({
      data: {
        userId: user.id,
        subjectId: subjectId || null,
        topicId: topicId || null,
        noteId: noteId || null,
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

    // Phase 2: Settle reservation (PENDING → SETTLED, create linked AIUsageLog)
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
