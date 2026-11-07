"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StudyTaskCard } from "@/components/study/study-task-card";
import { AdjustScheduleModal } from "@/components/study/adjust-schedule-modal";
import { StartSessionModal } from "@/components/study/start-session-modal";
import { RescheduleTaskModal } from "@/components/study/reschedule-task-modal";
import type { DailyMetricsResult } from "@/lib/daily-metrics";
import type { AdvancedAnalyticsResult } from "@/lib/analytics-engine";
import type { SmartRecommendation } from "@/lib/smart-recommendations";

import type { UserEntitlementStatus } from "@/components/providers/user-data-provider";

interface DashboardClientProps {
  metrics: DailyMetricsResult;
  analytics?: AdvancedAnalyticsResult;
  recommendations?: SmartRecommendation[];
  gamification?: {
    xp: number;
    level: number;
    streakDays: number;
  };
  subscription?: UserEntitlementStatus;
}

export function DashboardClient({
  metrics,
  analytics,
  recommendations = [],
  gamification = { xp: 0, level: 1, streakDays: 1 },
  subscription,
}: DashboardClientProps) {
  const router = useRouter();
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
  const [selectedTaskForSession, setSelectedTaskForSession] = useState<{
    id: string;
    title: string;
    subject: string;
    durationMinutes: number;
  } | null>(null);
  const [selectedTaskForReschedule, setSelectedTaskForReschedule] = useState<{
    id: string;
    title: string;
    subject?: string;
  } | null>(null);

  const handleToggleTask = async (taskId: string, currentCompleted: boolean) => {
    const nextCompleted = !currentCompleted;
    try {
      const res = await fetch("/api/tasks", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: taskId, completed: nextCompleted }),
      });
      if (res.ok) {
        router.refresh();
      }
    } catch (err) {
      console.error("Error toggling task completion:", err);
    }
  };

  const handleQuickRescheduleOverdue = async (taskId: string) => {
    try {
      const res = await fetch("/api/tasks/reschedule", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ taskId, targetDate: "today" }),
      });
      if (res.ok) {
        router.refresh();
      }
    } catch (err) {
      console.error("Error rescheduling overdue task:", err);
    }
  };

  const plannedHours = ((metrics?.todayPlannedMinutes || 0) / 60).toFixed(1);
  const actualHours = ((metrics?.todayActualMinutes || 0) / 60).toFixed(1);

  const reviewsDueTodayCount =
    analytics?.upcomingReviews?.filter((r) => r.daysUntilReview === 0).length || 0;

  return (
    <>
      {/* Hero Header */}
      <section className="mb-6 flex flex-wrap justify-between items-end gap-4">
        <div>
          <h2 className="text-[32px] md:text-display font-bold text-foreground mb-1 tracking-tight">
            Good morning, {metrics.profileName}.
          </h2>
          <div className="flex items-center gap-2 text-muted-foreground text-body-md">
            <span
              className="material-symbols-outlined text-primary text-xl"
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              event
            </span>
            {metrics.daysUntilExam !== null && metrics.daysUntilExam >= 0 ? (
              <span>
                Countdown:{" "}
                <span className="text-foreground font-semibold">
                  {metrics.daysUntilExam} {metrics.daysUntilExam === 1 ? "day" : "days"}
                </span>{" "}
                until {metrics.earliestSubjectName} exam.
              </span>
            ) : (
              <span>Add courses and exam dates to enable countdowns.</span>
            )}
          </div>
        </div>

        {/* Streak & Consistency Badges */}
        <div className="flex items-center gap-3">
          {analytics && (
            <div className="flex items-center gap-3 bg-card border border-border px-4 py-2.5 rounded-xl">
              <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
                <span className="material-symbols-outlined text-2xl">verified</span>
              </div>
              <div>
                <div className="text-headline-sm font-bold text-primary leading-none">
                  {analytics.consistencyScorePercent}%
                </div>
                <div className="text-label-sm text-muted-foreground uppercase tracking-wider mt-0.5">
                  Consistency
                </div>
              </div>
            </div>
          )}

          <div className="flex items-center gap-3 bg-card border border-primary/40 px-4 py-2.5 rounded-xl">
            <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center text-primary font-black">
              L{gamification.level}
            </div>
            <div>
              <div className="text-headline-sm font-bold text-primary leading-none">
                {gamification.xp} XP
              </div>
              <div className="text-label-sm text-muted-foreground uppercase tracking-wider mt-0.5">
                Level {gamification.level}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 bg-card border border-border px-4 py-2.5 rounded-xl">
            <div className="w-10 h-10 rounded-lg bg-warning/10 flex items-center justify-center text-warning">
              <span className="material-symbols-outlined text-2xl">local_fire_department</span>
            </div>
            <div>
              <div className="text-headline-sm font-bold text-foreground leading-none">
                {gamification.streakDays || metrics.currentStreak} {((gamification.streakDays || metrics.currentStreak) === 1 ? "Day" : "Days")}
              </div>
              <div className="text-label-sm text-muted-foreground uppercase tracking-wider mt-0.5">
                Streak
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Quick Action Shortcuts */}
      <section className="mb-6 grid grid-cols-2 md:grid-cols-4 gap-3">
        <Link
          href="/focus"
          className="p-3 bg-card border border-border hover:border-primary/50 rounded-xl flex items-center gap-3 transition-colors group"
        >
          <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center group-hover:scale-105 transition-transform">
            <span className="material-symbols-outlined text-lg">timer</span>
          </div>
          <div>
            <div className="text-label-sm font-bold text-foreground">Focus Mode</div>
            <div className="text-[10px] text-muted-foreground">Pomodoro Timer</div>
          </div>
        </Link>

        <Link
          href="/tutor"
          className="p-3 bg-card border border-border hover:border-primary/50 rounded-xl flex items-center gap-3 transition-colors group"
        >
          <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center group-hover:scale-105 transition-transform">
            <span className="material-symbols-outlined text-lg">psychology</span>
          </div>
          <div>
            <div className="text-label-sm font-bold text-foreground">AI Tutor</div>
            <div className="text-[10px] text-muted-foreground">Interactive Help</div>
          </div>
        </Link>

        <Link
          href="/flashcards"
          className="p-3 bg-card border border-border hover:border-primary/50 rounded-xl flex items-center gap-3 transition-colors group"
        >
          <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center group-hover:scale-105 transition-transform">
            <span className="material-symbols-outlined text-lg">style</span>
          </div>
          <div>
            <div className="text-label-sm font-bold text-foreground">Flashcards</div>
            <div className="text-[10px] text-muted-foreground">SM-2 Spacing</div>
          </div>
        </Link>

        <Link
          href="/quizzes"
          className="p-3 bg-card border border-border hover:border-primary/50 rounded-xl flex items-center gap-3 transition-colors group"
        >
          <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center group-hover:scale-105 transition-transform">
            <span className="material-symbols-outlined text-lg">quiz</span>
          </div>
          <div>
            <div className="text-label-sm font-bold text-foreground">Quizzes</div>
            <div className="text-[10px] text-muted-foreground">Practice Tests</div>
          </div>
        </Link>
      </section>

      {/* AI Usage Overview Widget */}
      {subscription && (
        <section className="mb-6">
          <Card className="p-4 bg-card border-border flex flex-wrap justify-between items-center gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-bold">
                <span className="material-symbols-outlined text-xl">auto_awesome</span>
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="text-label-md font-bold text-foreground">AI Credits Allowance</h4>
                  <span className="text-[10px] bg-primary/10 text-primary px-2 py-0.5 rounded font-bold uppercase">
                    {subscription.tier} Plan
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  {subscription.creditsRemaining} of {subscription.monthlyCredits + subscription.extraCredits} monthly credits available
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-32 bg-surface-1 h-2 rounded-full border border-border overflow-hidden">
                <div
                  className="bg-primary h-full transition-all"
                  style={{
                    width: `${Math.min(
                      100,
                      ((subscription.monthlyCredits + subscription.extraCredits - subscription.creditsRemaining) /
                        (subscription.monthlyCredits + subscription.extraCredits)) *
                        100
                    )}%`,
                  }}
                />
              </div>
              <Link href="/settings">
                <Button size="sm" variant="secondary" className="text-xs">
                  Manage Plan
                </Button>
              </Link>
            </div>
          </Card>
        </section>
      )}

      {/* Smart Recommendations Section */}
      {recommendations.length > 0 && (
        <section className="mb-6">
          <Card className="p-4 bg-card border-primary/30">
            <div className="flex items-center gap-2 mb-3">
              <span className="material-symbols-outlined text-primary text-xl">auto_awesome</span>
              <h3 className="text-label-md font-bold text-foreground">Smart Recommendations</h3>
            </div>

            <div className="space-y-3">
              {recommendations.map((rec) => (
                <div
                  key={rec.id}
                  className="p-3 rounded-xl bg-surface-1 border border-border flex flex-wrap justify-between items-center gap-3"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                      <span className="material-symbols-outlined text-base">
                        {rec.type === "EXAM_WARNING"
                          ? "warning"
                          : rec.type === "SPACED_REPETITION"
                          ? "psychology"
                          : "lightbulb"}
                      </span>
                    </div>
                    <div>
                      <h4 className="text-label-sm font-bold text-foreground">{rec.title}</h4>
                      <p className="text-xs text-muted-foreground">{rec.description}</p>
                    </div>
                  </div>

                  <Link href={rec.actionHref}>
                    <Button size="sm" variant="secondary" className="text-xs gap-1">
                      <span>{rec.actionText}</span>
                      <span className="material-symbols-outlined text-xs">arrow_forward</span>
                    </Button>
                  </Link>
                </div>
              ))}
            </div>
          </Card>
        </section>
      )}

      {/* Spaced Repetition Due Today Alert Banner */}
      {reviewsDueTodayCount > 0 && (
        <Card className="p-4 mb-4 border-primary/40 bg-primary/10 text-foreground flex justify-between items-center gap-3">
          <div className="flex items-center gap-3">
            <span className="material-symbols-outlined text-primary text-2xl">
              history_edu
            </span>
            <div>
              <h4 className="text-label-md font-bold text-foreground">
                {reviewsDueTodayCount}{" "}
                {reviewsDueTodayCount === 1 ? "spaced repetition review" : "spaced repetition reviews"}{" "}
                due today
              </h4>
              <p className="text-body-sm text-muted-foreground">
                Reinforce weak memory traces before forgetting.
              </p>
            </div>
          </div>
          <Link href="/progress">
            <Button size="sm" variant="secondary">
              View Reviews
            </Button>
          </Link>
        </Card>
      )}

      {/* Missed / Overdue Tasks Alert Banner */}
      {metrics.overdueTasks.length > 0 && (
        <Card className="p-4 mb-6 border-warning/40 bg-warning/10 text-foreground flex flex-wrap justify-between items-center gap-3">
          <div className="flex items-center gap-3">
            <span className="material-symbols-outlined text-warning text-2xl">
              warning
            </span>
            <div>
              <h4 className="text-label-md font-bold text-foreground">
                {metrics.overdueTasks.length}{" "}
                {metrics.overdueTasks.length === 1 ? "missed task" : "missed tasks"}{" "}
                from previous days
              </h4>
              <p className="text-body-sm text-muted-foreground">
                &ldquo;{metrics.overdueTasks[0].title}&rdquo; ({metrics.overdueTasks[0].subject})
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                handleQuickRescheduleOverdue(metrics.overdueTasks[0].id)
              }
            >
              Move to Today
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                setSelectedTaskForReschedule({
                  id: metrics.overdueTasks[0].id,
                  title: metrics.overdueTasks[0].title,
                  subject: metrics.overdueTasks[0].subject,
                })
              }
            >
              Reschedule Date
            </Button>
          </div>
        </Card>
      )}

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Today's Study Tasks (Col span 2) */}
        <div className="lg:col-span-2 flex flex-col gap-4">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-3">
              <h3 className="text-headline-md font-bold text-foreground">
                Today&apos;s Study Tasks
              </h3>
              <Badge variant="medium">
                {metrics.todayCompletedCount} of {metrics.todayTotalCount} Done
              </Badge>
            </div>

            <Link
              href="/plan"
              className="text-primary text-label-md hover:underline flex items-center gap-1 font-semibold"
            >
              View Full Week
              <span className="material-symbols-outlined text-sm">
                arrow_forward
              </span>
            </Link>
          </div>

          <Card className="overflow-hidden border-border bg-card">
            {metrics.todayTasks.length === 0 ? (
              <div className="p-10 text-center space-y-3">
                <span className="material-symbols-outlined text-muted-foreground text-4xl">
                  task_alt
                </span>
                <h4 className="text-headline-sm font-bold text-foreground">
                  You&apos;re all caught up for today!
                </h4>
                <p className="text-body-sm text-muted-foreground max-w-sm mx-auto">
                  No tasks scheduled for today. Generate or view your AI study plan to schedule upcoming study sessions.
                </p>
                <Link href="/plan">
                  <Button variant="secondary" size="sm" className="mt-2">
                    Open Weekly Plan
                  </Button>
                </Link>
              </div>
            ) : (
              metrics.todayTasks.map((task, index) => (
                <StudyTaskCard
                  key={task.id}
                  task={{
                    id: task.id,
                    title: task.title,
                    subject: task.subject,
                    subjectIcon: task.subjectIcon,
                    duration: task.duration,
                    priority: task.priority,
                    completed: task.completed,
                  }}
                  isLast={index === metrics.todayTasks.length - 1}
                  onToggle={() => handleToggleTask(task.id, task.completed)}
                  onStartSession={() =>
                    setSelectedTaskForSession({
                      id: task.id,
                      title: task.title,
                      subject: task.subject,
                      durationMinutes: task.durationMinutes,
                    })
                  }
                  onReschedule={() =>
                    setSelectedTaskForReschedule({
                      id: task.id,
                      title: task.title,
                      subject: task.subject,
                    })
                  }
                />
              ))
            )}
          </Card>
        </div>

        {/* Right Metric Cards Column */}
        <div className="flex flex-col gap-6">
          {/* Real Daily Progress & Time Card */}
          <Card className="p-6 border-border bg-card space-y-4">
            <h3 className="text-label-md font-bold text-muted-foreground border-b border-border pb-3">
              Daily Progress & Focus
            </h3>

            <div className="flex justify-between items-end">
              <div>
                <div className="text-display font-bold text-primary">
                  {metrics.todayProgressPercent}%
                </div>
                <div className="text-label-sm text-muted-foreground uppercase tracking-wider font-semibold">
                  Today&apos;s Completion
                </div>
              </div>
              <div className="text-right">
                <div className="text-label-lg font-bold text-foreground">
                  {actualHours}h / {plannedHours}h
                </div>
                <div className="text-label-sm text-muted-foreground uppercase tracking-wider">
                  Studied / Planned
                </div>
              </div>
            </div>

            <div className="w-full h-2 rounded-full bg-surface-2 overflow-hidden">
              <div
                className="h-full bg-primary transition-all duration-500 rounded-full"
                style={{ width: `${metrics.todayProgressPercent}%` }}
              />
            </div>
          </Card>

          {/* Dynamic Curriculum Readiness Card */}
          <Card className="h-48 relative overflow-hidden flex items-center justify-center border-border bg-card">
            <div
              className="absolute inset-0 opacity-20 pointer-events-none"
              style={{
                backgroundImage:
                  "radial-gradient(var(--primary) 1px, transparent 1px)",
                backgroundSize: "20px 20px",
              }}
            />
            <div className="text-center z-10 p-4">
              <div className="text-[38px] font-bold text-primary mb-1">
                {metrics.curriculumReadinessPercent}%
              </div>
              <div className="text-label-sm text-muted-foreground uppercase tracking-widest font-semibold">
                Curriculum Readiness
              </div>
              <p className="text-label-sm text-muted-foreground mt-1">
                {metrics.completedTopicsCount} of {metrics.totalTopicsCount} topics completed
              </p>
            </div>
          </Card>

          {/* Quick Schedule Commitment Adjustment */}
          <Card className="p-5 border-border bg-card flex items-center justify-between">
            <div>
              <h4 className="text-label-md font-bold text-foreground">
                Study Availability
              </h4>
              <p className="text-body-sm text-muted-foreground">
                Adjust daily study hours
              </p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setIsScheduleModalOpen(true)}
            >
              Adjust
            </Button>
          </Card>
        </div>
      </div>

      {/* Start Study Session Modal */}
      <StartSessionModal
        isOpen={Boolean(selectedTaskForSession)}
        onClose={() => setSelectedTaskForSession(null)}
        task={selectedTaskForSession}
        onSessionComplete={() => router.refresh()}
      />

      {/* Reschedule Task Modal */}
      <RescheduleTaskModal
        isOpen={Boolean(selectedTaskForReschedule)}
        onClose={() => setSelectedTaskForReschedule(null)}
        task={selectedTaskForReschedule}
        onRescheduled={() => router.refresh()}
      />

      {/* Adjust Schedule Commitment Modal */}
      <AdjustScheduleModal
        isOpen={isScheduleModalOpen}
        onClose={() => setIsScheduleModalOpen(false)}
        onSaved={() => router.refresh()}
      />
    </>
  );
}
