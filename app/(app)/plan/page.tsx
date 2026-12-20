import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import { prisma } from "@/lib/prisma";
import { PlanClient } from "./plan-client";
import {
  buildActiveSubjectTaskIndex,
  isStudyTaskLinkedToActiveSubject,
} from "@/lib/study/study-task-cleanup";

interface PlanPageActivePlan {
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
}

interface PlanPageSubjectItem {
  id: string;
  name: string;
  examDate: string;
  topics: Array<{
    id: string;
    name: string;
    confidence: number;
    status: string;
  }>;
}

export default async function PlanPage() {
  const { user } = await getAuthenticatedUser();

  if (!user) {
    redirect("/login");
  }

  let activePlan: PlanPageActivePlan | null = null;
  let subjects: PlanPageSubjectItem[] = [];
  let weekdayMinutes = 60;
  let weekendMinutes = 120;

  try {
    const [dbPlan, dbSubjects, pref] = await Promise.all([
      prisma.studyPlan.findFirst({
        where: { userId: user.id, isActive: true },
        include: {
          tasks: {
            orderBy: { date: "asc" },
          },
        },
      }),
      prisma.subject.findMany({
        where: { userId: user.id },
        include: {
          topics: {
            orderBy: { createdAt: "asc" },
          },
        },
        orderBy: { examDate: "asc" },
      }),
      prisma.studyPreference.findUnique({
        where: { userId: user.id },
      }),
    ]);

    if (dbSubjects) {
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
    }

    if (dbPlan) {
      const activeSubjectIndex = buildActiveSubjectTaskIndex(subjects);
      const filteredTasks = dbPlan.tasks.filter((t) =>
        isStudyTaskLinkedToActiveSubject(t, activeSubjectIndex)
      );

      if (filteredTasks.length > 0) {
        activePlan = {
          id: dbPlan.id,
          version: dbPlan.version,
          summary: dbPlan.summary,
          createdAt: dbPlan.createdAt.toISOString(),
          tasks: filteredTasks.map((t) => ({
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
    }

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
