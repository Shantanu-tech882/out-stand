/**
 * lib/services/analytics-engine.ts
 *
 * Server-side advanced analytics engine.
 * Computes study streaks, consistency scores, 7/30-day trends, mastery scores,
 * weak topic diagnostics, and upcoming spaced repetition reviews.
 */

import { prisma } from "@/lib/db/prisma";
import { calculateDailyMetrics, type DailyMetricsResult } from "@/lib/services/daily-metrics";
import {
  getRequestSubjectsWithTopics,
  type RequestSubjectWithTopics,
} from "@/lib/services/request-cache";
import {
  buildActiveSubjectTaskIndex,
  isStudyTaskLinkedToActiveSubject,
} from "@/lib/study/study-task-cleanup";

export interface AnalyticsTrendPoint {
  date: string;
  dayLabel: string;
  plannedMinutes: number;
  actualMinutes: number;
}

export interface SubjectAnalytics {
  id: string;
  name: string;
  totalTopics: number;
  completedTopics: number;
  completionPercent: number;
  actualMinutes: number;
  plannedMinutes: number;
  masteryScorePercent: number;
  insufficientData: boolean;
  weakTopicsCount: number;
}

export interface WeakTopicDiagnostic {
  topicId: string;
  topicName: string;
  subjectName: string;
  confidence: number;
  reviewStage: number;
  reason: string;
  suggestedAction: string;
}

export interface UpcomingReviewItem {
  topicId: string;
  topicName: string;
  subjectName: string;
  reviewStage: number;
  nextReviewAt: string;
  daysUntilReview: number;
}

export interface AdvancedAnalyticsResult {
  currentStreak: number;
  consistencyScorePercent: number;
  weeklyActualMinutes: number;
  weeklyPlannedMinutes: number;
  monthlyActualMinutes: number;
  monthlyPlannedMinutes: number;
  trends7Days: AnalyticsTrendPoint[];
  trends30Days: AnalyticsTrendPoint[];
  subjectAnalytics: SubjectAnalytics[];
  weakTopics: WeakTopicDiagnostic[];
  upcomingReviews: UpcomingReviewItem[];
}

