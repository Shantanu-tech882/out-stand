import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { calculateDailyMetrics } from "@/lib/daily-metrics";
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

  const metrics = await calculateDailyMetrics(user.id);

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
        topics: { orderBy: { createdAt: "asc" } },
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
    console.error("Error loading progress page data:", error);
  }

  return (
    <ProgressClient
      metrics={metrics}
      subjects={subjects}
      weekdayMinutes={weekdayMinutes}
      weekendMinutes={weekendMinutes}
    />
  );
}
