import { redirect, notFound } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import { prisma } from "@/lib/prisma";
import { SubjectDetailClient } from "./subject-detail-client";

interface SubjectDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function SubjectDetailPage({ params }: SubjectDetailPageProps) {
  const { id } = await params;
  const { user } = await getAuthenticatedUser();
  if (!user) redirect("/login");

  const data = await prisma.subject.findFirst({
    where: { id, userId: user.id },
    include: { topics: { orderBy: { createdAt: "asc" } } },
  });

  if (!data) notFound();

  const subject = {
    id: data.id,
    name: data.name,
    examDate: data.examDate.toISOString(),
    topics: data.topics.map((topic) => ({
      id: topic.id,
      name: topic.name,
      confidence: topic.confidence,
      status: topic.status,
    })),
  };

  return (
    <SubjectDetailClient
      subjectId={subject.id}
      subjectName={subject.name}
      subjectExamDate={subject.examDate}
      initialTopics={subject.topics}
    />
  );
}