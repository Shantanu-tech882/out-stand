import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import {
  getFirebasePlanPageData,
  resolvePlanPageBackend,
  type PlanPageActivePlan,
  type PlanPageSubjectItem,
} from "@/lib/firebase/plan-data";
import { PlanClient } from "./plan-client";
import {
  getFirebaseStudyPreferenceForApi,
  isFirebaseSqlConnectScheduleEnabled,
} from "@/lib/firebase/schedule-data";
import { getFirebaseDataConnectContext } from "@/lib/firebase/data-connect";
import {
  buildActiveSubjectTaskIndex,
  isStudyTaskLinkedToActiveSubject,
} from "@/lib/study/study-task-cleanup";

export default async function PlanPage() {
  const backend = await resolvePlanPageBackend();

  if (backend.kind === "unauthorized") {
    redirect("/login");
  }

  let activePlan: PlanPageActivePlan | null = null;
  let subjects: PlanPageSubjectItem[] = [];
  let weekdayMinutes = 60;
  let weekendMinutes = 120;

  try {
    if (backend.kind === "firebase") {
      const data = await getFirebasePlanPageData(backend.context);
      subjects = data.subjects;
      const activeSubjectIndex = buildActiveSubjectTaskIndex(data.subjects);
      if (data.activePlan) {
        const filteredTasks = data.activePlan.tasks.filter((t) =>
          isStudyTaskLinkedToActiveSubject(t, activeSubjectIndex)
        );
        activePlan =
          filteredTasks.length > 0
            ? { ...data.activePlan, tasks: filteredTasks }
            : null;
      }
      weekdayMinutes = data.weekdayMinutes;
      weekendMinutes = data.weekendMinutes;
    } else {
      const [dbPlan, dbSubjects, pref] = await Promise.all([
        prisma.studyPlan.findFirst({
          where: { userId: backend.userId, isActive: true },
          include: {
            tasks: {
              orderBy: { date: "asc" },
            },
          },
        }),
        prisma.subject.findMany({
          where: { userId: backend.userId },
          include: {
            topics: {
              orderBy: { createdAt: "asc" },
            },
          },
          orderBy: { examDate: "asc" },
        }),
        prisma.studyPreference.findUnique({
          where: { userId: backend.userId },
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

      if (isFirebaseSqlConnectScheduleEnabled()) {
        const scheduleContext = await getFirebaseDataConnectContext();
        if (scheduleContext) {
          const fbPref = await getFirebaseStudyPreferenceForApi(scheduleContext);
          if (fbPref) {
            weekdayMinutes = fbPref.weekdayMinutes;
            weekendMinutes = fbPref.weekendMinutes;
          }
        }
      }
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
