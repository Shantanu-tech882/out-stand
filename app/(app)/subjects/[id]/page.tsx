import { redirect, notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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

  const diffTime = new Date(subject.examDate).getTime() - new Date().getTime();
  const daysUntil = Math.max(0, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));

  return (
    <>
      <PageHeader
        title={subject.name}
        description={`Exam Date: ${new Date(subject.examDate).toLocaleDateString("en-US", {
          day: "numeric",
          month: "long",
          year: "numeric",
        })} (${daysUntil} days remaining)`}
      />

      <SubjectDetailClient
        subjectId={subject.id}
        initialTopics={subject.topics.map((t) => ({
          id: t.id,
          name: t.name,
          confidence: t.confidence,
          status: t.status,
        }))}
      />
    </>
  );
}
