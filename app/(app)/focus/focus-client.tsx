"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatAcademicName } from "@/lib/utils";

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

  // Determine initial task and initial duration
  const matchedInitialTask = useMemo(() => {
    if (!initialTaskId) return null;
    return formattedTasks.find((t) => t.id === initialTaskId) || null;
  }, [initialTaskId, formattedTasks]);

  const [selectedTaskId, setSelectedTaskId] = useState<string>(
    matchedInitialTask ? matchedInitialTask.id : ""
  );
  const [overrideDuration, setOverrideDuration] = useState<number | null>(null);
  const [isBreakMode, setIsBreakMode] = useState<boolean>(false);

  const initialMinutes = matchedInitialTask ? matchedInitialTask.durationMinutes || 30 : 30;
  const [focusMinutes, setFocusMinutes] = useState<number>(initialMinutes);
  const [timeLeft, setTimeLeft] = useState<number>(initialMinutes * 60);

  const [isActive, setIsActive] = useState<boolean>(false);
  const [isCompleted, setIsCompleted] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [breakCompleteMessage, setBreakCompleteMessage] = useState<string | null>(null);
  const [sessionStatus, setSessionStatus] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Currently selected task object
  const selectedTask = useMemo(() => {
    return formattedTasks.find((t) => t.id === selectedTaskId) || null;
  }, [formattedTasks, selectedTaskId]);

  // Handle task selection changes
  const handleTaskChange = (newTaskId: string) => {
    setIsActive(false);
    setIsCompleted(false);
    setBreakCompleteMessage(null);
    setIsBreakMode(false);
    setOverrideDuration(null);

    if (!newTaskId) {
      setSelectedTaskId("");
      setFocusMinutes(30);
      setTimeLeft(30 * 60);
      setSessionStatus(null);
      return;
    }

    setSelectedTaskId(newTaskId);
    const task = formattedTasks.find((t) => t.id === newTaskId);
    const taskMinutes = task?.durationMinutes || 30;
    setFocusMinutes(taskMinutes);
    setTimeLeft(taskMinutes * 60);
    setSessionStatus(null);
  };

  // Handle preset selection (30 min, 60 min, Relax 15 min)
  const handleSelectPreset = (mins: number, breakMode = false) => {
    setIsActive(false);
    setIsCompleted(false);
    setBreakCompleteMessage(null);
    setSessionStatus(null);

    if (breakMode) {
      setIsBreakMode(true);
      setFocusMinutes(15);
      setTimeLeft(15 * 60);
      setOverrideDuration(null);
    } else {
      setIsBreakMode(false);
      setFocusMinutes(mins);
      setTimeLeft(mins * 60);
      if (selectedTaskId) {
        setOverrideDuration(mins);
      } else {
        setOverrideDuration(null);
      }
    }
  };

  // Finish study session and log time to backend (guarded against break mode)
  const handleFinishSession = useCallback(async () => {
    if (isBreakMode) {
      setIsActive(false);
      setIsCompleted(true);
      setBreakCompleteMessage("Break complete! Ready to focus?");
      return;
    }

    if (submitting) return;
    setSubmitting(true);
    setSessionStatus(null);

    try {
      const res = await fetch("/api/tasks/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          taskId: selectedTaskId || null,
          actualMinutes: focusMinutes,
          completed: true,
        }),
      });

      if (res.ok) {
        setSessionStatus({
          type: "success",
          text: `Focus session completed! ${focusMinutes} minutes logged.`,
        });
      } else {
        setSessionStatus({
          type: "error",
          text: "Unable to save your focus session right now. Please try again.",
        });
      }
    } catch (e) {
      console.error("Error logging focus session:", e);
      setSessionStatus({
        type: "error",
        text: "Network error while saving your focus session. Please check your connection and try again.",
      });
    } finally {
      setSubmitting(false);
    }
  }, [isBreakMode, submitting, selectedTaskId, focusMinutes]);

  // Countdown timer effect
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (isActive && timeLeft > 0) {
      timer = setInterval(() => {
        setTimeLeft((prev) => prev - 1);
      }, 1000);
    } else if (isActive && timeLeft === 0) {
      setIsActive(false);
      setIsCompleted(true);
      handleFinishSession();
    }
    return () => clearInterval(timer);
  }, [isActive, timeLeft, handleFinishSession]);

  const toggleTimer = () => {
    setBreakCompleteMessage(null);
    setSessionStatus(null);
    setIsActive(!isActive);
  };

  const resetTimer = () => {
    setIsActive(false);
    setIsCompleted(false);
    setBreakCompleteMessage(null);
    setSessionStatus(null);
    setTimeLeft(focusMinutes * 60);
  };

  const minutesStr = String(Math.floor(timeLeft / 60)).padStart(2, "0");
  const secondsStr = String(timeLeft % 60).padStart(2, "0");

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
            <span className="material-symbols-outlined text-lg shrink-0">
              {sessionStatus.type === "error" ? "warning" : "check_circle"}
            </span>
            <span className="font-semibold break-words">{sessionStatus.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setSessionStatus(null)}
            className="text-xs underline hover:no-underline shrink-0"
          >
            Dismiss
          </button>
        </Card>
      )}

      {breakCompleteMessage && (
        <Card className="p-4 bg-emerald-500/10 border-emerald-500/30 text-emerald-400 text-body-sm flex flex-wrap items-center justify-between gap-3 animate-in fade-in duration-200">
          <div className="flex items-center gap-2 min-w-0">
            <span className="material-symbols-outlined text-lg shrink-0">self_improvement</span>
            <span className="font-semibold break-words">{breakCompleteMessage}</span>
          </div>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setBreakCompleteMessage(null);
              handleSelectPreset(30, false);
            }}
          >
            Start 30m Focus
          </Button>
        </Card>
      )}

      <Card className="p-8 text-center bg-card border-border shadow-xl space-y-6">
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
              <span className="material-symbols-outlined text-sm">schedule</span>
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
        <div className="py-8 flex flex-col items-center justify-center">
          <div
            className={`w-64 h-64 rounded-full border-4 flex flex-col items-center justify-center shadow-2xl relative transition-all duration-300 ${
              isBreakMode
                ? "border-emerald-500/50 bg-emerald-950/20"
                : "border-primary/30 bg-surface-1"
            }`}
          >
            <span className="text-6xl font-black font-mono text-foreground tracking-tight">
              {minutesStr}:{secondsStr}
            </span>
            <span
              className={`text-xs font-semibold uppercase mt-2 tracking-wide ${
                isBreakMode ? "text-emerald-400" : "text-primary"
              }`}
            >
              {isBreakMode
                ? isActive
                  ? "RELAX & RECHARGE"
                  : isCompleted
                  ? "Break Complete!"
                  : "BREAK TIMER"
                : isActive
                ? "Deep Focus Active"
                : isCompleted
                ? "Session Complete!"
                : "Ready to Start"}
            </span>
          </div>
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
            <span className="material-symbols-outlined text-lg">
              {isActive ? "pause" : "play_arrow"}
            </span>
            {isActive
              ? "Pause"
              : isBreakMode
              ? "Start Break"
              : isCompleted
              ? "Restart"
              : "Start Focus"}
          </Button>
        </div>
      </Card>
    </div>
  );
}
