import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import { getRequestSubjectsWithTopics } from "@/lib/services/request-cache";
import { SubjectsClient } from "./subjects-client";

export default async function SubjectsPage() {
  const { user } = await getAuthenticatedUser();
  if (!user) redirect("/login");
  let subjects: Array<{
    id: string;
    name: string;
    examDate: string;
    topics: Array<{ id: string; status: string; confidence: number }>;
  }> = [];
  try {
    const dbSubjects = await getRequestSubjectsWithTopics(user.id);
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
  } catch (error) {
    console.error("Database query error on Subjects page:", error);
  }
  return <SubjectsClient initialSubjects={subjects} />;
}