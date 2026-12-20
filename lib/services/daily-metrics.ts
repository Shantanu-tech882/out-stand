/**
 * lib/services/daily-metrics.ts
 *
 * Server-side daily metrics service.
 * Calculates task progress, curriculum readiness, streak metrics, and task buckets.
 */

import { prisma } from "@/lib/db/prisma";
import {
  buildActiveSubjectTaskIndex,
  isStudyTaskLinkedToActiveSubject,
} from "@/lib/study/study-task-cleanup";
import {
  getRequestSubjectsWithTopics,
  type RequestSubjectWithTopics,
} from "@/lib/services/request-cache";

export interface DailyMetricsResult {
  profileName: string;
  onboardingCompleted: boolean;
  earliestSubjectName: string | null;
  daysUntilExam: number | null;
  todayTasks: Array<{
    id: string;
    topicId: string | null;
    subjectId: string | null;
    title: string;
    subject: string;
    subjectIcon: string;
    duration: string;
    durationMinutes: number;
    actualMinutes: number;
    priority: "high" | "medium" | "review";
    taskType: string;
    reason: string | null;
    completed: boolean;
    completedAt: string | null;
  }>;
  overdueTasks: Array<{
    id: string;
    topicId: string | null;
    title: string;
    subject: string;
    date: string;
    durationMinutes: number;
    priority: "high" | "medium" | "review";
  }>;
  upcomingTasks: Array<{
    id: string;
    title: string;
    subject: string;
    durationMinutes: number;
    date: string;
  }>;
  todayCompletedCount: number;
  todayTotalCount: number;
  todayProgressPercent: number;
  todayPlannedMinutes: number;
  todayActualMinutes: number;
  weeklyPlannedMinutes: number;
  weeklyActualMinutes: number;
  currentStreak: number;
  curriculumReadinessPercent: number;
  totalTopicsCount: number;
  completedTopicsCount: number;
}

export interface DailyMetricsOptions {
  preloadedSubjects?: RequestSubjectWithTopics[];
}

