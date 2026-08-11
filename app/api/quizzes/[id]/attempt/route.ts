import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { addXpAndCheckAchievements } from "@/lib/gamification";

export async function POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const quiz = await prisma.quiz.findFirst({
      where: { id: params.id, userId: user.id },
      include: { questions: true },
    });

    if (!quiz) {
      return NextResponse.json({ error: "Quiz not found" }, { status: 404 });
    }

    const body = await request.json();
    const { answers, score: clientScore } = body;

    let computedScore = 0;
    const totalQuestions = quiz.questions.length;

    if (answers && typeof answers === "object") {
      quiz.questions.forEach((q, idx) => {
        const submittedAns = Array.isArray(answers) ? answers[idx] : answers[q.id] || answers[idx];
        if (
          submittedAns &&
          typeof submittedAns === "string" &&
          submittedAns.trim().toLowerCase() === q.answer.trim().toLowerCase()
        ) {
          computedScore += 1;
        }
      });
    } else if (typeof clientScore === "number") {
      // Fallback for direct score payload capped at totalQuestions
      computedScore = Math.min(totalQuestions, Math.max(0, Math.floor(clientScore)));
    }

    const attempt = await prisma.quizAttempt.create({
      data: {
        userId: user.id,
        quizId: quiz.id,
        score: computedScore,
        totalQuestions: Math.max(1, totalQuestions),
      },
    });

    // Award Gamification XP
    await addXpAndCheckAchievements(user.id, 60, "QUIZ_COMPLETED");

    return NextResponse.json(attempt);
  } catch (error) {
    console.error("Error recording quiz attempt:", error);
    return NextResponse.json(
      { error: "Failed to record quiz attempt." },
      { status: 500 }
    );
  }
}
