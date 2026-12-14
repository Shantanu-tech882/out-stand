import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import { prisma } from "@/lib/prisma";
import { getAIProvider } from "@/lib/ai/providers/factory";
import { AIProviderError } from "@/lib/ai/providers/types";
import { persistValidatedStudyPlan } from "@/lib/ai/plan-persistence";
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
import type {
  PlanningContextInput,
  StudentScheduleInput,
  StudentSubjectInput,
  StudentTopicInput,
} from "@/lib/ai/prompts";
import {
  getFirebaseStudyPreferenceForApi,
  isFirebaseSqlConnectScheduleEnabled,
} from "@/lib/firebase/schedule-data";
import { getFirebaseDataConnectContext } from "@/lib/firebase/data-connect";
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
    let body: any = {};
    try {
      body = await request.json();
    } catch {
      // Empty body allowed
    }
    if (body?.modelId !== undefined && body?.modelId !== null && body?.modelId !== "") {
      if (typeof body.modelId !== "string" || !isKnownOrLegacyModelId(body.modelId)) {
        return NextResponse.json(
          { error: "Invalid AI model selected.", code: "INVALID_MODEL" },
          { status: 400 }
        );
      }
      modelId = resolveCanonicalModelId(body.modelId);
    }

    const creditCheck = await validateAndReserveCredit(userId, modelId, user.email, "PLAN", {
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

    // Fetch authenticated student profile
    const profile = await prisma.profile.findUnique({
      where: { userId: user.id },
    });
    const studentName = profile?.name || user.email?.split("@")[0] || "Student";

    // Fetch active subjects
    const dbSubjects = await prisma.subject.findMany({
      where: { userId: user.id },
      include: {
        topics: {
          orderBy: { createdAt: "asc" },
        },
      },
      orderBy: { examDate: "asc" },
    });

    if (dbSubjects.length === 0) {
      // Release reservation before returning error
      await releaseCreditReservation({
        reservationId,
        failureReason: "No active subjects found",
      }).catch((releaseErr) => {
        console.error("Failed to release credit reservation:", releaseErr);
      });

      return NextResponse.json(
        {
          error: "No active subjects found. Please add subjects to generate a study plan.",
          code: "NO_SUBJECTS",
        },
        { status: 400 }
      );
    }

    // Format subjects and topics for context
    const now = new Date();
    const formattedSubjects: StudentSubjectInput[] = dbSubjects.map((s) => {
      const diffTime = new Date(s.examDate).getTime() - now.getTime();
      const daysUntil = Math.max(0, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));
      return {
        id: s.id,
        name: s.name,
        examDate: new Date(s.examDate).toISOString().split("T")[0],
        daysUntilExam: daysUntil,
      };
    });

    const formattedTopics: StudentTopicInput[] = [];
    dbSubjects.forEach((s) => {
      s.topics.forEach((t) => {
        formattedTopics.push({
          id: t.id,
          subjectId: s.id,
          subjectName: s.name,
          name: t.name,
          confidence: t.confidence,
          status: t.status as "PENDING" | "WEAK" | "COMPLETED",
        });
      });
    });

    if (formattedTopics.length === 0) {
      // Release reservation before returning error
      await releaseCreditReservation({
        reservationId,
        failureReason: "No syllabus topics found",
      }).catch((releaseErr) => {
        console.error("Failed to release credit reservation:", releaseErr);
      });

      return NextResponse.json(
        {
          error: "No syllabus topics found. Please add topics to your subjects before generating a plan.",
          code: "NO_TOPICS",
        },
        { status: 400 }
      );
    }

    // Fetch schedule preference aligned with active schedule backend
    let schedule: StudentScheduleInput = {
      weekdayMinutes: 60,
      weekendMinutes: 120,
      preferredPeriod: "FLEXIBLE",
    };

    if (isFirebaseSqlConnectScheduleEnabled()) {
      const scheduleContext = await getFirebaseDataConnectContext(request);
      if (scheduleContext) {
        const fbPref = await getFirebaseStudyPreferenceForApi(scheduleContext);
        if (fbPref) {
          schedule = {
            weekdayMinutes: fbPref.weekdayMinutes,
            weekendMinutes: fbPref.weekendMinutes,
            preferredPeriod: fbPref.preferredPeriod,
          };
        }
      }
    } else {
      const pref = await prisma.studyPreference.findUnique({
        where: { userId: user.id },
      });

      if (pref) {
        schedule = {
          weekdayMinutes: pref.weekdayMinutes,
          weekendMinutes: pref.weekendMinutes,
          preferredPeriod: pref.preferredPeriod as StudentScheduleInput["preferredPeriod"],
        };
      }
    }

    const planningContext: PlanningContextInput = {
      studentName,
      currentDateIso: now.toISOString().split("T")[0],
      subjects: formattedSubjects,
      topics: formattedTopics,
      schedule,
    };

    // Execute AI generation using dynamic provider
    const provider = getAIProvider(creditCheck.modelDef.id);
    const validatedPlan = await provider.generateStudyPlan(planningContext);

    // Persist plan inside transaction
    const activePlan = await persistValidatedStudyPlan(user.id, validatedPlan);

    const actualCredits = creditCheck.userSub.isAdmin ? 0 : creditCheck.creditsRequired;

    // Phase 2: Settle reservation (PENDING → SETTLED, create linked AIUsageLog)
    await settleCreditReservation({
      reservationId,
      creditsUsed: actualCredits,
      modelId: creditCheck.modelDef.id,
    });

    return NextResponse.json({
      success: true,
      plan: activePlan,
    });
  } catch (error: unknown) {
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

        console.error("Error generating study plan:", error);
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

      console.error("Unexpected error in /api/ai/generate-plan:", error);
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

      console.error("Error generating study plan:", error);
      return NextResponse.json(
        {
          error:
            "Something went wrong while processing your request. Please try again.",
          code: isMissingKey ? "SERVICE_UNAVAILABLE" : "INTERNAL_ERROR",
        },
        { status }
      );
    }

    console.error("Unexpected error in /api/ai/generate-plan:", error);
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
