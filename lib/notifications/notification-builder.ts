import { formatAcademicName } from "../utils";
import type { SubscriptionTier } from "@smartstudy/shared";

export interface NotificationSubjectInput {
  id: string;
  name: string;
  examDate: Date | string | null;
  topics: Array<{ status: string }>;
}

export interface NotificationSubscriptionInput {
  tier: SubscriptionTier | string;
  creditsRemaining: number;
  monthlyCredits: number;
  isAdmin?: boolean;
}

export interface UpcomingExamInfo {
  subjectId: string;
  subjectName: string;
  examDate: string;
  daysRemaining: number;
  hoursRemaining: number;
  isToday: boolean;
  countdownLabel: string;
}

export interface StudyProgressInfo {
  totalSubjects: number;
  completedSubjects: number;
  incompleteSubjects: number;
  totalTopics: number;
  completedTopics: number;
  incompleteTopics: number;
  completionPercent: number;
}

export interface NextPlanUpgradeInfo {
  tier: "PRO" | "ULTRA";
  name: string;
  priceInr: number;
  monthlyCredits: number;
  modelName: string;
  href: "/pricing";
}

export interface NotificationSubscriptionInfo {
  currentPlan: SubscriptionTier;
  creditsAvailable: number;
  monthlyCredits: number;
  isLimitReached: boolean;
  isLowCredits: boolean;
  nextPlan: NextPlanUpgradeInfo | null;
}

export type NotificationItemType =
  | "EXAM"
  | "PROGRESS"
  | "CREDITS"
  | "UPGRADE"
  | "TOPUP"
  | "REVIEW";

export type NotificationSeverity = "info" | "warning" | "critical" | "success" | "promo";

export interface NotificationItem {
  id: string;
  fingerprint: string;
  type: NotificationItemType;
  title: string;
  description: string;
  badge: string;
  severity: NotificationSeverity;
  href: string;
}

export interface NotificationCenterPayload {
  upcomingExam: UpcomingExamInfo | null;
  hasPastExamsOnly: boolean;
  progress: StudyProgressInfo;
  subscription: NotificationSubscriptionInfo;
  dueFlashcardsCount: number;
  items: NotificationItem[];
  generatedAt: string;
}

export interface BuildNotificationPayloadInput {
  subjects: NotificationSubjectInput[];
  subscription: NotificationSubscriptionInput;
  dueFlashcardsCount?: number;
  now?: Date;
}

function getStartOfDayUtc(date: Date): Date {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 0, 0, 0, 0)
  );
}

export function formatExamCountdownLabel(params: {
  isToday: boolean;
  daysRemaining: number;
  hoursRemaining: number;
}): string {
  const { isToday, daysRemaining, hoursRemaining } = params;
  if (isToday) {
    return hoursRemaining > 0 ? `Today · ${hoursRemaining}h left` : "Today";
  }
  if (daysRemaining === 0 && hoursRemaining > 0) {
    return `Tomorrow · ${hoursRemaining}h left`;
  }
  if (daysRemaining === 1) {
    return hoursRemaining > 0 ? `1 day, ${hoursRemaining}h left` : "1 day left";
  }
  if (daysRemaining > 1 && daysRemaining < 3 && hoursRemaining > 0) {
    return `${daysRemaining} days, ${hoursRemaining}h left`;
  }
  return `${daysRemaining} days left`;
}

export function getNextPlanUpgrade(tier: SubscriptionTier): NextPlanUpgradeInfo | null {
  if (tier === "FREE") {
    return {
      tier: "PRO",
      name: "Pro Scholar",
      priceInr: 399,
      monthlyCredits: 500,
      modelName: "Advance",
      href: "/pricing",
    };
  }
  if (tier === "PRO") {
    return {
      tier: "ULTRA",
      name: "Ultra Researcher",
      priceInr: 899,
      monthlyCredits: 1000,
      modelName: "Thinking",
      href: "/pricing",
    };
  }
  return null;
}

