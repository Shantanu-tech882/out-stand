import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import { prisma } from "@/lib/prisma";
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
    [quizzes, subjects, notes] = await Promise.all([
      prisma.quiz.findMany({
        where: { userId: user.id },
        include: {
          questions: true,
          attempts: {
            orderBy: { createdAt: "desc" },
            take: 1,
          },
        },
        orderBy: { createdAt: "desc" },
        take: 50,
      }),
      prisma.subject.findMany({
        where: { userId: user.id },
        include: { topics: true },
        orderBy: { name: "asc" },
      }),
      prisma.note.findMany({
        where: { userId: user.id },
        select: { id: true, title: true },
        orderBy: { title: "asc" },
        take: 100,
      }),
    ]);
  } catch (err) {
    console.warn("QuizzesPage: Parallel query failed:", err);
  }

  return <QuizzesClient initialQuizzes={quizzes} subjects={subjects} notes={notes} />;
}
