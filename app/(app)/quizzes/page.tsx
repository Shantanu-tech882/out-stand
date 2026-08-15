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
      const [dbQuizzes, dbSubjects, dbNotes] = await Promise.all([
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
        }),
        prisma.subject.findMany({
          where: { userId: user.id },
          include: { topics: true },
          orderBy: { name: "asc" },
        }),
        prisma.note.findMany({
          where: { userId: user.id },
          orderBy: { title: "asc" },
        }),
      ]);
      quizzes = dbQuizzes;
      subjects = dbSubjects;
      notes = dbNotes;
    } catch (err) {
      console.warn("QuizzesPage: Parallel query failed:", err);
    }
  }

  return <QuizzesClient initialQuizzes={quizzes} subjects={subjects} notes={notes} />;
}
