import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { getAIProvider } from "@/lib/ai/providers/factory";
import { AIProviderError } from "@/lib/ai/providers/types";
import { persistValidatedStudyPlan } from "@/lib/ai/plan-persistence";
import { validateAndReserveCredit, recordUsage } from "@/lib/ai/credit-engine";
import type {
  PlanningContextInput,
  StudentSubjectInput,
  StudentTopicInput,
} from "@/lib/ai/prompts";

export async function POST(request: Request) {
  let userId = "";
  let modelId = "smartstudy-fast";

  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    userId = user.id;
    let body: any = {};
    try {
      body = await request.json();
    } catch {
      // Empty body allowed
    }
    if (body?.modelId) modelId = body.modelId;

    // 1. Entitlement & Credit Check
    const creditCheck = await validateAndReserveCredit(userId, modelId, user.email);
    if (!creditCheck.allowed) {
      await recordUsage({
        userId,
        modelId: creditCheck.modelDef.id,
        feature: "PLAN",
        creditsUsed: 0,
        status: "INSUFFICIENT_CREDITS",
        errorMessage: creditCheck.errorMessage,
      });
      return NextResponse.json(
        { error: creditCheck.errorMessage, code: creditCheck.errorCode },
        { status: 403 }
      );
    }

    // 2. Fetch authenticated student profile
    const profile = await prisma.profile.findUnique({
      where: { userId: user.id },
    });
    const studentName = profile?.name || user.email?.split("@")[0] || "Student";

    // 3. Fetch active subjects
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
      return NextResponse.json(
        {
          error: "No active subjects found. Please add subjects to generate a study plan.",
          code: "NO_SUBJECTS",
        },
        { status: 400 }
      );
    }

    // 4. Format subjects and topics for context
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
      return NextResponse.json(
        {
          error: "No syllabus topics found. Please add topics to your subjects before generating a plan.",
          code: "NO_TOPICS",
        },
        { status: 400 }
      );
    }

    // 5. Fetch schedule preference
    const pref = await prisma.studyPreference.findUnique({
      where: { userId: user.id },
    });

    const schedule = {
      weekdayMinutes: pref?.weekdayMinutes || 60,
      weekendMinutes: pref?.weekendMinutes || 120,
      preferredPeriod: pref?.preferredPeriod || "FLEXIBLE",
    };

    const planningContext: PlanningContextInput = {
      studentName,
      currentDateIso: now.toISOString().split("T")[0],
      subjects: formattedSubjects,
      topics: formattedTopics,
      schedule,
    };

    // 6. Execute AI generation using dynamic provider
    const provider = getAIProvider(modelId);
    const validatedPlan = await provider.generateStudyPlan(planningContext);

    // 7. Persist plan inside transaction
    const activePlan = await persistValidatedStudyPlan(user.id, validatedPlan);

    // Record successful usage
    await recordUsage({
      userId,
      modelId: creditCheck.modelDef.id,
      feature: "PLAN",
      creditsUsed: creditCheck.modelDef.creditCost,
      status: "SUCCESS",
    });

    return NextResponse.json({
      success: true,
      plan: activePlan,
    });
  } catch (error: unknown) {
    if (userId) {
      await recordUsage({
        userId,
        modelId,
        feature: "PLAN",
        creditsUsed: 0,
        status: "FAILED",
        errorMessage: error instanceof Error ? error.message : "Request failed",
      });
    }

    if (error instanceof AIProviderError) {
      const isMissingKey =
        error.code === "ANTHROPIC_API_KEY_MISSING" ||
        error.code === "NVIDIA_API_KEY_MISSING" ||
        error.code === "GEMINI_API_KEY_MISSING";
      const status = isMissingKey ? 503 : 500;

      return NextResponse.json(
        {
          error: error.message,
          code: error.code,
        },
        { status }
      );
    }

    console.error("Unexpected error in /api/ai/generate-plan:", error);
    return NextResponse.json(
      {
        error: "An unexpected system error occurred while generating your study plan.",
        code: "INTERNAL_ERROR",
      },
      { status: 500 }
    );
  }
}
