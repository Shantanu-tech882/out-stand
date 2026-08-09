import { redirect, notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { SubjectDetailClient } from "./subject-detail-client";

interface SubjectDetailPageProps {
  params: {
    id: string;
  };
}

export default async function SubjectDetailPage({ params }: SubjectDetailPageProps) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const subject = await prisma.subject.findFirst({
    where: {
      id: params.id,
      userId: user.id, // Strictly scope to authenticated user
    },
    include: {
      topics: {
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!subject) {
    notFound();
  }

  return (
    <SubjectDetailClient
      subjectId={subject.id}
      subjectName={subject.name}
      subjectExamDate={subject.examDate.toISOString()}
      initialTopics={subject.topics.map((t) => ({
        id: t.id,
        name: t.name,
        confidence: t.confidence,
        status: t.status as "PENDING" | "WEAK" | "COMPLETED",
      }))}
    />
  );
}
