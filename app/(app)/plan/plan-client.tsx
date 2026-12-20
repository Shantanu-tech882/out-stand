"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AdjustScheduleModal } from "@/components/study/adjust-schedule-modal";
import { RescheduleTaskModal } from "@/components/study/reschedule-task-modal";
import { StartSessionModal } from "@/components/study/start-session-modal";
import { AIModelSelector } from "@/components/study/ai-model-selector";
import { useUserData } from "@/components/providers/user-data-provider";
import { formatAcademicName } from "@/lib/utils";

interface TaskItem {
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
}

interface ActivePlan {
  id: string;
  version: number;
  summary: string | null;
  createdAt: string;
  tasks: TaskItem[];
}

interface SubjectItem {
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

interface PlanClientProps {
  initialPlan: ActivePlan | null;
  subjects: SubjectItem[];
  weekdayMinutes: number;
  weekendMinutes: number;
}

const DAYS_OF_WEEK = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];

const UTC_DAY_KEYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"] as const;

export function getUtcDayBucket(dateStr: string): string {
  const normalized = String(dateStr || "").split("T")[0];
  const parsed = new Date(`${normalized}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) {
    return "MON";
  }
  return UTC_DAY_KEYS[parsed.getUTCDay()];
}

export function PlanClient({
  initialPlan,
  subjects,
  weekdayMinutes,
  weekendMinutes,
}: PlanClientProps) {
  const router = useRouter();
  const { refreshSubscription } = useUserData();
  const [activePlan, setActivePlan] = useState<ActivePlan | null>(initialPlan);
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [isRescheduleOpen, setIsRescheduleOpen] = useState(false);
  const [selectedTaskForReschedule, setSelectedTaskForReschedule] = useState<{
    id: string;
    title: string;
    subject?: string;
  } | null>(null);
  const [selectedTaskForSession, setSelectedTaskForSession] = useState<{
    id: string;
    title: string;
    subject: string;
    durationMinutes: number;
  } | null>(null);
  const [isAdjustScheduleOpen, setIsAdjustScheduleOpen] = useState(false);

  // Group tasks by UTC weekday so /plan matches /dashboard and /api/tasks in all timezones
  const groupedTasks: Record<string, TaskItem[]> = {
    MON: [],
    TUE: [],
    WED: [],
    THU: [],
    FRI: [],
    SAT: [],
    SUN: [],
  };

  if (activePlan?.tasks) {
    activePlan.tasks.forEach((task) => {
      const dayName = getUtcDayBucket(task.date);
      if (groupedTasks[dayName]) {
        groupedTasks[dayName].push(task);
      }
    });
  }

  // Calculate total weekly planned time
  const totalPlannedMinutes =
    activePlan?.tasks.reduce(
      (acc, t) => acc + (t.completed ? 0 : t.durationMinutes),
      0
    ) || 0;

  const plannedHours = Math.floor(totalPlannedMinutes / 60);
  const plannedMins = totalPlannedMinutes % 60;

  const [modelId, setModelId] = useState("fast");

  // Trigger AI Plan Generation / Regeneration
  const handleGeneratePlan = async () => {
    setGenerating(true);
    setGenError(null);

    try {
      const res = await fetch("/api/ai/generate-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ modelId }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          data.error || "Failed to generate AI study plan."
        );
      }

      if (data.plan) {
        const formattedPlan = {
          ...data.plan,
          tasks: (data.plan.tasks || []).map((t: any) => ({
            ...t,
            date:
              typeof t.date === "string"
                ? t.date.split("T")[0]
                : new Date(t.date).toISOString().split("T")[0],
            subjectName: t.subjectName || "General Study",
            title: t.title || "Study Session",
            durationMinutes: t.durationMinutes || 30,
            completed: Boolean(t.completed),
          })),
        };
        setActivePlan(formattedPlan);
        refreshSubscription();
        router.refresh();
      }
    } catch (err: unknown) {
      console.error(err);
      const rawMsg = err instanceof Error ? err.message : "";
      const isInternal = /(?:prisma|postgres|supabase|upstash|redis|firebase|gemini|anthropic|claude|nvidia|openai|api[ _-]?key|database|timeout|fetch)/i.test(
        rawMsg
      );
      setGenError(
        rawMsg && !isInternal
          ? rawMsg
          : "Something went wrong while processing your request. Please try again."
      );
    } finally {
      setGenerating(false);
    }
  };

  // Toggle task completion status
  const handleToggleTask = async (taskId: string, currentCompleted: boolean) => {
    const nextCompleted = !currentCompleted;

    // Optimistic update
    if (activePlan) {
      setActivePlan({
        ...activePlan,
        tasks: activePlan.tasks.map((t) =>
          t.id === taskId ? { ...t, completed: nextCompleted } : t
        ),
      });
    }

    try {
      const res = await fetch("/api/tasks", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: taskId, completed: nextCompleted }),
      });

      if (!res.ok) {
        setActivePlan(initialPlan);
      } else {
        router.refresh();
      }
    } catch (err) {
      console.error(err);
      setActivePlan(initialPlan);
    }
  };

  return (
    <>
      <PageHeader title="Weekly Study Plan">
        <Button
          variant="secondary"
          onClick={handleGeneratePlan}
          disabled={generating}
        >
          <span
            className={`material-symbols-outlined text-[18px] ${generating ? "animate-spin" : ""
              }`}
          >
            {generating ? "sync" : "auto_awesome"}
          </span>
          {generating
            ? "Generating AI Plan..."
            : activePlan
              ? "Regenerate AI Plan"
              : "Generate AI Plan"}
        </Button>
        <Button onClick={() => setIsRescheduleOpen(true)}>
          <span className="material-symbols-outlined text-[18px]">
            edit_calendar
          </span>
          Reschedule Commitment
        </Button>
      </PageHeader>

      {/* AI Model Configuration Bar */}
      <Card className="p-3.5 mb-6 bg-card border-border/80 flex flex-wrap items-center justify-between gap-4">
        <div className="flex-1 min-w-0 w-full sm:min-w-[260px]">
          <AIModelSelector
            selectedModelId={modelId}
            onModelChange={setModelId}
          />
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="primary"
            onClick={handleGeneratePlan}
            disabled={generating}
            className="gap-1.5"
          >
            <span
              className={`material-symbols-outlined text-[16px] ${generating ? "animate-spin" : ""
                }`}
            >
              {generating ? "sync" : "auto_awesome"}
            </span>
            <span>{generating ? "Generating..." : "Generate with Model"}</span>
          </Button>
        </div>
      </Card>

      {/* Plan Strategy Summary or Error Notification */}
      {genError && (
        <Card className="p-4 mb-6 border-destructive/30 bg-destructive-container/20 text-destructive text-body-sm flex flex-wrap justify-between items-center gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="material-symbols-outlined text-lg shrink-0">warning</span>
            <span className="break-words">{genError}</span>
          </div>
          <button
            onClick={() => setGenError(null)}
            className="text-xs underline hover:no-underline shrink-0"
          >
            Dismiss
          </button>
        </Card>
      )}

      {activePlan?.summary && (
        <Card className="p-4 mb-6 border-primary/30 bg-primary-muted/20 text-body-sm flex items-start gap-3">
          <span className="material-symbols-outlined text-primary text-xl mt-0.5 shrink-0">
            auto_awesome
          </span>
          <div>
            <span className="font-bold text-foreground block mb-0.5">
              AI Strategy Summary:
            </span>
            <p className="text-muted-foreground">{activePlan.summary}</p>
          </div>
        </Card>
      )}

      <p className="text-body-md text-muted-foreground flex items-center mb-xl -mt-sm">
        <span className="material-symbols-outlined text-[18px] mr-1 text-primary">
          schedule
        </span>
        {plannedHours}h {plannedMins}m remaining study time planned across{" "}
        {subjects.length} {subjects.length === 1 ? "subject" : "subjects"}. (Target:{" "}
        {weekdayMinutes}m weekdays, {weekendMinutes}m weekends).
      </p>

      {/* Main Study Plan Board */}
      {!activePlan || activePlan.tasks.length === 0 ? (
        <Card className="p-12 text-center space-y-4 max-w-lg mx-auto border-border bg-card">
          <div className="w-16 h-16 rounded-full bg-primary-muted flex items-center justify-center mx-auto text-primary mb-2">
            <span className="material-symbols-outlined text-4xl">
              auto_awesome
            </span>
          </div>
          <h3 className="text-headline-md font-bold text-foreground">
            No active AI Study Plan
          </h3>
          <p className="text-body-sm text-muted-foreground leading-relaxed">
            Generate an optimized, personalized study schedule derived from your subject exam dates, topic confidence levels, and study availability.
          </p>
          <div className="pt-2 flex justify-center gap-3">
            {subjects.length === 0 ? (
              <Link href="/subjects">
                <Button>Add Subjects First</Button>
              </Link>
            ) : (
              <Button onClick={handleGeneratePlan} disabled={generating}>
                <span className="material-symbols-outlined text-lg">
                  auto_awesome
                </span>
                {generating ? "Generating AI Plan..." : "Generate AI Study Plan"}
              </Button>
            )}
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-lg">
          {DAYS_OF_WEEK.map((day) => {
            const dayTasks = groupedTasks[day] || [];

            return (
              <div key={day} className="flex flex-col gap-md">
                <div className="flex justify-between items-center border-b border-border pb-2 mb-1">
                  <h3 className="text-label-md font-bold text-foreground">
                    {day}
                  </h3>
                  <span className="text-body-sm text-muted-foreground font-semibold">
                    {dayTasks.length} {dayTasks.length === 1 ? "task" : "tasks"}
                  </span>
                </div>

                {dayTasks.length === 0 ? (
                  <Card className="p-md border-dashed border-2 flex flex-col items-center justify-center text-center py-8 border-border bg-card/40">
                    <span className="material-symbols-outlined text-muted-foreground/60 text-[36px] mb-1">
                      self_improvement
                    </span>
                    <h4 className="text-body-md font-semibold text-muted-foreground">
                      Rest & Review
                    </h4>
                  </Card>
                ) : (
                  dayTasks.map((task) => (
                    <Card
                      key={task.id}
                      className={`p-md transition-all hover:border-primary duration-200 group relative overflow-hidden border-border bg-card ${task.completed ? "opacity-60" : ""
                        }`}
                    >
                      <div className="flex justify-between items-start mb-2 gap-2">
                        <span className="text-label-sm px-2 py-0.5 rounded bg-accent text-foreground font-medium border border-border">
                          {formatAcademicName(task.subjectName || "General Study")}
                        </span>
                        <div className="flex items-center gap-2">
                          <Badge
                            variant={
                              task.completed
                                ? "success"
                                : task.priority === "HIGH"
                                  ? "high"
                                  : task.priority === "REVIEW"
                                    ? "review"
                                    : "medium"
                            }
                          >
                            {task.completed
                              ? "Done"
                              : task.priority}
                          </Badge>
                          <button
                            onClick={() =>
                              handleToggleTask(task.id, task.completed)
                            }
                            className="text-muted-foreground hover:text-primary transition-colors"
                            aria-label={`Mark ${task.title} as ${task.completed ? "incomplete" : "complete"
                              }`}
                          >
                            <span
                              className={`material-symbols-outlined text-[20px] ${task.completed
                                  ? "text-primary"
                                  : "text-muted-foreground"
                                }`}
                              style={{
                                fontVariationSettings: task.completed
                                  ? "'FILL' 1"
                                  : undefined,
                              }}
                            >
                              {task.completed
                                ? "check_circle"
                                : "radio_button_unchecked"}
                            </span>
                          </button>
                        </div>
                      </div>

                      <h4
                        className={`text-body-md font-semibold mb-1 ${task.completed
                            ? "text-muted-foreground line-through decoration-border"
                            : "text-foreground"
                          }`}
                      >
                        {formatAcademicName(task.title)}
                      </h4>

                      <div className="flex items-center justify-between text-body-sm text-muted-foreground mt-2">
                        <span className="flex items-center">
                          <span className="material-symbols-outlined text-[16px] mr-1">
                            timer
                          </span>
                          {task.durationMinutes} min
                        </span>
                        <div className="flex gap-2">
                          {!task.completed && (
                            <Link
                              href={`/focus?taskId=${task.id}`}
                              className="text-xs text-primary hover:underline font-semibold bg-primary/10 hover:bg-primary/20 px-2 py-0.5 rounded inline-flex items-center gap-1"
                            >
                              <span className="material-symbols-outlined text-[13px]">
                                play_arrow
                              </span>
                              Start
                            </Link>
                          )}
                          <button
                            onClick={() =>
                              setSelectedTaskForReschedule({
                                id: task.id,
                                title: task.title || "Study Session",
                                subject: task.subjectName || "General Study",
                              })
                            }
                            className="text-xs text-muted-foreground hover:text-foreground font-medium px-1.5 py-0.5 rounded hover:bg-accent"
                          >
                            Move
                          </button>
                        </div>
                      </div>

                      {task.reason && (
                        <p className="text-xs text-muted-foreground/80 mt-2 pt-2 border-t border-border/40 italic">
                          &ldquo;{task.reason}&rdquo;
                        </p>
                      )}
                    </Card>
                  ))
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Adjust Schedule Commitment Modal */}
      <AdjustScheduleModal
        isOpen={isRescheduleOpen}
        onClose={() => setIsRescheduleOpen(false)}
        onSaved={() => router.refresh()}
      />

      {/* Quick Reschedule Task Modal */}
      <RescheduleTaskModal
        isOpen={Boolean(selectedTaskForReschedule)}
        onClose={() => setSelectedTaskForReschedule(null)}
        task={selectedTaskForReschedule}
        onRescheduled={() => router.refresh()}
      />

      {/* Start Study Session Modal */}
      <StartSessionModal
        isOpen={Boolean(selectedTaskForSession)}
        onClose={() => setSelectedTaskForSession(null)}
        task={selectedTaskForSession}
        onSessionComplete={() => router.refresh()}
      />
    </>
  );
}
