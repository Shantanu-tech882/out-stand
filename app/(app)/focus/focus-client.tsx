"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatAcademicName } from "@/lib/utils";
import { AppIcon } from "@/components/ui/app-icon";
import { useFocusTimer } from "@/components/providers/focus-timer-provider";
import {
  FOCUS_PRESETS,
  getFocusPresetTagline,
  MAX_DISTRACTIONS,
  MAX_FOCUS_MINUTES,
  MAX_RELAX_MINUTES,
  MIN_FOCUS_MINUTES,
  MIN_RELAX_MINUTES,
  RELAX_PRESETS,
  validateCustomDuration,
} from "@/lib/focus/focus-timer";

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
    mode,
    status,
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
    switchMode,
    selectPreset,
    setCustomDuration,
    selectTask,
    syncInitialTask,
    retrySaveSession,
    dismissSessionStatus,
    dismissBreakMessage,
  } = useFocusTimer();

  const [customInput, setCustomInput] = useState<string>("");
  const [customError, setCustomError] = useState<string | null>(null);

  const isIdle = status === "idle";
  const minCustom = isBreakMode ? MIN_RELAX_MINUTES : MIN_FOCUS_MINUTES;
  const maxCustom = isBreakMode ? MAX_RELAX_MINUTES : MAX_FOCUS_MINUTES;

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

  const selectedTask = useMemo(() => {
    return formattedTasks.find((t) => t.id === selectedTaskId) || null;
  }, [formattedTasks, selectedTaskId]);

  const handleTaskChange = (newTaskId: string) => {
    setCustomError(null);
    if (!newTaskId) {
      selectTask("");
      return;
    }
    const task = formattedTasks.find((t) => t.id === newTaskId);
    selectTask(newTaskId, task?.durationMinutes || 30, task?.displayLabel || null);
  };

  const handleSelectPreset = (mins: number, breakMode = false) => {
    setCustomError(null);
    selectPreset(mins, breakMode);
  };

  const handleCustomSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!isIdle) return;

    const result = validateCustomDuration(customInput, mode);
    if (!result.ok) {
      setCustomError(result.error);
      return;
    }

    setCustomError(null);
    setCustomDuration(result.minutes, mode);
    setCustomInput("");
  };

  const activeFocusTagline = getFocusPresetTagline(focusMinutes);
  const presetMinutesSet = new Set(FOCUS_PRESETS.map((p) => p.minutes));
  const hasCustomTaskDuration =
    !isBreakMode &&
    selectedTask !== null &&
    overrideDuration === null &&
    !presetMinutesSet.has(selectedTask.durationMinutes);
  const hasHoursDisplay = formattedTime.length > 5;
  const isFinalDistractionWarning =
    !isBreakMode && distractionCount >= MAX_DISTRACTIONS;

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <PageHeader
        title="Focus Mode"
        description="Deep study presets, custom timers, and distraction guard to keep you locked in."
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
            <AppIcon
              name={sessionStatus.type === "error" ? "warning" : "check_circle"}
              className="text-lg shrink-0"
            />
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
            <div className="min-w-0">
              <p className="font-semibold break-words">Feel fresh, start best</p>
              <p className="text-xs text-emerald-300/90 break-words">
                {breakCompleteMessage}
              </p>
            </div>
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

      <Card className="p-5 sm:p-7 text-center bg-card border-border shadow-xl space-y-5">
        {/* Focus / Relax Mode Switch */}
        <div className="flex justify-center">
          <div
            role="tablist"
            aria-label="Timer mode"
            className="inline-flex rounded-xl border border-border bg-background p-1 gap-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={!isBreakMode}
              onClick={() => {
                setCustomError(null);
                switchMode("focus");
              }}
              className={`min-h-[38px] px-5 rounded-lg text-xs font-semibold transition-all ${
                !isBreakMode
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Focus
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isBreakMode}
              onClick={() => {
                setCustomError(null);
                switchMode("break");
              }}
              className={`min-h-[38px] px-5 rounded-lg text-xs font-semibold transition-all ${
                isBreakMode
                  ? "bg-emerald-600 text-white shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Relax
            </button>
          </div>
        </div>

        {/* Recommended Presets */}
        {!isBreakMode ? (
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {FOCUS_PRESETS.map((preset) => {
                const isSelected = focusMinutes === preset.minutes;
                return (
                  <button
                    key={preset.minutes}
                    type="button"
                    onClick={() => handleSelectPreset(preset.minutes, false)}
                    className={`rounded-xl border px-3 py-2.5 text-left transition-all min-w-0 ${
                      isSelected
                        ? "bg-primary/15 border-primary text-foreground shadow-sm"
                        : "bg-surface-1 border-border text-muted-foreground hover:text-foreground hover:border-border-hover"
                    }`}
                  >
                    <div
                      className={`text-sm font-bold leading-tight ${
                        isSelected ? "text-primary" : "text-foreground"
                      }`}
                    >
                      {preset.label}
                    </div>
                    <div className="text-[11px] leading-snug text-muted-foreground mt-0.5 line-clamp-2">
                      {preset.tagline}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Active Motivational Tagline + Optional Custom Task Duration Pill */}
            <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
              <span className="text-muted-foreground italic">
                &ldquo;{activeFocusTagline}&rdquo;
              </span>
              {hasCustomTaskDuration && (
                <span className="px-2.5 py-0.5 rounded-full font-semibold border border-primary/40 bg-primary/10 text-primary inline-flex items-center gap-1">
                  <AppIcon name="schedule" className="text-xs" />
                  Task: {focusMinutes} min
                </span>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="flex flex-wrap justify-center items-center gap-2">
              {RELAX_PRESETS.map((preset) => {
                const isSelected = focusMinutes === preset.minutes;
                return (
                  <button
                    key={preset.minutes}
                    type="button"
                    onClick={() => handleSelectPreset(preset.minutes, true)}
                    className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold border transition-all ${
                      isSelected
                        ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                        : "bg-surface-1 border-border text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-emerald-400/90">
              Recharge guilt-free — distraction resets are paused during Relax mode.
            </p>
          </div>
        )}

        {/* Compact Custom Duration Input (Editable while Idle) */}
        <form
          onSubmit={handleCustomSubmit}
          className="max-w-xs mx-auto space-y-1.5"
          noValidate
        >
          <div className="flex items-center gap-2">
            <label htmlFor="custom-duration-input" className="sr-only">
              Custom {isBreakMode ? "relax" : "focus"} duration in minutes
            </label>
            <input
              id="custom-duration-input"
              type="number"
              inputMode="numeric"
              min={minCustom}
              max={maxCustom}
              step={1}
              value={customInput}
              onChange={(e) => {
                setCustomInput(e.target.value);
                if (customError) setCustomError(null);
              }}
              disabled={!isIdle}
              placeholder={`Custom (${minCustom}–${maxCustom} min)`}
              className="flex-1 min-w-0 min-h-[40px] bg-background border border-border rounded-lg px-3 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-50"
            />
            <Button
              type="submit"
              size="sm"
              variant="secondary"
              disabled={!isIdle || !customInput.trim()}
              className="min-h-[40px] px-3.5 shrink-0"
            >
              Set
            </Button>
          </div>
          {customError && (
            <p role="alert" className="text-[11px] text-destructive text-left px-1">
              {customError}
            </p>
          )}
        </form>

        {/* Task Linker */}
        <div className="max-w-md mx-auto text-left">
          <div className="flex justify-between items-center mb-1">
            <label className="text-label-sm text-muted-foreground block">
              Link to Study Task (Optional)
            </label>
            {isBreakMode && (
              <span className="text-xs text-emerald-400 font-medium">
                Relax mode active
              </span>
            )}
          </div>
          <select
            value={selectedTaskId}
            onChange={(e) => handleTaskChange(e.target.value)}
            disabled={isActive || isBreakMode}
            className="w-full min-h-[42px] bg-background border border-border rounded-lg px-3 py-2 text-body-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-50"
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
        </div>

        {/* Timer Circle View */}
        <div className="py-4 sm:py-6 flex flex-col items-center justify-center gap-3">
          <div
            className={`w-60 h-60 sm:w-64 sm:h-64 rounded-full border-4 flex flex-col items-center justify-center shadow-2xl relative transition-all duration-300 px-3 ${
              isBreakMode
                ? "border-emerald-500/50 bg-emerald-950/20"
                : isPaused
                ? "border-amber-500/40 bg-surface-1"
                : isFinalDistractionWarning
                ? "border-destructive/50 bg-surface-1"
                : "border-primary/30 bg-surface-1"
            }`}
          >
            <span
              className={`${
                hasHoursDisplay ? "text-4xl sm:text-5xl" : "text-5xl sm:text-6xl"
              } font-black font-mono tabular-nums text-foreground tracking-tight`}
            >
              {formattedTime}
            </span>
            <span
              className={`text-xs font-semibold uppercase mt-2 tracking-wide ${
                isBreakMode
                  ? "text-emerald-400"
                  : isPaused
                  ? "text-amber-400"
                  : isFinalDistractionWarning
                  ? "text-destructive"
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
                  : "RELAX TIMER"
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
            <div
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
                isFinalDistractionWarning
                  ? "border-destructive/40 bg-destructive/10 text-destructive"
                  : "border-amber-500/30 bg-amber-500/10 text-amber-400"
              }`}
            >
              <AppIcon name="warning" className="text-sm" />
              <span>
                Distractions: {distractionCount}/{MAX_DISTRACTIONS}
                {isFinalDistractionWarning ? " — final warning" : ""}
              </span>
            </div>
          )}

          {!isBreakMode && isActive && (
            <p className="text-[11px] text-muted-foreground max-w-sm leading-relaxed">
              Limit: {MAX_DISTRACTIONS} distractions max &bull; stay back within 2 min or timer resets.
            </p>
          )}
        </div>

        {/* Controls */}
        <div className="flex justify-center items-center gap-3 sm:gap-4">
          <Button
            type="button"
            variant="secondary"
            onClick={resetTimer}
            disabled={submitting}
            className="w-28 min-h-[44px]"
          >
            Reset
          </Button>

          <Button
            type="button"
            onClick={toggleTimer}
            disabled={submitting || (isCompleted && !isBreakMode)}
            className={`w-36 min-h-[44px] gap-2 text-label-md ${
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
        {notificationPermission === "denied" && (
          <p className="text-xs text-muted-foreground flex items-center justify-center gap-1.5 pt-1">
            <AppIcon name="notifications_off" className="text-sm shrink-0" />
            <span>
              Browser notifications are blocked. Enable them in your browser site settings to receive Focus and Relax alerts.
            </span>
          </p>
        )}
      </Card>
    </div>
  );
}
