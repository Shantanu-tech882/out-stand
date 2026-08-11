import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";
import { QuizzesClient } from "./quizzes-client";

export default async function QuizzesPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const quizzes = user
    ? await prisma.quiz.findMany({
        where: { userId: user.id },
        include: {
          questions: true,
          attempts: {
            orderBy: { createdAt: "desc" },
            take: 1,
          },
        },
        orderBy: { createdAt: "desc" },
      })
    : [];

  const subjects = user
    ? await prisma.subject.findMany({
        where: { userId: user.id },
        include: { topics: true },
        orderBy: { name: "asc" },
      })
    : [];

  const notes = user
    ? await prisma.note.findMany({
        where: { userId: user.id },
        orderBy: { title: "asc" },
      })
    : [];

  return <QuizzesClient initialQuizzes={quizzes} subjects={subjects} notes={notes} />;
}
