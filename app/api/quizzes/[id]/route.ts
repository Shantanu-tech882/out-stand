import { NextResponse } from "next/server";
import {
  deleteFirebaseQuizForApi,
  resolveQuizApiBackend,
} from "@/lib/firebase/quiz-data";
import { deleteUserQuiz } from "@/lib/study/content-deletion";
import { prisma } from "@/lib/prisma";
import {
  checkRateLimit,
  createRateLimitResponse,
  RATE_LIMIT_POLICIES,
} from "@/lib/rate-limiter";

export const dynamic = "force-dynamic";

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const backend = await resolveQuizApiBackend(request);
    if (backend.kind === "unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rateLimit = await checkRateLimit(
      `user:${backend.userId}:study_write`,
      RATE_LIMIT_POLICIES.STUDY_WRITE
    );
    if (!rateLimit.allowed) {
      return createRateLimitResponse(rateLimit);
    }

    const { id } = await params;
    const quizId = id?.trim();
    if (!quizId) {
      return NextResponse.json({ error: "Quiz ID is required." }, { status: 400 });
    }

    if (backend.kind === "firebase") {
      const deleted = await deleteFirebaseQuizForApi(backend.context, quizId);
      if (!deleted) {
        return NextResponse.json({ error: "Quiz not found." }, { status: 404 });
      }
      return NextResponse.json({ success: true });
    }

    const deleted = await deleteUserQuiz(prisma, quizId, backend.userId);
    if (!deleted) {
      return NextResponse.json({ error: "Quiz not found." }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting quiz:", error);
    return NextResponse.json(
      { error: "Unable to delete quiz right now. Please try again." },
      { status: 500 }
    );
  }
}
