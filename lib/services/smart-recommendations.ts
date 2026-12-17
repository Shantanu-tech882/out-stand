/**
 * lib/services/smart-recommendations.ts
 *
 * Server-side smart recommendations engine.
 * Detects upcoming exams, pending spaced repetition reviews, and low-confidence topics.
 */

import { prisma } from "@/lib/db/prisma";
import { formatAcademicName } from "@/lib/utils";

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

  // Parallelize database queries for exam proximity, pending reviews, and weak topics
  const [upcomingSubjects, pendingReviews, weakTopics] = await Promise.all([
    prisma.subject.findMany({
      where: { userId },
      orderBy: { examDate: "asc" },
      include: { topics: true },
    }),
    prisma.topic.count({
      where: {
        subject: { userId },
        nextReviewAt: { lte: now },
      },
    }),
    prisma.topic.findMany({
      where: {
        subject: { userId },
        confidence: { lte: 2 },
      },
      include: { subject: true },
      take: 1,
    }),
  ]);

  // 1. Exam Proximity Check
  for (const subject of upcomingSubjects) {
    const diffMs = new Date(subject.examDate).getTime() - now.getTime();
    const daysUntil = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

    if (daysUntil <= 14 && daysUntil >= 0) {
      const formattedSubject = formatAcademicName(subject.name);
      const weakTopicsInSubject = subject.topics.filter((t) => t.confidence <= 2 || t.status === "WEAK");
      const formattedDate = new Date(subject.examDate).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });

      let description = `Your ${formattedSubject} exam is approaching on ${formattedDate}.`;
      if (weakTopicsInSubject.length > 0 && weakTopicsInSubject[0]?.name) {
        const weakName = formatAcademicName(weakTopicsInSubject[0].name);
        description = `Your ${formattedSubject} exam is approaching on ${formattedDate} — focus on "${weakName}".`;
      }

      recommendations.push({
        id: `exam-${subject.id}`,
        type: "EXAM_WARNING",
        title: `${formattedSubject} exam in ${daysUntil} day${daysUntil === 1 ? "" : "s"}!`,
        description,
        actionText: "Study Subject",
        actionHref: `/subjects/${subject.id}`,
        priority: daysUntil <= 7 ? "HIGH" : "MEDIUM",
      });
    }
  }

  // 2. Pending Spaced Repetition Reviews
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
  if (weakTopics.length > 0) {
    const weak = weakTopics[0];
    const formattedTopic = formatAcademicName(weak.name);
    const formattedSubject = formatAcademicName(weak.subject.name);
    recommendations.push({
      id: `weak-${weak.id}`,
      type: "WEAK_TOPIC",
      title: `Low Confidence Topic: "${formattedTopic}"`,
      description: `Current confidence level is ${weak.confidence}/5 in ${formattedSubject}. Target a focused review session.`,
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
      description: "Complete today's planned tasks or launch a Focus Session to build daily study momentum and exam readiness.",
      actionText: "Start Focus Session",
      actionHref: "/focus",
      priority: "LOW",
    });
  }

  return recommendations;
}
