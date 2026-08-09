import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { PlanClient } from "./plan-client";

export default async function PlanPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  let activePlan: {
    id: string;
    version: number;
    summary: string | null;
    createdAt: string;
    tasks: Array<{
      id: string;
      topicId: string | null;
      subjectId: string | null;
      title: string;
      subjectName: string;
      date: string;
      durationMinutes: number;
      priority: "HIGH" | "MEDIUM" | "REVIEW";
      taskType: string;
      reason: string | null;
      completed: boolean;
    }>;
  } | null = null;

  let subjects: Array<{
    id: string;
    name: string;
    examDate: string;
    topics: Array<{
      id: string;
      name: string;
      confidence: number;
      status: string;
    }>;
  }> = [];

  let weekdayMinutes = 60;
  let weekendMinutes = 120;

  try {
    // 1. Fetch active StudyPlan
    const dbPlan = await prisma.studyPlan.findFirst({
      where: { userId: user.id, isActive: true },
      include: {
        tasks: {
          orderBy: { date: "asc" },
        },
      },
    });

    if (dbPlan) {
      activePlan = {
        id: dbPlan.id,
        version: dbPlan.version,
        summary: dbPlan.summary,
        createdAt: dbPlan.createdAt.toISOString(),
        tasks: dbPlan.tasks.map((t) => ({
          id: t.id,
          topicId: t.topicId,
          subjectId: t.subjectId,
          title: t.title,
          subjectName: t.subjectName,
          date: t.date.toISOString().split("T")[0],
          durationMinutes: t.durationMinutes,
          priority: t.priority as "HIGH" | "MEDIUM" | "REVIEW",
          taskType: t.taskType,
          reason: t.reason,
          completed: t.completed,
        })),
      };
    }

    // 2. Fetch Subjects & Topics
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
        status: t.status,
      })),
    }));

    // 3. Fetch Study Preferences
    const pref = await prisma.studyPreference.findUnique({
      where: { userId: user.id },
    });

    if (pref) {
      weekdayMinutes = pref.weekdayMinutes;
      weekendMinutes = pref.weekendMinutes;
    }
  } catch (error) {
    console.error("Error loading plan page data:", error);
  }

  return (
    <PlanClient
      initialPlan={activePlan}
      subjects={subjects}
      weekdayMinutes={weekdayMinutes}
      weekendMinutes={weekendMinutes}
    />
  );
}
