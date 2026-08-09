"use client";

import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import type { DailyMetricsResult } from "@/lib/daily-metrics";
import type { Priority } from "@/types";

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

interface ProgressClientProps {
  metrics: DailyMetricsResult;
  subjects: SubjectData[];
  weekdayMinutes: number;
  weekendMinutes: number;
}

const SUBJECT_COLORS = ["#4F6BFF", "#a78bfa", "#60a5fa", "#f472b6", "#fbbf24", "#4ade80"];

export function ProgressClient({
  metrics,
  subjects,
  weekdayMinutes,
  weekendMinutes,
}: ProgressClientProps) {
  // Extract focus areas (weak or low-confidence topics)
  const focusAreas: Array<{
    subject: string;
    topicName: string;
    description: string;
    priority: Priority;
  }> = [];

  subjects.forEach((s) => {
    s.topics.forEach((t) => {
      if (t.status === "WEAK" || t.confidence <= 2) {
        focusAreas.push({
          subject: s.name,
          topicName: t.name,
          description: `Confidence level is ${t.confidence}/5. Needs dedicated review time.`,
          priority: t.confidence <= 1 ? "high" : "review",
        });
      }
    });
  });

  // Calculate subject mastery
  const subjectMastery = subjects.map((s, idx) => {
    const total = s.topics.length;
    const completed = s.topics.filter((t) => t.status === "COMPLETED").length;
    const percent = total > 0 ? Math.round((completed / total) * 100) : 0;

    return {
      id: s.id,
      name: s.name,
      icon: "book",
      color: SUBJECT_COLORS[idx % SUBJECT_COLORS.length],
      progress: percent,
      totalTopics: total,
    };
  });

  const weeklyActualHours = (metrics.weeklyActualMinutes / 60).toFixed(1);
  const weeklyPlannedHours = (metrics.weeklyPlannedMinutes / 60).toFixed(1);

  return (
    <>
      <PageHeader
        title="Progress Analytics"
        description="Real-time insights into your study trajectory, streak, and topic mastery."
      />

      {/* Bento Grid */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        {/* Overall Journey Ring */}
        <Card className="md:col-span-4 p-6 flex flex-col items-center justify-center relative overflow-hidden border-border bg-card">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,var(--primary-muted),transparent)] opacity-20 pointer-events-none" />
          <h3 className="text-label-md font-bold text-muted-foreground self-start w-full border-b border-border pb-4 mb-6">
            Overall Journey
          </h3>
          <div className="relative w-48 h-48 flex items-center justify-center mb-4">
            <svg
              className="w-full h-full transform -rotate-90"
              viewBox="0 0 36 36"
            >
              <path
                className="text-surface-2"
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
              />
              <path
                className="text-primary transition-all duration-700"
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                fill="none"
                stroke="currentColor"
                strokeDasharray={`${metrics.curriculumReadinessPercent}, 100`}
                strokeLinecap="round"
                strokeWidth="3"
              />
            </svg>
            <div className="absolute flex flex-col items-center justify-center">
              <span className="text-display font-bold text-foreground">
                {metrics.curriculumReadinessPercent}
                <span className="text-2xl text-muted-foreground">%</span>
              </span>
              <span className="text-label-sm text-muted-foreground uppercase tracking-wider mt-1 font-semibold">
                Readiness
              </span>
            </div>
          </div>

          <div className="flex justify-between w-full mt-4 pt-4 border-t border-border/50">
            <div className="text-center">
              <div className="text-label-sm text-muted-foreground">Topics</div>
              <div className="text-label-md font-bold text-foreground">
                {metrics.completedTopicsCount}/{metrics.totalTopicsCount}
              </div>
            </div>
            <div className="text-center">
              <div className="text-label-sm text-muted-foreground">Streak</div>
              <div className="text-label-md font-bold text-warning flex items-center gap-1 justify-center">
                <span className="material-symbols-outlined text-[16px]">
                  local_fire_department
                </span>
                {metrics.currentStreak} Days
              </div>
            </div>
          </div>
        </Card>

        {/* Rhythm of Focus (Planned vs Actual Study Hours) */}
        <Card className="md:col-span-8 p-6 flex flex-col border-border bg-card">
          <div className="flex justify-between items-center border-b border-border pb-4 mb-6">
            <h3 className="text-label-md font-bold text-muted-foreground">
              Rhythm of Focus (Planned vs Actual)
            </h3>
            <div className="flex items-center gap-2 text-muted-foreground text-label-sm">
              <span className="w-3 h-3 rounded-sm bg-primary inline-block" />{" "}
              Weekday Target ({weekdayMinutes}m)
              <span className="w-3 h-3 rounded-sm bg-surface-2 border border-border inline-block ml-3" />{" "}
              Weekend Target ({weekendMinutes}m)
            </div>
          </div>

          <div className="flex-1 flex items-end justify-between gap-2 h-56 mt-2">
            {[
              { day: "M", depth: Math.min(100, Math.round((weekdayMinutes / 300) * 100)) },
              { day: "T", depth: Math.min(100, Math.round((weekdayMinutes / 300) * 100)) },
              { day: "W", depth: Math.min(100, Math.round((weekdayMinutes / 300) * 100)) },
              { day: "T", depth: Math.min(100, Math.round((weekdayMinutes / 300) * 100)) },
              { day: "F", depth: Math.min(100, Math.round((weekdayMinutes / 300) * 100)) },
              { day: "S", depth: Math.min(100, Math.round((weekendMinutes / 300) * 100)) },
              { day: "S", depth: Math.min(100, Math.round((weekendMinutes / 300) * 100)) },
            ].map((bar, i) => (
              <div
                key={i}
                className="flex flex-col items-center flex-1 h-full justify-end"
              >
                <div className="w-full max-w-[40px] flex flex-col gap-1 justify-end h-full">
                  <div
                    className={`w-full rounded-t-sm transition-all duration-500 ${
                      i >= 5 ? "bg-surface-2 border border-border" : "bg-primary"
                    }`}
                    style={{ height: `${bar.depth}%` }}
                  />
                </div>
                <span className="text-label-sm text-muted-foreground mt-2 font-medium">
                  {bar.day}
                </span>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-border mt-4 flex justify-between items-center text-body-sm text-muted-foreground">
            <span>
              Total Logged Study Time:{" "}
              <strong className="text-foreground font-bold">{weeklyActualHours}h</strong>
            </span>
            <span>
              Total Planned:{" "}
              <strong className="text-foreground font-bold">{weeklyPlannedHours}h</strong>
            </span>
          </div>
        </Card>

        {/* Areas for Focus */}
        <Card className="md:col-span-6 p-6 border-border bg-card">
          <div className="flex justify-between items-center border-b border-border pb-4 mb-4">
            <h3 className="text-label-md font-bold text-muted-foreground">
              Areas for Focus
            </h3>
            <Link
              href="/subjects"
              className="text-primary hover:underline text-label-sm flex items-center gap-1 font-semibold"
            >
              Manage Subjects
              <span className="material-symbols-outlined text-[16px]">
                arrow_forward
              </span>
            </Link>
          </div>

          {focusAreas.length === 0 ? (
            <div className="py-8 text-center text-muted-foreground space-y-2">
              <span className="material-symbols-outlined text-3xl text-success">
                check_circle
              </span>
              <p className="text-body-sm font-medium text-foreground">
                No weak topics identified!
              </p>
              <p className="text-xs text-muted-foreground">
                All syllabus topics have confidence ratings of 3 or higher.
              </p>
            </div>
          ) : (
            <ul className="space-y-3 max-h-[320px] overflow-y-auto pr-1">
              {focusAreas.map((area, idx) => (
                <li
                  key={idx}
                  className="bg-accent/50 border border-border rounded-lg p-4 flex items-start gap-4 hover:border-primary transition-colors group"
                >
                  <div className="w-10 h-10 rounded bg-warning/10 flex items-center justify-center text-warning mt-1 shrink-0">
                    <span className="material-symbols-outlined">warning</span>
                  </div>
                  <div className="flex-1">
                    <div className="flex justify-between items-start mb-1 gap-2">
                      <h4 className="text-label-md font-bold text-foreground group-hover:text-primary transition-colors">
                        {area.topicName}{" "}
                        <span className="text-muted-foreground font-normal">
                          ({area.subject})
                        </span>
                      </h4>
                      <Badge variant={area.priority}>
                        {area.priority === "high" ? "Needs Review" : "Low Confidence"}
                      </Badge>
                    </div>
                    <p className="text-body-sm text-muted-foreground leading-relaxed">
                      {area.description}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* Subject Mastery */}
        <Card className="md:col-span-6 p-6 border-border bg-card">
          <div className="flex justify-between items-center border-b border-border pb-4 mb-6">
            <h3 className="text-label-md font-bold text-muted-foreground">
              Subject Mastery
            </h3>
            <span className="material-symbols-outlined text-muted-foreground text-[20px]">
              leaderboard
            </span>
          </div>

          {subjectMastery.length === 0 ? (
            <div className="py-8 text-center text-muted-foreground space-y-2">
              <span className="material-symbols-outlined text-3xl text-muted-foreground/60">
                book
              </span>
              <p className="text-body-sm text-muted-foreground">
                Add subjects to track individual subject mastery.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {subjectMastery.map((subject) => (
                <div key={subject.id}>
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-label-md font-semibold text-foreground flex items-center gap-2">
                      <span
                        className="material-symbols-outlined text-[16px]"
                        style={{ color: subject.color }}
                      >
                        {subject.icon}
                      </span>
                      {subject.name}
                    </span>
                    <span className="text-label-md font-bold text-foreground">
                      {subject.progress}%
                    </span>
                  </div>
                  <Progress value={subject.progress} size="md" />
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </>
  );
}
