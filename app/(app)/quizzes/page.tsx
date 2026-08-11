import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";
import { QuizzesClient } from "./quizzes-client";

export default async function QuizzesPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let quizzes: any[] = [];
  let subjects: any[] = [];
  let notes: any[] = [];

  if (user) {
    try {
      quizzes = await prisma.quiz.findMany({
        where: { userId: user.id },
        include: {
          questions: true,
          attempts: {
            orderBy: { createdAt: "desc" },
            take: 1,
          },
        },
        orderBy: { createdAt: "desc" },
      });
    } catch (err) {
      console.warn("QuizzesPage: Quiz table query failed:", err);
    }

    try {
      subjects = await prisma.subject.findMany({
        where: { userId: user.id },
        include: { topics: true },
        orderBy: { name: "asc" },
      });
    } catch (err) {
      console.warn("QuizzesPage: Subject table query failed:", err);
    }

    try {
      notes = await prisma.note.findMany({
        where: { userId: user.id },
        orderBy: { title: "asc" },
      });
    } catch (err) {
      console.warn("QuizzesPage: Note table query failed:", err);
    }
  }

  return <QuizzesClient initialQuizzes={quizzes} subjects={subjects} notes={notes} />;
}
