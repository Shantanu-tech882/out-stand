import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getFirebaseSubjectsForApi, resolveSubjectApiBackend } from "@/lib/firebase/subject-data";
import { SubjectsClient } from "./subjects-client";

export default async function SubjectsPage() {
  const backend = await resolveSubjectApiBackend();
  if (backend.kind === "unauthorized") redirect("/login");
  let subjects: Array<{
    id: string;
    name: string;
    examDate: string;
    topics: Array<{ id: string; status: string; confidence: number }>;
  }> = [];
  try {
    if (backend.kind === "firebase") {
      const dbSubjects = await getFirebaseSubjectsForApi(backend.context);
      subjects = dbSubjects.map((subject) => ({
        id: subject.id,
        name: subject.name,
        examDate: subject.examDate,
        topics: subject.topics.map((topic) => ({
          id: topic.id,
          status: topic.status,
          confidence: topic.confidence,
        })),
      }));
    } else {
      const dbSubjects = await prisma.subject.findMany({
        where: { userId: backend.userId },
        include: { topics: true },
        orderBy: { examDate: "asc" },
      });
      subjects = dbSubjects.map((subject) => ({
        id: subject.id,
        name: subject.name,
        examDate: subject.examDate.toISOString(),
        topics: subject.topics.map((topic) => ({
          id: topic.id,
          status: topic.status,
          confidence: topic.confidence,
        })),
      }));
    }
  } catch (error) {
    console.error("Database query error on Subjects page:", error);
  }
  return <SubjectsClient initialSubjects={subjects} />;
}