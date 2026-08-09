import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { ProgressClient } from "./progress-client";

export default async function ProgressPage() {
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
    topics: Array<{
      id: string;
      name: string;
      confidence: number;
      status: "PENDING" | "WEAK" | "COMPLETED";
    }>;
  }> = [];

  let weekdayMinutes = 60;
  let weekendMinutes = 120;

  try {
    const dbSubjects = await prisma.subject.findMany({
      where: { userId: user.id },
      include: {
        topics: {
          orderBy: { createdAt: "asc" },
        },
      },
      orderBy: { examDate: "asc" },
    });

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

    const pref = await prisma.studyPreference.findUnique({
      where: { userId: user.id },
    });

    if (pref) {
      weekdayMinutes = pref.weekdayMinutes;
      weekendMinutes = pref.weekendMinutes;
    }
  } catch (error) {
    console.error("Error loading progress data:", error);
  }

  return (
    <ProgressClient
      subjects={subjects}
      weekdayMinutes={weekdayMinutes}
      weekendMinutes={weekendMinutes}
    />
  );
}
