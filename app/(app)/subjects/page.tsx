import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { SubjectsClient } from "./subjects-client";

export default async function SubjectsPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  let subjects: Array<{
    id: string;
    name: string;
    examDate: string;
    topics: Array<{ id: string; status: string; confidence: number }>;
  }> = [];

  try {
    const dbSubjects = await prisma.subject.findMany({
      where: { userId: user.id },
      include: { topics: true },
      orderBy: { examDate: "asc" },
    });

    subjects = dbSubjects.map((s) => ({
      id: s.id,
      name: s.name,
      examDate: s.examDate.toISOString(),
      topics: s.topics.map((t) => ({
        id: t.id,
        status: t.status,
        confidence: t.confidence,
      })),
    }));
  } catch (error) {
    console.error("Database query error on Subjects page:", error);
  }

  return <SubjectsClient initialSubjects={subjects} />;
}
