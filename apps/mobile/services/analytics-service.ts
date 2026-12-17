import { apiClient } from "../lib/api/client";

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

export interface Analytics {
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

export const analyticsService = {
  async getAnalytics(): Promise<Analytics> {
    const response = await apiClient.get<Analytics>("/api/analytics");

    if (!response) {
      throw new Error("Failed to fetch analytics");
    }

    return response;
  },
};