export function buildNotificationCenterPayload(
  input: BuildNotificationPayloadInput
): NotificationCenterPayload {
  const now = input.now ?? new Date();
  const startOfTodayUtc = getStartOfDayUtc(now);

  // 1. Upcoming Exam (earliest exam >= start of today UTC)
  const subjectsWithDates = input.subjects
    .filter((s) => s.examDate !== null && s.examDate !== undefined)
    .map((s) => ({
      ...s,
      parsedDate: s.examDate instanceof Date ? s.examDate : new Date(s.examDate as string),
    }))
    .filter((s) => !Number.isNaN(s.parsedDate.getTime()))
    .sort((a, b) => a.parsedDate.getTime() - b.parsedDate.getTime());

  const futureOrTodaySubjects = subjectsWithDates.filter(
    (s) => s.parsedDate.getTime() >= startOfTodayUtc.getTime()
  );
  const hasPastExamsOnly = subjectsWithDates.length > 0 && futureOrTodaySubjects.length === 0;

  let upcomingExam: UpcomingExamInfo | null = null;
  if (futureOrTodaySubjects.length > 0) {
    const earliest = futureOrTodaySubjects[0];
    const examDayStart = getStartOfDayUtc(earliest.parsedDate);
    const isToday = examDayStart.getTime() === startOfTodayUtc.getTime();
    const isMidnightUtc =
      earliest.parsedDate.getUTCHours() === 0 &&
      earliest.parsedDate.getUTCMinutes() === 0 &&
      earliest.parsedDate.getUTCSeconds() === 0 &&
      earliest.parsedDate.getUTCMilliseconds() === 0;

    let daysRemaining = 0;
    let hoursRemaining = 0;

    if (isToday) {
      daysRemaining = 0;
      if (!isMidnightUtc && earliest.parsedDate.getTime() > now.getTime()) {
        hoursRemaining = Math.max(
          1,
          Math.ceil((earliest.parsedDate.getTime() - now.getTime()) / (1000 * 60 * 60))
        );
      } else {
        hoursRemaining = 0;
      }
    } else {
      const diffMs = Math.max(0, earliest.parsedDate.getTime() - now.getTime());
      const totalHours = Math.floor(diffMs / (1000 * 60 * 60));
      daysRemaining = Math.floor(totalHours / 24);
      hoursRemaining = totalHours % 24;
    }

    const formattedName = formatAcademicName(earliest.name) || earliest.name;
    const countdownLabel = formatExamCountdownLabel({
      isToday,
      daysRemaining,
      hoursRemaining,
    });

    upcomingExam = {
      subjectId: earliest.id,
      subjectName: formattedName,
      examDate: earliest.parsedDate.toISOString(),
      daysRemaining,
      hoursRemaining,
      isToday,
      countdownLabel,
    };
  }

  // 2. Subject & Topic Completion Progress
  const totalSubjects = input.subjects.length;
  let completedSubjects = 0;
  let totalTopics = 0;
  let completedTopics = 0;

  for (const subject of input.subjects) {
    const topics = Array.isArray(subject.topics) ? subject.topics : [];
    totalTopics += topics.length;
    const subjectCompletedTopics = topics.filter(
      (t) => String(t.status).toUpperCase() === "COMPLETED"
    ).length;
    completedTopics += subjectCompletedTopics;

    if (topics.length >= 1 && subjectCompletedTopics === topics.length) {
      completedSubjects++;
    }
  }

  const incompleteSubjects = totalSubjects - completedSubjects;
  const incompleteTopics = totalTopics - completedTopics;
  const completionPercent =
    totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0;

  const progress: StudyProgressInfo = {
    totalSubjects,
    completedSubjects,
    incompleteSubjects,
    totalTopics,
    completedTopics,
    incompleteTopics,
    completionPercent,
  };

  // 3. Subscription & Credit Status
  const rawTier = String(input.subscription.tier || "FREE").toUpperCase();
  const currentPlan: SubscriptionTier =
    rawTier === "PRO" || rawTier === "ULTRA" ? rawTier : "FREE";
  const creditsAvailable = Math.max(0, input.subscription.creditsRemaining || 0);
  const monthlyCredits = Math.max(0, input.subscription.monthlyCredits || 0);
  const isAdmin = Boolean(input.subscription.isAdmin);

  const isLimitReached = !isAdmin && creditsAvailable <= 0;
  const lowThreshold = monthlyCredits > 0 ? Math.floor(monthlyCredits * 0.2) : 0;
  const isLowCredits = !isAdmin && (creditsAvailable <= 0 || creditsAvailable <= lowThreshold);
  const nextPlan = getNextPlanUpgrade(currentPlan);
  const dueFlashcardsCount = Math.max(0, input.dueFlashcardsCount || 0);

  const subscription: NotificationSubscriptionInfo = {
    currentPlan,
    creditsAvailable,
    monthlyCredits,
    isLimitReached,
    isLowCredits,
    nextPlan,
  };

  // 4. Ordered Notification Items
  const items: NotificationItem[] = [];

  if (upcomingExam) {
    const formattedDate = new Date(upcomingExam.examDate).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      timeZone: "UTC",
    });

    items.push({
      id: "upcoming-exam",
      fingerprint: `exam:${upcomingExam.subjectId}:${upcomingExam.examDate.slice(0, 10)}:${
        upcomingExam.isToday ? "today" : upcomingExam.daysRemaining
      }`,
      type: "EXAM",
      title: `Upcoming Exam: ${upcomingExam.subjectName}`,
      description: `Scheduled for ${formattedDate}`,
      badge: upcomingExam.countdownLabel,
      severity:
        upcomingExam.isToday || upcomingExam.daysRemaining <= 3
          ? "critical"
          : upcomingExam.daysRemaining <= 7
          ? "warning"
          : "info",
      href: `/subjects/${upcomingExam.subjectId}`,
    });
  } else {
    items.push({
      id: "upcoming-exam-none",
      fingerprint: `exam:none:${hasPastExamsOnly ? "past" : "empty"}`,
      type: "EXAM",
      title: hasPastExamsOnly ? "No Upcoming Exams" : "No Exam Scheduled",
      description: hasPastExamsOnly
        ? "Previous exam dates have passed. Add upcoming exam dates to track countdowns."
        : "Set an exam date on a subject to see a live countdown here.",
      badge: "Set Date",
      severity: "info",
      href: "/subjects",
    });
  }

  items.push({
    id: "study-progress",
    fingerprint: `progress:${completedSubjects}/${totalSubjects}:${completedTopics}/${totalTopics}`,
    type: "PROGRESS",
    title: "Coursework Progress",
    description: `Subjects: ${completedSubjects} completed · ${incompleteSubjects} incomplete | Topics: ${completedTopics} completed · ${incompleteTopics} incomplete`,
    badge: `${completionPercent}%`,
    severity: totalSubjects > 0 && incompleteSubjects === 0 ? "success" : "info",
    href: "/subjects",
  });

  if (dueFlashcardsCount > 0) {
    items.push({
      id: "due-flashcards",
      fingerprint: `flashcards:due:${dueFlashcardsCount}`,
      type: "REVIEW",
      title: `${dueFlashcardsCount} Flashcard${dueFlashcardsCount === 1 ? "" : "s"} Due`,
      description: "Spaced repetition cards are ready for active recall review.",
      badge: `${dueFlashcardsCount} due`,
      severity: "info",
      href: "/flashcards",
    });
  }

  if (isLimitReached || isLowCredits) {
    items.push({
      id: "credit-alert",
      fingerprint: `credits:${currentPlan}:${isLimitReached ? "limit" : "low"}:${creditsAvailable}`,
      type: "CREDITS",
      title: isLimitReached ? "AI Credit Limit Reached" : "Low AI Credits",
      description: isLimitReached
        ? "You have 0 AI credits remaining. Top up or upgrade to continue."
        : `${creditsAvailable.toLocaleString()} of ${monthlyCredits.toLocaleString()} monthly credits remaining.`,
      badge: isLimitReached ? "0 left" : `${creditsAvailable} left`,
      severity: isLimitReached ? "critical" : "warning",
      href: "/billing",
    });
  }

  if (nextPlan) {
    items.push({
      id: "upgrade-plan",
      fingerprint: `upgrade:${currentPlan}->${nextPlan.tier}`,
      type: "UPGRADE",
      title: `Upgrade to ${nextPlan.tier === "PRO" ? "Pro" : "Ultra"}`,
      description: `Unlock ${nextPlan.modelName} model & ${nextPlan.monthlyCredits.toLocaleString()} credits/mo for ₹${nextPlan.priceInr}.`,
      badge: nextPlan.tier,
      severity: "promo",
      href: nextPlan.href,
    });
  } else if (currentPlan === "ULTRA" && isLowCredits) {
    items.push({
      id: "topup-credits",
      fingerprint: `topup:ULTRA:${creditsAvailable}`,
      type: "TOPUP",
      title: "Buy Top-Up Credits",
      description: "Add extra credits that never expire across monthly resets.",
      badge: "Top Up",
      severity: "warning",
      href: "/billing",
    });
  }

  return {
    upcomingExam,
    hasPastExamsOnly,
    progress,
    subscription,
    dueFlashcardsCount,
    items,
    generatedAt: now.toISOString(),
  };
}
