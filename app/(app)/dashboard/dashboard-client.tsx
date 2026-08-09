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

interface DashboardClientProps {
  metrics: DailyMetricsResult;
  analytics?: AdvancedAnalyticsResult;
}

export function DashboardClient({ metrics, analytics }: DashboardClientProps) {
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

  const plannedHours = (metrics.todayPlannedMinutes / 60).toFixed(1);
  const actualHours = (metrics.todayActualMinutes / 60).toFixed(1);

  const reviewsDueTodayCount = analytics?.upcomingReviews.filter(
    (r) => r.daysUntilReview === 0
  ).length || 0;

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

          <div className="flex items-center gap-3 bg-card border border-border px-4 py-2.5 rounded-xl">
            <div className="w-10 h-10 rounded-lg bg-warning/10 flex items-center justify-center text-warning">
              <span className="material-symbols-outlined text-2xl">local_fire_department</span>
            </div>
            <div>
              <div className="text-headline-sm font-bold text-foreground leading-none">
                {metrics.currentStreak} {metrics.currentStreak === 1 ? "Day" : "Days"}
              </div>
              <div className="text-label-sm text-muted-foreground uppercase tracking-wider mt-0.5">
                Study Streak
              </div>
            </div>
          </div>
        </div>
      </section>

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
