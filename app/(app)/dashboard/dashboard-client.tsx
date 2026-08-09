"use client";

import { useState } from "react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StudyTaskCard } from "@/components/study/study-task-card";
import { AdjustScheduleModal } from "@/components/study/adjust-schedule-modal";
import type { Priority, StudyTask } from "@/types";

interface TopicData {
  id: string;
  name: string;
  confidence: number;
  status: "PENDING" | "WEAK" | "COMPLETED";
}

interface SubjectData {
  id: string;
  name: string;
  examDate: string;
  topics: TopicData[];
}

interface DisplayPlanTask extends StudyTask {
  topicId: string | null;
}

interface DashboardClientProps {
  profileName: string;
  daysUntilExam: number | null;
  earliestSubjectName: string | null;
  initialSubjects: SubjectData[];
  initialTodayPlanTasks: DisplayPlanTask[];
}

export function DashboardClient({
  profileName,
  daysUntilExam,
  earliestSubjectName,
  initialSubjects,
  initialTodayPlanTasks,
}: DashboardClientProps) {
  const [subjects, setSubjects] = useState<SubjectData[]>(initialSubjects);
  const [planTasks, setPlanTasks] = useState<DisplayPlanTask[]>(initialTodayPlanTasks);
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);

  // Fallback to topic derivation if no AI plan tasks exist yet
  const fallbackTasks: DisplayPlanTask[] = subjects.flatMap((subj) =>
    subj.topics.map((t) => {
      let priority: Priority = "medium";
      let duration = "30 min";

      if (t.status === "WEAK" || t.confidence <= 2) {
        priority = "high";
        duration = "45 min";
      } else if (t.confidence >= 4) {
        priority = "review";
        duration = "20 min";
      }

      return {
        id: `topic-task-${t.id}`,
        topicId: t.id,
        title: t.name,
        subject: subj.name,
        subjectIcon: "book",
        duration,
        priority,
        completed: t.status === "COMPLETED",
      };
    })
  );

  const activeDisplayTasks = planTasks.length > 0 ? planTasks : fallbackTasks;

  // Calculate dynamic metrics
  let totalTopics = 0;
  let completedTopics = 0;
  let totalConfidence = 0;

  subjects.forEach((s) => {
    s.topics.forEach((t) => {
      totalTopics++;
      totalConfidence += t.confidence;
      if (t.status === "COMPLETED") completedTopics++;
    });
  });

  const avgConfidence = totalTopics > 0 ? totalConfidence / totalTopics : 0;
  const examReadiness =
    totalTopics > 0
      ? Math.min(
          100,
          Math.round(
            (completedTopics / totalTopics) * 50 + (avgConfidence / 5) * 50
          )
        )
      : 0;

  // Find lowest confidence subject for study insight
  let focusSubject = earliestSubjectName || "your curriculum";
  let lowestAvg = 99;

  subjects.forEach((s) => {
    if (s.topics.length > 0) {
      const sum = s.topics.reduce((acc, t) => acc + t.confidence, 0);
      const avg = sum / s.topics.length;
      if (avg < lowestAvg) {
        lowestAvg = avg;
        focusSubject = s.name;
      }
    }
  });

  // Handle task checkbox toggle with persistence
  const handleTaskToggle = async (task: DisplayPlanTask) => {
    const nextCompleted = !task.completed;

    if (planTasks.length > 0) {
      // Optimistic update for plan tasks
      setPlanTasks((prev) =>
        prev.map((t) => (t.id === task.id ? { ...t, completed: nextCompleted } : t))
      );

      try {
        await fetch("/api/tasks", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: task.id, completed: nextCompleted }),
        });
      } catch (err) {
        console.error("Failed to toggle plan task:", err);
      }
    } else if (task.topicId) {
      // Fallback topic toggle
      const nextStatus = nextCompleted ? "COMPLETED" : "PENDING";
      setSubjects((prevSubjects) =>
        prevSubjects.map((s) => ({
          ...s,
          topics: s.topics.map((t) =>
            t.id === task.topicId ? { ...t, status: nextStatus } : t
          ),
        }))
      );

      try {
        await fetch("/api/topics", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: task.topicId, status: nextStatus }),
        });
      } catch (err) {
        console.error("Failed to toggle topic task:", err);
      }
    }
  };

  return (
    <>
      {/* Hero Section */}
      <section className="mb-xl">
        <h2 className="text-[32px] md:text-display font-bold text-foreground mb-2 tracking-tight">
          Good morning, {profileName}.
        </h2>
        <div className="flex items-center gap-2 text-muted-foreground">
          <span
            className="material-symbols-outlined text-primary text-xl"
            style={{ fontVariationSettings: "'FILL' 1" }}
          >
            event
          </span>
          <p className="text-body-lg">
            {daysUntilExam !== null && daysUntilExam >= 0 ? (
              <>
                You have an exam in{" "}
                <span className="text-foreground font-semibold">
                  {daysUntilExam} {daysUntilExam === 1 ? "day" : "days"}
                </span>{" "}
                ({focusSubject}). Keep it up!
              </>
            ) : (
              <>Add your courses and exam dates to start tracking countdowns.</>
            )}
          </p>
        </div>
      </section>

      {/* Bento Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Today's Study Plan — spans 2 cols */}
        <div className="lg:col-span-2 flex flex-col gap-4">
          <div className="flex justify-between items-center">
            <h3 className="text-headline-md font-bold text-foreground">
              Today&apos;s Study Plan
            </h3>
            <Link
              href="/plan"
              className="text-primary text-label-md hover:underline flex items-center gap-1 font-semibold"
            >
              View All
              <span className="material-symbols-outlined text-sm">
                arrow_forward
              </span>
            </Link>
          </div>

          <Card className="overflow-hidden border-border bg-card">
            {activeDisplayTasks.length === 0 ? (
              <div className="p-8 text-center space-y-3">
                <span className="material-symbols-outlined text-muted-foreground text-4xl">
                  task_alt
                </span>
                <h4 className="text-body-md font-semibold text-foreground">
                  No study tasks scheduled for today
                </h4>
                <p className="text-body-sm text-muted-foreground max-w-sm mx-auto">
                  Generate an AI study plan to automatically schedule personalized daily study sessions.
                </p>
                <Link href="/plan">
                  <Button variant="secondary" size="sm" className="mt-2">
                    Generate AI Plan
                  </Button>
                </Link>
              </div>
            ) : (
              activeDisplayTasks.slice(0, 5).map((task, index) => (
                <StudyTaskCard
                  key={task.id}
                  task={task}
                  isLast={index === Math.min(activeDisplayTasks.length, 5) - 1}
                  onToggle={() => handleTaskToggle(task)}
                />
              ))
            )}
          </Card>
        </div>

        {/* Right Panel */}
        <div className="flex flex-col gap-6">
          {/* Dynamic Study Insights Card */}
          <Card className="p-6 relative overflow-hidden border-border bg-card">
            <div className="absolute -right-12 -top-12 w-32 h-32 bg-primary/20 rounded-full blur-3xl pointer-events-none" />
            <div className="flex items-center gap-3 mb-4">
              <span className="material-symbols-outlined text-primary text-headline-lg">
                auto_awesome
              </span>
              <h3 className="text-[18px] font-semibold text-foreground">
                Study Insights
              </h3>
            </div>
            <p className="text-body-sm text-muted-foreground mb-4 leading-relaxed">
              Based on your topic confidence ratings, dedicating 15 extra minutes to{" "}
              <strong className="text-foreground font-semibold">
                {focusSubject}
              </strong>{" "}
              could improve your projected exam score.
            </p>
            <Button
              variant="secondary"
              className="w-full justify-center"
              onClick={() => setIsScheduleModalOpen(true)}
            >
              <span className="material-symbols-outlined text-lg">edit_calendar</span>
              Adjust Schedule
            </Button>
          </Card>

          {/* Dynamic Exam Readiness Card */}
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
                {examReadiness}%
              </div>
              <div className="text-label-sm text-muted-foreground uppercase tracking-widest font-semibold">
                Curriculum Readiness
              </div>
              <p className="text-label-sm text-muted-foreground mt-1">
                {completedTopics} of {totalTopics} topics completed
              </p>
            </div>
          </Card>
        </div>
      </div>

      {/* Adjust Schedule Modal */}
      <AdjustScheduleModal
        isOpen={isScheduleModalOpen}
        onClose={() => setIsScheduleModalOpen(false)}
      />
    </>
  );
}