export async function calculateAdvancedAnalytics(
  userId: string,
  existingBasicMetrics?: DailyMetricsResult,
  preloadedSubjects?: RequestSubjectWithTopics[]
): Promise<AdvancedAnalyticsResult> {
  const now = new Date();
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 86400000);

  // Share a single per-request subject query across daily metrics and analytics
  const subjectsPromise = preloadedSubjects
    ? Promise.resolve(preloadedSubjects)
    : getRequestSubjectsWithTopics(userId);
  const basicMetricsPromise: Promise<DailyMetricsResult> = existingBasicMetrics
    ? Promise.resolve(existingBasicMetrics)
    : subjectsPromise.then((subs) =>
        calculateDailyMetrics(userId, { preloadedSubjects: subs })
      );
  const tasks30DaysPromise = prisma.studyTask.findMany({
    where: {
      plan: { userId },
      date: { gte: thirtyDaysAgo },
    },
    select: {
      id: true,
      subjectId: true,
      topicId: true,
      subjectName: true,
      date: true,
      durationMinutes: true,
      actualMinutes: true,
      completed: true,
      completedAt: true,
    },
  });

  const [basicMetrics, subjects, rawTasks30Days] = await Promise.all([
    basicMetricsPromise,
    subjectsPromise,
    tasks30DaysPromise,
  ]);

  const activeSubjectIndex = buildActiveSubjectTaskIndex(subjects);
  const tasks30Days = rawTasks30Days.filter((t) =>
    isStudyTaskLinkedToActiveSubject(t, activeSubjectIndex)
  );

  const todayStr = now.toISOString().split("T")[0];

  // Calculate consistency score (last 30 days)
  const scheduledCount30 = tasks30Days.length;
  const completedCount30 = tasks30Days.filter((t) => t.completed).length;
  const consistencyScorePercent =
    scheduledCount30 > 0
      ? Math.min(100, Math.round((completedCount30 / scheduledCount30) * 100))
      : 0;

  // 3. Build 7-day and 30-day trend maps
  const map7 = new Map<string, { planned: number; actual: number }>();
  const map30 = new Map<string, { planned: number; actual: number }>();

  // Pre-fill 30 days
  for (let i = 29; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 86400000);
    const dStr = d.toISOString().split("T")[0];
    map30.set(dStr, { planned: 0, actual: 0 });
    if (i < 7) {
      map7.set(dStr, { planned: 0, actual: 0 });
    }
  }

  let monthlyPlannedMinutes = 0;
  let monthlyActualMinutes = 0;

  tasks30Days.forEach((t) => {
    const dStr = t.date.toISOString().split("T")[0];
    monthlyPlannedMinutes += t.durationMinutes;
    const actMins = t.completed ? t.actualMinutes || t.durationMinutes : 0;
    monthlyActualMinutes += actMins;

    if (map30.has(dStr)) {
      const entry = map30.get(dStr)!;
      entry.planned += t.durationMinutes;
      entry.actual += actMins;
    }

    if (map7.has(dStr)) {
      const entry = map7.get(dStr)!;
      entry.planned += t.durationMinutes;
      entry.actual += actMins;
    }
  });

  const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  const trends7Days: AnalyticsTrendPoint[] = Array.from(map7.entries()).map(
    ([date, val]) => {
      const d = new Date(date + "T00:00:00.000Z");
      return {
        date,
        dayLabel: DAY_NAMES[d.getUTCDay()],
        plannedMinutes: val.planned,
        actualMinutes: val.actual,
      };
    }
  );

  const trends30Days: AnalyticsTrendPoint[] = Array.from(map30.entries()).map(
    ([date, val]) => {
      const d = new Date(date + "T00:00:00.000Z");
      return {
        date,
        dayLabel: `${d.getUTCMonth() + 1}/${d.getUTCDate()}`,
        plannedMinutes: val.planned,
        actualMinutes: val.actual,
      };
    }
  );

  // 4. Calculate Subject Performance & Transparent Mastery
  const subjectAnalytics: SubjectAnalytics[] = subjects.map((s) => {
    const totalTopics = s.topics.length;
    const completedTopics = s.topics.filter((t) => t.status === "COMPLETED").length;
    const completionPercent =
      totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0;

    const subjectTasks = tasks30Days.filter((t) => t.subjectId === s.id);
    const plannedMinutes = subjectTasks.reduce((acc, t) => acc + t.durationMinutes, 0);
    const actualMinutes = subjectTasks.reduce(
      (acc, t) => acc + (t.completed ? t.actualMinutes || t.durationMinutes : 0),
      0
    );

    const completedSubjectTasksCount = subjectTasks.filter((t) => t.completed).length;
    const insufficientData = totalTopics === 0 || completedSubjectTasksCount === 0;

    let masteryScorePercent = 0;
    if (!insufficientData) {
      const totalConfidence = s.topics.reduce((acc, t) => acc + t.confidence, 0);
      const avgConfidence = totalTopics > 0 ? totalConfidence / totalTopics : 0;

      const totalReviewStage = s.topics.reduce((acc, t) => acc + (t.reviewStage || 0), 0);
      const avgReviewStage = totalTopics > 0 ? totalReviewStage / totalTopics : 0;

      const confidenceFactor = (avgConfidence / 5) * 40;
      const completionFactor = (completedTopics / totalTopics) * 40;
      const reviewFactor = (avgReviewStage / 4) * 20;

      masteryScorePercent = Math.min(
        100,
        Math.round(confidenceFactor + completionFactor + reviewFactor)
      );
    }

    const weakTopicsCount = s.topics.filter(
      (t) => t.status === "WEAK" || t.confidence <= 2
    ).length;

    return {
      id: s.id,
      name: s.name,
      totalTopics,
      completedTopics,
      completionPercent,
      actualMinutes,
      plannedMinutes,
      masteryScorePercent,
      insufficientData,
      weakTopicsCount,
    };
  });

  // 5. Weak Topics Diagnostics
  const weakTopics: WeakTopicDiagnostic[] = [];
  subjects.forEach((s) => {
    s.topics.forEach((t) => {
      if (t.status === "WEAK" || t.confidence <= 2) {
        const topicTasks = tasks30Days.filter((tk) => tk.topicId === t.id);
        const topicCompletedCount = topicTasks.filter((tk) => tk.completed).length;

        let reason = `Self-rated confidence ${t.confidence}/5`;
        if (t.status === "WEAK") {
          reason += " · Flagged as weak focus area";
        }
        if (topicTasks.length > 0 && topicCompletedCount === 0) {
          reason += " · Scheduled tasks incomplete";
        }

        weakTopics.push({
          topicId: t.id,
          topicName: t.name,
          subjectName: s.name,
          confidence: t.confidence,
          reviewStage: t.reviewStage || 0,
          reason,
          suggestedAction: "Schedule a 30-min focused study session or spaced repetition review.",
        });
      }
    });
  });

  // 6. Upcoming Spaced Repetition Reviews
  const upcomingReviews: UpcomingReviewItem[] = [];
  subjects.forEach((s) => {
    s.topics.forEach((t) => {
      if (t.nextReviewAt && (t.reviewStage || 0) < 5) {
        const reviewDateStr = t.nextReviewAt.toISOString().split("T")[0];
        const diffMs = new Date(reviewDateStr + "T00:00:00.000Z").getTime() - new Date(todayStr + "T00:00:00.000Z").getTime();
        const daysUntilReview = Math.max(0, Math.ceil(diffMs / 86400000));

        upcomingReviews.push({
          topicId: t.id,
          topicName: t.name,
          subjectName: s.name,
          reviewStage: t.reviewStage || 1,
          nextReviewAt: reviewDateStr,
          daysUntilReview,
        });
      }
    });
  });

  // Sort upcoming reviews by target date
  upcomingReviews.sort((a, b) => a.daysUntilReview - b.daysUntilReview);

  return {
    currentStreak: basicMetrics.currentStreak,
    consistencyScorePercent,
    weeklyActualMinutes: basicMetrics.weeklyActualMinutes,
    weeklyPlannedMinutes: basicMetrics.weeklyPlannedMinutes,
    monthlyActualMinutes,
    monthlyPlannedMinutes,
    trends7Days,
    trends30Days,
    subjectAnalytics,
    weakTopics,
    upcomingReviews,
  };
}
