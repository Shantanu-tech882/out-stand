import { redirect, notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getFirebaseSubjectForApi, resolveSubjectApiBackend } from "@/lib/firebase/subject-data";
import { SubjectDetailClient } from "./subject-detail-client";

interface SubjectDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function SubjectDetailPage({ params }: SubjectDetailPageProps) {
  const { id } = await params;
  const backend = await resolveSubjectApiBackend();
  if (backend.kind === "unauthorized") redirect("/login");

  let subject: {
    id: string;
    name: string;
    examDate: string;
    topics: Array<{
      id: string;
      name: string;
      confidence: number;
      status: "PENDING" | "WEAK" | "COMPLETED";
    }>;
  } | null;

  if (backend.kind === "firebase") {
    const data = await getFirebaseSubjectForApi(backend.context, id);
    subject = data ? {
      id: data.id,
      name: data.name,
      examDate: data.examDate,
      topics: data.topics.map((topic) => ({
        id: topic.id,
        name: topic.name,
        confidence: topic.confidence,
        status: topic.status,
      })),
    } : null;
  } else {
    const data = await prisma.subject.findFirst({
      where: { id, userId: backend.userId },
      include: { topics: { orderBy: { createdAt: "asc" } } },
    });
    subject = data ? {
      id: data.id,
      name: data.name,
      examDate: data.examDate.toISOString(),
      topics: data.topics.map((topic) => ({
        id: topic.id,
        name: topic.name,
        confidence: topic.confidence,
        status: topic.status,
      })),
    } : null;
  }

  if (!subject) notFound();
  return (
    <SubjectDetailClient
      subjectId={subject.id}
      subjectName={subject.name}
      subjectExamDate={subject.examDate}
      initialTopics={subject.topics}
    />
  );
}