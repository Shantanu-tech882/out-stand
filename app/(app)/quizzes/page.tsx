import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import { prisma } from "@/lib/prisma";
import { getRequestSubjectsWithTopics } from "@/lib/services/request-cache";
import { QuizzesClient } from "./quizzes-client";

export default async function QuizzesPage() {
  const { user } = await getAuthenticatedUser();

  if (!user) {
    redirect("/login");
  }

  let quizzes: any[] = [];
  let subjects: any[] = [];
  let notes: any[] = [];

  try {
    const [loadedQuizzes, loadedSubjects, loadedNotes] = await Promise.all([
      prisma.quiz.findMany({
        where: { userId: user.id },
        include: {
          questions: {
            select: {
              id: true,
              question: true,
              type: true,
              options: true,
              answer: true,
              explanation: true,
            },
          },
          attempts: {
            select: {
              id: true,
              score: true,
              totalQuestions: true,
              createdAt: true,
            },
            orderBy: { createdAt: "desc" },
            take: 1,
          },
        },
        orderBy: { createdAt: "desc" },
        take: 50,
      }),
      getRequestSubjectsWithTopics(user.id),
      prisma.note.findMany({
        where: { userId: user.id },
        select: { id: true, title: true },
        orderBy: { title: "asc" },
        take: 100,
      }),
    ]);
    quizzes = loadedQuizzes;
    subjects = [...loadedSubjects].sort((a, b) => a.name.localeCompare(b.name));
    notes = loadedNotes;
  } catch (err) {
    console.warn("QuizzesPage: Parallel query failed:", err);
  }

  return <QuizzesClient initialQuizzes={quizzes} subjects={subjects} notes={notes} />;
}
