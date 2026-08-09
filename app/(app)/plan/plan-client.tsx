"use client";

import { useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { AdjustScheduleModal } from "@/components/study/adjust-schedule-modal";
import { Phase3Modal } from "@/components/study/phase3-modal";

interface TopicItem {
  id: string;
  name: string;
  confidence: number;
  status: "PENDING" | "WEAK" | "COMPLETED";
}

interface SubjectItem {
  id: string;
  name: string;
  examDate: string;
  topics: TopicItem[];
}

interface PlanClientProps {
  subjects: SubjectItem[];
  weekdayMinutes: number;
  weekendMinutes: number;
}

const DAYS_OF_WEEK = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];

export function PlanClient({
  subjects: initialSubjects,
  weekdayMinutes,
  weekendMinutes,
}: PlanClientProps) {
  const [subjects, setSubjects] = useState<SubjectItem[]>(initialSubjects);
  const [isRescheduleOpen, setIsRescheduleOpen] = useState(false);
  const [isPhase3NoticeOpen, setIsPhase3NoticeOpen] = useState(false);

  // Flatten all topics and assign to days
  const allTopics: Array<{
    id: string;
    name: string;
    subjectName: string;
    confidence: number;
    status: "PENDING" | "WEAK" | "COMPLETED";
    assignedDay: string;
    durationMinutes: number;
  }> = [];

  subjects.forEach((subj) => {
    subj.topics.forEach((t, index) => {
      const dayIndex = index % 7;
      allTopics.push({
        id: t.id,
        name: t.name,
        subjectName: subj.name,
        confidence: t.confidence,
        status: t.status,
        assignedDay: DAYS_OF_WEEK[dayIndex],
        durationMinutes: t.confidence <= 2 ? 45 : 30,
      });
    });
  });

  // Calculate total weekly planned time
  const totalPlannedMinutes = allTopics.reduce(
    (acc, t) => acc + (t.status === "COMPLETED" ? 0 : t.durationMinutes),
    0
  );
  const plannedHours = Math.floor(totalPlannedMinutes / 60);
  const plannedMins = totalPlannedMinutes % 60;

  // Handle task completion toggle
  const handleToggleTask = async (topicId: string, currentStatus: string) => {
    const nextStatus = currentStatus === "COMPLETED" ? "PENDING" : "COMPLETED";

    // Optimistic update
    setSubjects((prev) =>
      prev.map((s) => ({
        ...s,
        topics: s.topics.map((t) =>
          t.id === topicId ? { ...t, status: nextStatus } : t
        ),
      }))
    );

    try {
      const res = await fetch("/api/topics", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: topicId, status: nextStatus }),
      });

      if (!res.ok) {
        setSubjects(initialSubjects);
      }
    } catch (err) {
      console.error(err);
      setSubjects(initialSubjects);
    }
  };

  return (
    <>
      <PageHeader title="Weekly Study Plan">
        <Button variant="secondary" onClick={() => setIsPhase3NoticeOpen(true)}>
          <span className="material-symbols-outlined text-[18px]">
            autorenew
          </span>
          Regenerate Plan
        </Button>
        <Button onClick={() => setIsRescheduleOpen(true)}>
          <span className="material-symbols-outlined text-[18px]">
            edit_calendar
          </span>
          Reschedule
        </Button>
      </PageHeader>

      <p className="text-body-md text-muted-foreground flex items-center mb-xl -mt-lg">
        <span className="material-symbols-outlined text-[18px] mr-1 text-primary">
          schedule
        </span>
        {plannedHours}h {plannedMins}m remaining study time planned across{" "}
        {subjects.length} {subjects.length === 1 ? "subject" : "subjects"}. (Target:{" "}
        {weekdayMinutes}m weekdays, {weekendMinutes}m weekends).
      </p>

      {allTopics.length === 0 ? (
        <Card className="p-12 text-center space-y-4 max-w-lg mx-auto border-border bg-card">
          <div className="w-16 h-16 rounded-full bg-primary-muted flex items-center justify-center mx-auto text-primary mb-2">
            <span className="material-symbols-outlined text-4xl">
              calendar_today
            </span>
          </div>
          <h3 className="text-headline-md font-bold text-foreground">
            No study sessions planned yet
          </h3>
          <p className="text-body-sm text-muted-foreground leading-relaxed">
            Add syllabus topics to your active subjects to populate your weekly study schedule.
          </p>
          <Link href="/subjects">
            <Button className="mt-2">Go to Subjects</Button>
          </Link>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-4 gap-lg">
          {DAYS_OF_WEEK.map((day) => {
            const dayTasks = allTopics.filter((t) => t.assignedDay === day);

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
                      className={`p-md transition-all hover:border-primary duration-200 group relative overflow-hidden border-border bg-card ${
                        task.status === "COMPLETED" ? "opacity-60" : ""
                      }`}
                    >
                      <div className="flex justify-between items-start mb-2 gap-2">
                        <span className="text-label-sm px-2 py-0.5 rounded bg-accent text-foreground font-medium border border-border">
                          {task.subjectName}
                        </span>
                        <button
                          onClick={() => handleToggleTask(task.id, task.status)}
                          className="text-muted-foreground hover:text-primary transition-colors"
                          aria-label={`Mark ${task.name} as ${
                            task.status === "COMPLETED"
                              ? "incomplete"
                              : "complete"
                          }`}
                        >
                          <span
                            className={`material-symbols-outlined text-[20px] ${
                              task.status === "COMPLETED"
                                ? "text-primary"
                                : "text-muted-foreground"
                            }`}
                            style={{
                              fontVariationSettings:
                                task.status === "COMPLETED"
                                  ? "'FILL' 1"
                                  : undefined,
                            }}
                          >
                            {task.status === "COMPLETED"
                              ? "check_circle"
                              : "radio_button_unchecked"}
                          </span>
                        </button>
                      </div>
                      <h4
                        className={`text-body-md font-semibold mb-1 ${
                          task.status === "COMPLETED"
                            ? "text-muted-foreground line-through decoration-border"
                            : "text-foreground"
                        }`}
                      >
                        {task.name}
                      </h4>
                      <div className="flex items-center text-body-sm text-muted-foreground">
                        <span className="material-symbols-outlined text-[16px] mr-1">
                          timer
                        </span>
                        {task.durationMinutes} min
                        <span className="mx-2 opacity-40">•</span>
                        <span className="text-xs text-primary font-medium">
                          Confidence {task.confidence}/5
                        </span>
                      </div>
                    </Card>
                  ))
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Adjust Schedule Modal */}
      <AdjustScheduleModal
        isOpen={isRescheduleOpen}
        onClose={() => setIsRescheduleOpen(false)}
      />

      {/* Phase 3 Roadmap Notice */}
      <Phase3Modal
        isOpen={isPhase3NoticeOpen}
        onClose={() => setIsPhase3NoticeOpen(false)}
      />
    </>
  );
}
