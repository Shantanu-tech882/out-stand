import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { DashboardClient } from "./dashboard-client";

export default async function DashboardPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  let profileName = user.email?.split("@")[0] || "Student";
  let daysUntilExam: number | null = null;
  let earliestSubjectName: string | null = null;
  let onboardingCompleted = true;
  let subjects: Array<{
    id: string;
    name: string;
    examDate: string;
    topics: Array<{
      id: string;
      name: string;
      confidence: number;
      status: "PENDING" | "WEAK" | "COMPLETED";
    }>;
  }> = [];

  try {
    const profile = await prisma.profile.findUnique({
      where: { userId: user.id },
    });

    if (profile) {
      profileName = profile.name;
      onboardingCompleted = profile.onboardingCompleted;
    }

    const dbSubjects = await prisma.subject.findMany({
      where: { userId: user.id },
      include: {
        topics: {
          orderBy: { createdAt: "asc" },
        },
      },
      orderBy: { examDate: "asc" },
    });

    if (dbSubjects.length > 0) {
      const earliest = dbSubjects[0];
      earliestSubjectName = earliest.name;
      const diffTime =
        new Date(earliest.examDate).getTime() - new Date().getTime();
      daysUntilExam = Math.max(0, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));
    }

    subjects = dbSubjects.map((s) => ({
      id: s.id,
      name: s.name,
      examDate: s.examDate.toISOString(),
      topics: s.topics.map((t) => ({
        id: t.id,
        name: t.name,
        confidence: t.confidence,
        status: t.status as "PENDING" | "WEAK" | "COMPLETED",
      })),
    }));
  } catch (error) {
    console.error("Database query error on Dashboard:", error);
  }

  if (!onboardingCompleted) {
    redirect("/onboarding");
  }

  return (
    <DashboardClient
      profileName={profileName}
      daysUntilExam={daysUntilExam}
      earliestSubjectName={earliestSubjectName}
      initialSubjects={subjects}
    />
  );
}
