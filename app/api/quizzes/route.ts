import { NextResponse } from "next/server";
import {
  getFirebaseQuizzesForApi,
  resolveQuizApiBackend,
} from "@/lib/firebase/quiz-data";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const backend = await resolveQuizApiBackend(request);

    if (backend.kind === "unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (backend.kind === "firebase") {
      const quizzes = await getFirebaseQuizzesForApi(backend.context);
      return NextResponse.json(quizzes);
    }

    const quizzes = await prisma.quiz.findMany({
      where: { userId: backend.userId },
      include: {
        questions: true,
        attempts: {
          orderBy: { createdAt: "desc" },
          take: 1,
        },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    return NextResponse.json(quizzes);
  } catch (error) {
    console.error("Error fetching quizzes:", error);
    return NextResponse.json(
      { error: "Failed to fetch quizzes" },
      { status: 500 }
    );
  }
}

