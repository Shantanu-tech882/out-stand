import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { getAIProvider } from "@/lib/ai/providers/factory";
import { AIProviderError } from "@/lib/ai/providers/types";
import { validateAndReserveCredit, recordUsage } from "@/lib/ai/credit-engine";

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
    if (requestedModelId) modelId = requestedModelId;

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

    // Entitlement & Credit Check
    const creditCheck = await validateAndReserveCredit(userId, modelId, user.email);
    if (!creditCheck.allowed) {
      await recordUsage({
        userId,
        modelId: creditCheck.modelDef.id,
        feature: "QUIZ",
        creditsUsed: 0,
        status: "INSUFFICIENT_CREDITS",
        errorMessage: creditCheck.errorMessage,
      });
      return NextResponse.json(
        { error: creditCheck.errorMessage, code: creditCheck.errorCode },
        { status: 403 }
      );
    }

    const provider = getAIProvider(modelId);
    let questionsData: Array<{
      question: string;
      type: string;
      options: string[];
      answer: string;
      explanation: string;
    }> = [];

    try {
      questionsData = await provider.generateQuiz({
        subjectName,
        topicName,
        noteContent,
        count,
        difficulty,
      });
    } catch (error) {
      if (error instanceof AIProviderError) {
        const isMissingKey =
          error.code === "ANTHROPIC_API_KEY_MISSING" ||
          error.code === "NVIDIA_API_KEY_MISSING" ||
          error.code === "GEMINI_API_KEY_MISSING";
        const status = isMissingKey ? 503 : 500;
        await recordUsage({
          userId,
          modelId,
          feature: "QUIZ",
          creditsUsed: 0,
          status: "FAILED",
          errorMessage: error.message,
        });
        return NextResponse.json(
          { error: error.message, code: error.code },
          { status }
        );
      }
      throw error;
    }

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
      },
    });

    // Record successful usage
    await recordUsage({
      userId,
      modelId: creditCheck.modelDef.id,
      feature: "QUIZ",
      creditsUsed: creditCheck.modelDef.creditCost,
      status: "SUCCESS",
    });

    return NextResponse.json(createdQuiz);
  } catch (error) {
    console.error("Error generating quiz:", error);
    return NextResponse.json(
      { error: "Failed to generate quiz." },
      { status: 500 }
    );
  }
}
