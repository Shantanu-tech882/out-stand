"use client";

import { useEffect, useMemo } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatAcademicName } from "@/lib/utils";
import { AppIcon } from "@/components/ui/app-icon";
import { useFocusTimer } from "@/components/providers/focus-timer-provider";

export interface FocusStudyTask {
  id: string;
  title: string;
  subjectName: string;
  durationMinutes: number;
  completed?: boolean;
  scheduledDate?: string | Date;
}

interface FocusClientProps {
  tasks?: FocusStudyTask[];
  todayTasks?: FocusStudyTask[];
  initialTaskId?: string;
}

function getTaskDayInfo(dateInput?: string | Date): { isToday: boolean; dayLabel: string; sortOrder: number } {
  if (!dateInput) {
    return { isToday: false, dayLabel: "Upcoming", sortOrder: 9999999999999 };
  }

  const d = new Date(dateInput);
  if (isNaN(d.getTime())) {
    return { isToday: false, dayLabel: "Upcoming", sortOrder: 9999999999999 };
  }

  const now = new Date();
  const isToday =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();

  if (isToday) {
    return { isToday: true, dayLabel: "Today", sortOrder: 0 };
  }

  const weekday = d.toLocaleDateString("en-US", { weekday: "short" });
  const monthDay = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const dayLabel = `${weekday} (${monthDay})`;

  const taskMidnight = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

  const sortOrder = taskMidnight >= todayMidnight ? taskMidnight : taskMidnight + 10000000000000;

  return { isToday: false, dayLabel, sortOrder };
}

