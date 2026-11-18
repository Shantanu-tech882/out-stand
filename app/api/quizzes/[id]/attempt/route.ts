import { NextResponse } from "next/server";
import { getAuthenticatedUser, type AuthHelperOptions } from "@/lib/firebase/auth-helper";
import { prisma } from "@/lib/prisma";
import { addXpAndCheckAchievements } from "@/lib/gamification";

export async function POST(
  request: Request,
  { params }: { params: { id: string } },
  options?: { authOptions?: AuthHelperOptions }
) {
  try {
    const { user } = await getAuthenticatedUser(request, options?.authOptions);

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
    const { answers } = body;

    if (!answers || typeof answers !== "object") {
      return NextResponse.json(
        { error: "Valid answers payload is required to record a quiz attempt." },
        { status: 400 }
      );
    }

    let computedScore = 0;
    const totalQuestions = quiz.questions.length;

    quiz.questions.forEach((q, idx) => {
      const submittedAns = Array.isArray(answers)
        ? answers[idx]
        : (answers[q.id] ?? answers[idx] ?? answers[String(idx)]);

      if (
        typeof submittedAns === "string" &&
        submittedAns.trim().toLowerCase() === q.answer.trim().toLowerCase()
      ) {
        computedScore += 1;
      }
    });

    const attempt = await prisma.quizAttempt.create({
      data: {
        userId: user.id,
        quizId: quiz.id,
        score: computedScore,
        totalQuestions: Math.max(1, totalQuestions),
      },
    });

    // Award Gamification XP (guarded so gamification glitches never fail the quiz attempt)
    const gamificationResult = await addXpAndCheckAchievements(
      user.id,
      60,
      "QUIZ_COMPLETED"
    ).catch((gamificationErr) => {
      console.error("Failed to award quiz completion XP:", gamificationErr);
      return null;
    });

    return NextResponse.json({
      id: attempt.id,
      quizId: attempt.quizId,
      userId: attempt.userId,
      score: attempt.score,
      totalQuestions: attempt.totalQuestions,
      createdAt: attempt.createdAt.toISOString(),
      xpAwarded: 60,
      gamification: gamificationResult,
    });
  } catch (error) {
    console.error("Error recording quiz attempt:", error);
    return NextResponse.json(
      { error: "Failed to record quiz attempt." },
      { status: 500 }
    );
  }
}