export async function calculateDailyMetrics(
  userId: string,
  options?: DailyMetricsOptions
): Promise<DailyMetricsResult> {
  // Bound streak history lookup to the last 365 days while preserving exact recent streaks
  const streakCutoff = new Date(Date.now() - 365 * 86400000);

  // Parallelize all independent database queries across profile, subjects, active plan, and streak tasks
  const [profile, subjects, activePlan, completedTaskDates] = await Promise.all([
    prisma.profile.findUnique({
      where: { userId },
      select: {
        name: true,
        onboardingCompleted: true,
      },
    }),
    options?.preloadedSubjects
      ? Promise.resolve(options.preloadedSubjects)
      : getRequestSubjectsWithTopics(userId),
    prisma.studyPlan.findFirst({
      where: { userId, isActive: true },
      include: {
        tasks: { orderBy: { date: "asc" } },
      },
    }),
    prisma.studyTask.findMany({
      where: {
        plan: { userId },
        completed: true,
        OR: [
          { completedAt: { gte: streakCutoff } },
          { completedAt: null, date: { gte: streakCutoff } },
        ],
      },
      select: {
        date: true,
        completedAt: true,
      },
    }),
  ]);

  const profileName = profile?.name || "Student";
  const onboardingCompleted =
    profile?.onboardingCompleted === true || subjects.length > 0;

  // 1. Calculate earliest exam date
  let earliestSubjectName: string | null = null;
  let daysUntilExam: number | null = null;

  if (subjects.length > 0) {
    const earliest = subjects[0];
    earliestSubjectName = earliest.name;
    const diffTime = new Date(earliest.examDate).getTime() - Date.now();
    daysUntilExam = Math.max(0, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));
  }

  // 2. Curriculum topic stats
  let totalTopicsCount = 0;
  let completedTopicsCount = 0;
  let totalConfidence = 0;

  subjects.forEach((s) => {
    s.topics.forEach((t) => {
      totalTopicsCount++;
      totalConfidence += t.confidence;
      if (t.status === "COMPLETED") completedTopicsCount++;
    });
  });

  const avgConfidence = totalTopicsCount > 0 ? totalConfidence / totalTopicsCount : 0;
  const curriculumReadinessPercent =
    totalTopicsCount > 0
      ? Math.min(
          100,
          Math.round(
            (completedTopicsCount / totalTopicsCount) * 50 +
              (avgConfidence / 5) * 50
          )
        )
      : 0;

  // 3. Process active StudyPlan & StudyTasks

  const now = new Date();
  const todayStr = now.toISOString().split("T")[0]; // YYYY-MM-DD
  const tomorrow = new Date(now.getTime() + 86400000);
  const tomorrowStr = tomorrow.toISOString().split("T")[0];

  const todayTasksList: DailyMetricsResult["todayTasks"] = [];
  const overdueTasksList: DailyMetricsResult["overdueTasks"] = [];
  const upcomingTasksList: DailyMetricsResult["upcomingTasks"] = [];

  let todayCompletedCount = 0;
  let todayPlannedMinutes = 0;
  let todayActualMinutes = 0;
  let weeklyPlannedMinutes = 0;
  let weeklyActualMinutes = 0;

  const activeSubjectIndex = buildActiveSubjectTaskIndex(subjects);

  if (activePlan && activePlan.tasks.length > 0) {
    activePlan.tasks
      .filter((t) => isStudyTaskLinkedToActiveSubject(t, activeSubjectIndex))
      .forEach((t) => {
      const taskDateStr = t.date.toISOString().split("T")[0];
      const isToday = taskDateStr === todayStr;
      const isOverdue = !t.completed && taskDateStr < todayStr;
      const isUpcoming = taskDateStr === tomorrowStr;

      weeklyPlannedMinutes += t.durationMinutes;
      if (t.completed) {
        weeklyActualMinutes += t.actualMinutes || t.durationMinutes;
      }

      const formattedPriority: "high" | "medium" | "review" =
        t.priority === "HIGH"
          ? "high"
          : t.priority === "REVIEW"
          ? "review"
          : "medium";

      if (isToday) {
        todayPlannedMinutes += t.durationMinutes;
        if (t.completed) {
          todayCompletedCount++;
          todayActualMinutes += t.actualMinutes || t.durationMinutes;
        }

        todayTasksList.push({
          id: t.id,
          topicId: t.topicId,
          subjectId: t.subjectId,
          title: t.title,
          subject: t.subjectName,
          subjectIcon: "book",
          duration: `${t.durationMinutes} min`,
          durationMinutes: t.durationMinutes,
          actualMinutes: t.actualMinutes || 0,
          priority: formattedPriority,
          taskType: t.taskType || "STUDY",
          reason: t.reason,
          completed: t.completed,
          completedAt: t.completedAt ? t.completedAt.toISOString() : null,
        });
      } else if (isOverdue) {
        overdueTasksList.push({
          id: t.id,
          topicId: t.topicId,
          title: t.title,
          subject: t.subjectName,
          date: taskDateStr,
          durationMinutes: t.durationMinutes,
          priority: formattedPriority,
        });
      } else if (isUpcoming) {
        upcomingTasksList.push({
          id: t.id,
          title: t.title,
          subject: t.subjectName,
          durationMinutes: t.durationMinutes,
          date: taskDateStr,
        });
      }
    });
  }

  const todayTotalCount = todayTasksList.length;
  const todayProgressPercent =
    todayTotalCount > 0
      ? Math.round((todayCompletedCount / todayTotalCount) * 100)
      : 0;

  // 4. Calculate Current Streak (using completedTaskDates fetched in parallel above)
  const activeDatesSet = new Set<string>();
  completedTaskDates.forEach((t) => {
    const d = t.completedAt ? t.completedAt : t.date;
    activeDatesSet.add(d.toISOString().split("T")[0]);
  });

  let currentStreak = 0;
  let checkDate = new Date(now);

  const todayHasActivity = activeDatesSet.has(todayStr);

  if (!todayHasActivity) {
    const yesterday = new Date(now.getTime() - 86400000);
    const yesterdayStr = yesterday.toISOString().split("T")[0];
    if (activeDatesSet.has(yesterdayStr)) {
      checkDate = yesterday;
    }
  }

  while (true) {
    const dStr = checkDate.toISOString().split("T")[0];
    if (activeDatesSet.has(dStr)) {
      currentStreak++;
      checkDate.setDate(checkDate.getDate() - 1);
    } else {
      break;
    }
  }

  return {
    profileName,
    onboardingCompleted,
    earliestSubjectName,
    daysUntilExam,
    todayTasks: todayTasksList,
    overdueTasks: overdueTasksList,
    upcomingTasks: upcomingTasksList,
    todayCompletedCount,
    todayTotalCount,
    todayProgressPercent,
    todayPlannedMinutes,
    todayActualMinutes,
    weeklyPlannedMinutes,
    weeklyActualMinutes,
    currentStreak,
    curriculumReadinessPercent,
    totalTopicsCount,
    completedTopicsCount,
  };
}