export function FocusClient({
  tasks,
  todayTasks,
  initialTaskId = "",
}: FocusClientProps) {
  const allTasks = useMemo(() => tasks || todayTasks || [], [tasks, todayTasks]);

  const {
    durationMinutes: focusMinutes,
    overrideDuration,
    formattedTime,
    selectedTaskId,
    selectedTaskLabel,
    distractionCount,
    isBreakMode,
    isRunning: isActive,
    isPaused,
    isCompleted,
    submitting,
    sessionStatus,
    breakCompleteMessage,
    notificationPermission,
    toggleTimer,
    resetTimer,
    selectPreset,
    selectTask,
    syncInitialTask,
    retrySaveSession,
    dismissSessionStatus,
    dismissBreakMessage,
  } = useFocusTimer();

  // Format and sort tasks with day labels, capitalizing subjects and titles
  const formattedTasks = useMemo(() => {
    return allTasks
      .map((t) => {
        const { isToday, dayLabel, sortOrder } = getTaskDayInfo(t.scheduledDate);
        const subject = formatAcademicName(t.subjectName || "General Study");
        const title = formatAcademicName(t.title || "Study Session");
        const displayLabel = `${dayLabel} — ${subject}: ${title} (${t.durationMinutes} min)`;

        return {
          ...t,
          displayLabel,
          isToday,
          sortOrder,
        };
      })
      .sort((a, b) => {
        if (a.isToday && !b.isToday) return -1;
        if (!a.isToday && b.isToday) return 1;
        return a.sortOrder - b.sortOrder;
      });
  }, [allTasks]);

  // Pre-select ?taskId=... ONLY when timer is idle (never clobbers active/paused sessions)
  useEffect(() => {
    if (!initialTaskId) return;
    const matched = formattedTasks.find((t) => t.id === initialTaskId);
    if (!matched) return;
    syncInitialTask(matched.id, matched.durationMinutes || 30, matched.displayLabel);
  }, [initialTaskId, formattedTasks, syncInitialTask]);

  // Currently selected task object (if still present in active task list)
  const selectedTask = useMemo(() => {
    return formattedTasks.find((t) => t.id === selectedTaskId) || null;
  }, [formattedTasks, selectedTaskId]);

  const handleTaskChange = (newTaskId: string) => {
    if (!newTaskId) {
      selectTask("");
      return;
    }
    const task = formattedTasks.find((t) => t.id === newTaskId);
    selectTask(newTaskId, task?.durationMinutes || 30, task?.displayLabel || null);
  };

  const handleSelectPreset = (mins: number, breakMode = false) => {
    selectPreset(mins, breakMode);
  };

  // Determine which preset highlight should be active
  const is30Active =
    !isBreakMode &&
    focusMinutes === 30 &&
    (overrideDuration === 30 || (!overrideDuration && (!selectedTask || selectedTask.durationMinutes === 30)));

  const is60Active =
    !isBreakMode &&
    focusMinutes === 60 &&
    (overrideDuration === 60 || (!overrideDuration && selectedTask?.durationMinutes === 60));

  const hasCustomTaskDuration =
    !isBreakMode &&
    selectedTask !== null &&
    overrideDuration === null &&
    selectedTask.durationMinutes !== 30 &&
    selectedTask.durationMinutes !== 60;

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <PageHeader
        title="Focus Mode"
        description="Distraction-free timer to execute deep study sessions and log actual minutes."
      />

      {sessionStatus && (
        <Card
          className={`p-4 text-body-sm flex flex-wrap items-center justify-between gap-3 animate-in fade-in duration-200 ${
            sessionStatus.type === "error"
              ? "bg-destructive/10 border-destructive/30 text-destructive"
              : "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <AppIcon name={sessionStatus.type === "error" ? "warning" : "check_circle"} className="text-lg shrink-0" />
            <span className="font-semibold break-words">{sessionStatus.text}</span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {sessionStatus.type === "error" && (
              <button
                type="button"
                onClick={retrySaveSession}
                disabled={submitting}
                className="text-xs font-semibold underline hover:no-underline"
              >
                Retry
              </button>
            )}
            <button
              type="button"
              onClick={dismissSessionStatus}
              className="text-xs underline hover:no-underline"
            >
              Dismiss
            </button>
          </div>
        </Card>
      )}

      {breakCompleteMessage && (
        <Card className="p-4 bg-emerald-500/10 border-emerald-500/30 text-emerald-400 text-body-sm flex flex-wrap items-center justify-between gap-3 animate-in fade-in duration-200">
          <div className="flex items-center gap-2 min-w-0">
            <AppIcon name="self_improvement" className="text-lg shrink-0" />
            <span className="font-semibold break-words">{breakCompleteMessage}</span>
          </div>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              dismissBreakMessage();
              handleSelectPreset(30, false);
            }}
          >
            Start 30m Focus
          </Button>
        </Card>
      )}

      <Card className="p-6 sm:p-8 text-center bg-card border-border shadow-xl space-y-6">
        {/* Preset Selector */}
        <div className="flex flex-wrap justify-center items-center gap-2">
          <button
            type="button"
            onClick={() => handleSelectPreset(30, false)}
            className={`px-4 py-2 rounded-lg text-xs font-semibold border transition-all ${
              is30Active
                ? "bg-primary text-primary-foreground border-primary shadow-sm"
                : "bg-surface-1 border-border text-muted-foreground hover:text-foreground"
            }`}
          >
            30 min
          </button>
          <button
            type="button"
            onClick={() => handleSelectPreset(60, false)}
            className={`px-4 py-2 rounded-lg text-xs font-semibold border transition-all ${
              is60Active
                ? "bg-primary text-primary-foreground border-primary shadow-sm"
                : "bg-surface-1 border-border text-muted-foreground hover:text-foreground"
            }`}
          >
            60 min
          </button>
          <button
            type="button"
            onClick={() => handleSelectPreset(15, true)}
            className={`px-4 py-2 rounded-lg text-xs font-semibold border transition-all ${
              isBreakMode
                ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                : "bg-surface-1 border-border text-muted-foreground hover:text-foreground"
            }`}
          >
            Relax 15 min
          </button>

          {/* Custom Task Duration Pill */}
          {hasCustomTaskDuration && (
            <div className="px-3 py-2 rounded-lg text-xs font-semibold border border-primary/40 bg-primary/10 text-primary flex items-center gap-1.5 shadow-sm">
              <AppIcon name="schedule" className="text-sm" />
              <span>Task: {focusMinutes} min</span>
            </div>
          )}
        </div>

        {/* Task Linker */}
        <div className="max-w-md mx-auto text-left">
          <div className="flex justify-between items-center mb-1">
            <label className="text-label-sm text-muted-foreground block">
              Link to Study Task (Optional)
            </label>
            {isBreakMode && (
              <span className="text-xs text-emerald-400 font-medium">Break mode active</span>
            )}
          </div>
          <select
            value={selectedTaskId}
            onChange={(e) => handleTaskChange(e.target.value)}
            disabled={isActive || isBreakMode}
            className="w-full bg-background border border-border rounded-lg px-3 py-2 text-body-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-50"
          >
            <option value="">-- Independent Session --</option>
            {selectedTaskId && !selectedTask && (
              <option value={selectedTaskId}>
                {selectedTaskLabel || "Linked Study Task"}
              </option>
            )}
            {formattedTasks.map((t) => (
              <option key={t.id} value={t.id}>
                {t.displayLabel}
              </option>
            ))}
          </select>
          {isBreakMode && (
            <p className="text-xs text-muted-foreground mt-1.5 text-center">
              Break timer active. Select a study preset (30m / 60m) or choose a task to resume study tracking.
            </p>
          )}
        </div>

        {/* Timer Circle View */}
        <div className="py-6 sm:py-8 flex flex-col items-center justify-center gap-3">
          <div
            className={`w-64 h-64 rounded-full border-4 flex flex-col items-center justify-center shadow-2xl relative transition-all duration-300 ${
              isBreakMode
                ? "border-emerald-500/50 bg-emerald-950/20"
                : isPaused
                ? "border-amber-500/40 bg-surface-1"
                : "border-primary/30 bg-surface-1"
            }`}
          >
            <span className="text-6xl font-black font-mono tabular-nums text-foreground tracking-tight">
              {formattedTime}
            </span>
            <span
              className={`text-xs font-semibold uppercase mt-2 tracking-wide ${
                isBreakMode
                  ? "text-emerald-400"
                  : isPaused
                  ? "text-amber-400"
                  : "text-primary"
              }`}
            >
              {isBreakMode
                ? isActive
                  ? "RELAX & RECHARGE"
                  : isPaused
                  ? "Break Paused"
                  : isCompleted
                  ? "Break Complete!"
                  : "BREAK TIMER"
                : isActive
                ? "Deep Focus Active"
                : isPaused
                ? "Focus Paused"
                : isCompleted
                ? "Session Complete!"
                : "Ready to Start"}
            </span>
          </div>

          {!isBreakMode && distractionCount > 0 && (
            <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-400">
              <AppIcon name="warning" className="text-sm" />
              <span>
                Distractions: {distractionCount}
              </span>
            </div>
          )}
        </div>

        {/* Controls */}
        <div className="flex justify-center items-center gap-4">
          <Button
            type="button"
            variant="secondary"
            onClick={resetTimer}
            disabled={submitting}
            className="w-28"
          >
            Reset
          </Button>

          <Button
            type="button"
            onClick={toggleTimer}
            disabled={submitting || (isCompleted && !isBreakMode)}
            className={`w-36 gap-2 text-label-md ${
              isActive
                ? "bg-amber-600 hover:bg-amber-500 text-white"
                : isBreakMode
                ? "bg-emerald-600 hover:bg-emerald-500 text-white"
                : "bg-primary"
            }`}
          >
            <AppIcon name={isActive ? "pause" : "play_arrow"} className="text-lg" />
            {isActive
              ? "Pause"
              : isPaused
              ? "Resume"
              : isBreakMode
              ? "Start Break"
              : isCompleted
              ? "Restart"
              : "Start Focus"}
          </Button>
        </div>

        {/* Subtle blocked-notifications hint */}
        {!isBreakMode && notificationPermission === "denied" && (
          <p className="text-xs text-muted-foreground flex items-center justify-center gap-1.5 pt-1">
            <AppIcon name="notifications_off" className="text-sm shrink-0" />
            <span>
              Browser notifications are blocked. Enable them in your browser site settings to receive alerts when you leave this tab.
            </span>
          </p>
        )}
      </Card>
    </div>
  );
}
