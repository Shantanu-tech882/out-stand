import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import { getAIProvider } from "@/lib/ai/providers/factory";
import { AIProviderError } from "@/lib/ai/providers/types";
import {
  validateAndReserveCredit,
  settleCreditReservation,
  releaseCreditReservation,
  computeTutorContextLength,
  normalizeExplanationDepth,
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
    const { messages, subjectName, topicName, mode, modelId: requestedModelId } = body;

    if (requestedModelId !== undefined && requestedModelId !== null && requestedModelId !== "") {
      if (typeof requestedModelId !== "string" || !isKnownOrLegacyModelId(requestedModelId)) {
        return NextResponse.json(
          { error: "Invalid AI model selected.", code: "INVALID_MODEL" },
          { status: 400 }
        );
      }
      modelId = resolveCanonicalModelId(requestedModelId);
    }

    if (!Array.isArray(messages) || messages.length === 0) {
      return NextResponse.json(
        { error: "Messages array is required." },
        { status: 400 }
      );
    }

    const explanationDepth = normalizeExplanationDepth(mode);
    const contextLength = computeTutorContextLength({
      messages,
      subjectName,
      topicName,
    });

    const creditCheck = await validateAndReserveCredit(userId, modelId, user.email, "TUTOR", {
      isEmailVerified: user.emailVerified,
      explanationDepth,
      contextLength,
    });
    if (!creditCheck.allowed) {
      // Insufficient credits or unauthorized tier: return 403 immediately
      return NextResponse.json(
        { error: creditCheck.errorMessage, code: creditCheck.errorCode },
        { status: 403 }
      );
    }

    reservationId = creditCheck.reservationId!;
    const provider = getAIProvider(creditCheck.modelDef.id);
    const reply = await provider.generateTutorResponse({
      messages,
      subjectName,
      topicName,
      mode: explanationDepth,
    });

    // Deterministic settlement using exact reserved credit cost
    const actualCredits = creditCheck.userSub.isAdmin ? 0 : creditCheck.creditsRequired;

    // Phase 2: Settle reservation (PENDING → SETTLED, create linked AIUsageLog)
    await settleCreditReservation({
      reservationId,
      creditsUsed: actualCredits,
      modelId: creditCheck.modelDef.id,
    });

    return NextResponse.json({ reply });
  } catch (error) {
    console.error("Error in AI Tutor route:", error);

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

        return NextResponse.json(
          {
            error: "We are under heavy usage. Please try again shortly or upgrade for priority access.",
            code: error instanceof AIProviderError ? error.code : "PROVIDER_ERROR",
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

      return NextResponse.json(
        {
          error: "We are under heavy usage. Please try again shortly or upgrade for priority access.",
          code: "INTERNAL_ERROR",
        },
        { status: 500 }
      );
    }

    // No reservation was made (error before creditCheck), treat as generic error
    if (error instanceof AIProviderError) {
      const isMissingKey =
        error.code === "ANTHROPIC_API_KEY_MISSING" ||
        error.code === "NVIDIA_API_KEY_MISSING" ||
        error.code === "GEMINI_API_KEY_MISSING";
      const status = isMissingKey ? 503 : 500;
      return NextResponse.json(
        {
          error: "We are under heavy usage. Please try again shortly or upgrade for priority access.",
          code: error.code,
        },
        { status }
      );
    }

    return NextResponse.json(
      {
        error: "We are under heavy usage. Please try again shortly or upgrade for priority access.",
        code: "INTERNAL_ERROR",
      },
      { status: 500 }
    );
  }
}
