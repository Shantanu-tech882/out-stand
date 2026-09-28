/**
 * lib/services/smart-recommendations.ts
 *
 * Server-side smart recommendations engine.
 * Detects upcoming exams, pending spaced repetition reviews, and low-confidence topics.
 */

import { prisma } from "@/lib/db/prisma";

export interface SmartRecommendation {
  id: string;
  type: "EXAM_WARNING" | "SPACED_REPETITION" | "WEAK_TOPIC" | "STREAK_BUILDER" | "TIME_OPTIMIZATION";
  title: string;
  description: string;
  actionText: string;
  actionHref: string;
  priority: "HIGH" | "MEDIUM" | "LOW";
}

export async function generateSmartRecommendations(userId: string): Promise<SmartRecommendation[]> {
  const recommendations: SmartRecommendation[] = [];
  const now = new Date();

  // 1. Exam Proximity Check
  const upcomingSubjects = await prisma.subject.findMany({
    where: { userId },
    orderBy: { examDate: "asc" },
    include: { topics: true },
  });

  for (const subject of upcomingSubjects) {
    const diffMs = new Date(subject.examDate).getTime() - now.getTime();
    const daysUntil = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

    if (daysUntil <= 14 && daysUntil >= 0) {
      const weakTopics = subject.topics.filter((t) => t.confidence <= 2 || t.status === "WEAK");
      const weakName = weakTopics[0]?.name ? ` (Focus on "${weakTopics[0].name}")` : "";
      recommendations.push({
        id: `exam-${subject.id}`,
        type: "EXAM_WARNING",
        title: `${subject.name} exam in ${daysUntil} day${daysUntil === 1 ? "" : "s"}!`,
        description: `Your ${subject.name} exam is approaching on ${new Date(subject.examDate).toLocaleDateString()}.${weakName}`,
        actionText: "Study Subject",
        actionHref: `/subjects/${subject.id}`,
        priority: daysUntil <= 7 ? "HIGH" : "MEDIUM",
      });
    }
  }

  // 2. Pending Spaced Repetition Reviews
  const pendingReviews = await prisma.topic.count({
    where: {
      subject: { userId },
      nextReviewAt: { lte: now },
    },
  });

  if (pendingReviews > 0) {
    recommendations.push({
      id: "reviews-due",
      type: "SPACED_REPETITION",
      title: `${pendingReviews} Spaced Repetition Review${pendingReviews === 1 ? "" : "s"} Due Today`,
      description: "Reviewing topics at optimal intervals reinforces long-term memory retention.",
      actionText: "Start Reviews",
      actionHref: "/progress",
      priority: "HIGH",
    });
  }

  // 3. Lowest Confidence Topic
  const weakTopics = await prisma.topic.findMany({
    where: {
      subject: { userId },
      confidence: { lte: 2 },
    },
    include: { subject: true },
    take: 1,
  });

  if (weakTopics.length > 0) {
    const weak = weakTopics[0];
    recommendations.push({
      id: `weak-${weak.id}`,
      type: "WEAK_TOPIC",
      title: `Low Confidence Topic: "${weak.name}"`,
      description: `Current confidence level is ${weak.confidence}/5 in ${weak.subject.name}. Target a focused review session.`,
      actionText: "Open AI Tutor",
      actionHref: `/tutor?subjectId=${weak.subjectId}&topicId=${weak.id}`,
      priority: "MEDIUM",
    });
  }

  // Fallback / Streak Recommendation if clean
  if (recommendations.length === 0) {
    recommendations.push({
      id: "streak-maintain",
      type: "STREAK_BUILDER",
      title: "Keep Up Your Daily Momentum!",
      description: "Complete today's planned tasks or launch a Focus Session to increase your streak and earn XP.",
      actionText: "Start Focus Session",
      actionHref: "/focus",
      priority: "LOW",
    });
  }

  return recommendations;
}
