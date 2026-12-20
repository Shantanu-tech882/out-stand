"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import type { AdvancedAnalyticsResult } from "@/lib/analytics-engine";

interface ProgressClientProps {
  analytics: AdvancedAnalyticsResult;
}

export function ProgressClient({ analytics }: ProgressClientProps) {
  const router = useRouter();
  const [timeframe, setTimeframe] = useState<"7d" | "30d">("7d");
  const [loadingReview, setLoadingReview] = useState<string | null>(null);

  const activeTrends = timeframe === "7d" ? analytics.trends7Days : analytics.trends30Days;
  const maxMinsInTrend = Math.max(
    ...activeTrends.map((t) => Math.max(t.plannedMinutes, t.actualMinutes)),
    120
  );

  const weeklyActualHours = (analytics.weeklyActualMinutes / 60).toFixed(1);
  const weeklyPlannedHours = (analytics.weeklyPlannedMinutes / 60).toFixed(1);
  const monthlyActualHours = (analytics.monthlyActualMinutes / 60).toFixed(1);

  const handleTriggerReview = async (topicId: string) => {
    setLoadingReview(topicId);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topicId }),
      });

      if (res.ok) {
        router.refresh();
      }
    } catch (err) {
      console.error("Failed to trigger review:", err);
    } finally {
      setLoadingReview(null);
    }
  };

  return (
    <>
      <PageHeader
        title="Learning Intelligence & Analytics"
        description="Comprehensive analytics, weak topic diagnostics, and spaced repetition review schedules."
      />

      {/* 1. Study Overview Bento */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-6 mb-6">
        {/* Streak */}
        <Card className="p-5 border-border bg-card flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-warning/10 text-warning flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-3xl">local_fire_department</span>
          </div>
          <div>
            <div className="text-display-sm font-bold text-foreground">
              {analytics.currentStreak} {analytics.currentStreak === 1 ? "Day" : "Days"}
            </div>
            <div className="text-label-sm text-muted-foreground uppercase tracking-wider font-semibold">
              Current Streak
            </div>
          </div>
        </Card>

        {/* Consistency Score */}
        <Card className="p-5 border-border bg-card flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-3xl">verified</span>
          </div>
          <div>
            <div className="text-display-sm font-bold text-primary">
              {analytics.consistencyScorePercent}%
            </div>
            <div className="text-label-sm text-muted-foreground uppercase tracking-wider font-semibold">
              Completion Rate
            </div>
          </div>
        </Card>

        {/* 7-Day Focus Time */}
        <Card className="p-5 border-border bg-card flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-surface-2 text-foreground flex items-center justify-center shrink-0 border border-border">
            <span className="material-symbols-outlined text-3xl">schedule</span>
          </div>
          <div>
            <div className="text-display-sm font-bold text-foreground">
              {weeklyActualHours}h
            </div>
            <div className="text-label-sm text-muted-foreground uppercase tracking-wider font-semibold">
              7-Day Focus Time ({weeklyPlannedHours}h Target)
            </div>
          </div>
        </Card>

        {/* 30-Day Focus Time */}
        <Card className="p-5 border-border bg-card flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-surface-2 text-foreground flex items-center justify-center shrink-0 border border-border">
            <span className="material-symbols-outlined text-3xl">calendar_month</span>
          </div>
          <div>
            <div className="text-display-sm font-bold text-foreground">
              {monthlyActualHours}h
            </div>
            <div className="text-label-sm text-muted-foreground uppercase tracking-wider font-semibold">
              30-Day Focus Time
            </div>
          </div>
        </Card>
      </div>

      {/* 2. Interactive Focus Time Trend Chart */}
      <Card className="p-6 border-border bg-card mb-6">
        <div className="flex flex-wrap justify-between items-center border-b border-border pb-4 mb-6 gap-3">
          <div>
            <h3 className="text-headline-sm font-bold text-foreground">
              Study Time Trends
            </h3>
            <p className="text-body-sm text-muted-foreground">
              Planned target vs actual logged study time
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 text-xs text-muted-foreground mr-2">
              <span className="w-3 h-3 rounded bg-primary inline-block" /> Actual Focus
              <span className="w-3 h-3 rounded bg-surface-2 border border-border inline-block ml-2" /> Planned Target
            </div>

            <div className="flex border border-border rounded-lg p-0.5 bg-accent/40">
              <button
                onClick={() => setTimeframe("7d")}
                className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors ${
                  timeframe === "7d"
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                7 Days
              </button>
              <button
                onClick={() => setTimeframe("30d")}
                className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors ${
                  timeframe === "30d"
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                30 Days
              </button>
            </div>
          </div>
        </div>

        {/* Dual Bar SVG Chart */}
        <div className="flex items-end justify-between gap-1.5 h-64 pt-4 px-2">
          {activeTrends.map((pt, idx) => {
            const actualHeight = Math.max(4, Math.round((pt.actualMinutes / maxMinsInTrend) * 100));
            const plannedHeight = Math.max(4, Math.round((pt.plannedMinutes / maxMinsInTrend) * 100));

            return (
              <div key={idx} className="flex flex-col items-center flex-1 h-full justify-end group">
                <div className="w-full flex items-end justify-center gap-1 h-full">
                  {/* Planned Bar */}
                  <div
                    className="w-2.5 bg-surface-2 border border-border rounded-t-sm transition-all duration-300 group-hover:bg-accent"
                    style={{ height: `${plannedHeight}%` }}
                    title={`Planned: ${pt.plannedMinutes} mins`}
                  />
                  {/* Actual Bar */}
                  <div
                    className="w-2.5 bg-primary rounded-t-sm transition-all duration-300 group-hover:brightness-110"
                    style={{ height: `${actualHeight}%` }}
                    title={`Actual: ${pt.actualMinutes} mins`}
                  />
                </div>
                <span className="text-[10px] text-muted-foreground mt-2 font-medium truncate max-w-full">
                  {pt.dayLabel}
                </span>
              </div>
            );
          })}
        </div>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 mb-6">
        {/* 3. Weak Topics & Diagnostics (Col 6) */}
        <Card className="md:col-span-6 p-6 border-border bg-card flex flex-col">
          <div className="flex justify-between items-center border-b border-border pb-4 mb-4">
            <h3 className="text-headline-sm font-bold text-foreground">
              Weak Topic Diagnostics
            </h3>
            <Badge variant="high">
              {analytics.weakTopics.length} {analytics.weakTopics.length === 1 ? "Topic" : "Topics"}
            </Badge>
          </div>

          {analytics.weakTopics.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground space-y-2 my-auto">
              <span className="material-symbols-outlined text-4xl text-success">
                task_alt
              </span>
              <p className="text-body-md font-bold text-foreground">
                No weak topics identified!
              </p>
              <p className="text-body-sm text-muted-foreground max-w-xs mx-auto">
                All syllabus topics have confidence ratings {">="} 3 and steady study progress.
              </p>
            </div>
          ) : (
            <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
              {analytics.weakTopics.map((wt) => (
                <div
                  key={wt.topicId}
                  className="p-4 rounded-xl border border-border bg-accent/30 hover:bg-accent/60 transition-colors flex items-start gap-3"
                >
                  <div className="w-9 h-9 rounded-lg bg-warning/10 text-warning flex items-center justify-center shrink-0 mt-0.5">
                    <span className="material-symbols-outlined text-xl">warning</span>
                  </div>
                  <div className="flex-1">
                    <div className="flex justify-between items-start mb-1 gap-2">
                      <h4 className="text-label-md font-bold text-foreground">
                        {wt.topicName}{" "}
                        <span className="text-muted-foreground font-normal text-xs">
                          ({wt.subjectName})
                        </span>
                      </h4>
                      <Badge variant="high">Stage {wt.reviewStage}</Badge>
                    </div>
                    <p className="text-body-sm text-muted-foreground mb-2">
                      {wt.reason}
                    </p>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => handleTriggerReview(wt.topicId)}
                      disabled={loadingReview === wt.topicId}
                      className="text-xs h-8"
                    >
                      <span className="material-symbols-outlined text-sm">edit_calendar</span>
                      {loadingReview === wt.topicId ? "Scheduling..." : "Schedule Review"}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* 4. Subject Performance & Transparent Mastery (Col 6) */}
        <Card className="md:col-span-6 p-6 border-border bg-card flex flex-col">
          <div className="flex justify-between items-center border-b border-border pb-4 mb-4">
            <h3 className="text-headline-sm font-bold text-foreground">
              Subject Mastery & Progress
            </h3>
            <span className="material-symbols-outlined text-muted-foreground">
              leaderboard
            </span>
          </div>

          {analytics.subjectAnalytics.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground space-y-2 my-auto">
              <span className="material-symbols-outlined text-4xl text-muted-foreground/60">
                book
              </span>
              <p className="text-body-md font-bold text-foreground">
                No subjects added yet
              </p>
              <p className="text-body-sm text-muted-foreground">
                Add courses to track subject performance and topic mastery.
              </p>
            </div>
          ) : (
            <div className="space-y-5 max-h-[380px] overflow-y-auto pr-1">
              {analytics.subjectAnalytics.map((sub) => (
                <div key={sub.id} className="space-y-2 border-b border-border/40 pb-4 last:border-0 last:pb-0">
                  <div className="flex justify-between items-center">
                    <div>
                      <h4 className="text-label-md font-bold text-foreground">
                        {sub.name}
                      </h4>
                      <p className="text-xs text-muted-foreground">
                        {sub.completedTopics} of {sub.totalTopics} topics completed ·{" "}
                        {(sub.actualMinutes / 60).toFixed(1)}h studied
                      </p>
                    </div>
                    {sub.insufficientData ? (
                      <Badge variant="medium">Not enough data yet</Badge>
                    ) : (
                      <div className="text-right">
                        <span className="text-headline-sm font-bold text-primary">
                          {sub.masteryScorePercent}%
                        </span>
                        <span className="block text-[10px] text-muted-foreground uppercase font-semibold">
                          Mastery
                        </span>
                      </div>
                    )}
                  </div>
                  {!sub.insufficientData && (
                    <Progress value={sub.masteryScorePercent} size="sm" />
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* 5. Spaced Repetition Upcoming Schedule */}
      <Card className="p-6 border-border bg-card">
        <div className="flex justify-between items-center border-b border-border pb-4 mb-4">
          <div>
            <h3 className="text-headline-sm font-bold text-foreground">
              Spaced Repetition Review Schedule
            </h3>
            <p className="text-body-sm text-muted-foreground">
              Deterministic review intervals (+1d, +3d, +7d, +14d) generated from study activity
            </p>
          </div>
          <Badge variant="review">
            {analytics.upcomingReviews.length} Upcoming
          </Badge>
        </div>

        {analytics.upcomingReviews.length === 0 ? (
          <div className="py-10 text-center text-muted-foreground space-y-2">
            <span className="material-symbols-outlined text-4xl text-primary/60">
              history_edu
            </span>
            <p className="text-body-md font-bold text-foreground">
              No reviews scheduled yet
            </p>
            <p className="text-body-sm text-muted-foreground max-w-sm mx-auto">
              Complete study tasks to trigger automated spaced repetition review cycles.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {analytics.upcomingReviews.map((rev) => (
              <div
                key={rev.topicId}
                className="p-4 rounded-xl border border-border bg-accent/30 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex justify-between items-start mb-1 gap-2">
                    <span className="text-xs font-semibold text-primary">
                      {rev.subjectName}
                    </span>
                    <Badge variant="review">Stage {rev.reviewStage}</Badge>
                  </div>
                  <h4 className="text-label-md font-bold text-foreground">
                    {rev.topicName}
                  </h4>
                  <p className="text-xs text-muted-foreground mt-1">
                    Target Date: <strong className="text-foreground">{rev.nextReviewAt}</strong>{" "}
                    ({rev.daysUntilReview === 0 ? "Today" : `in ${rev.daysUntilReview} days`})
                  </p>
                </div>

                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => handleTriggerReview(rev.topicId)}
                  disabled={loadingReview === rev.topicId}
                  className="w-full text-xs h-8"
                >
                  <span className="material-symbols-outlined text-sm">rotate_right</span>
                  {loadingReview === rev.topicId ? "Updating..." : "Advance Review Stage"}
                </Button>
              </div>
            ))}
          </div>
        )}
      </Card>
    </>
  );
}
