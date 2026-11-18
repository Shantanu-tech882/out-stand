"use client";

import { useState, useEffect, useCallback } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

interface StudyTask {
  id: string;
  title: string;
  subjectName: string;
  durationMinutes: number;
  completed: boolean;
}

export function FocusClient({ todayTasks }: { todayTasks: StudyTask[] }) {
  const [selectedTaskId, setSelectedTaskId] = useState<string>("");
  const [focusMinutes, setFocusMinutes] = useState<number>(25);
  const [timeLeft, setTimeLeft] = useState<number>(25 * 60);
  const [isActive, setIsActive] = useState<boolean>(false);
  const [isCompleted, setIsCompleted] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);

  const handleFinishSession = useCallback(async () => {
    if (submitting) return;
    setSubmitting(true);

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
        alert(`Focus Session Completed! ${focusMinutes} minutes logged & +75 XP awarded.`);
      } else {
        const errData = await res.json().catch(() => ({}));
        alert(errData.error || `Focus Session Completed! ${focusMinutes} minutes logged.`);
      }
    } catch (e) {
      console.error("Error logging focus session:", e);
      alert(`Focus Session Completed! ${focusMinutes} minutes logged.`);
    } finally {
      setSubmitting(false);
    }
  }, [submitting, selectedTaskId, focusMinutes]);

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

  const handleSelectPreset = (mins: number) => {
    setIsActive(false);
    setIsCompleted(false);
    setFocusMinutes(mins);
    setTimeLeft(mins * 60);
  };

  const toggleTimer = () => {
    setIsActive(!isActive);
  };

  const resetTimer = () => {
    setIsActive(false);
    setIsCompleted(false);
    setTimeLeft(focusMinutes * 60);
  };

  const minutesStr = String(Math.floor(timeLeft / 60)).padStart(2, "0");
  const secondsStr = String(timeLeft % 60).padStart(2, "0");

  return (
    <div className="max-w-2xl mx-auto">
      <PageHeader
        title="Focus Mode (Pomodoro)"
        description="Distraction-free timer to execute deep study sessions and log actual minutes."
      />

      <Card className="p-8 text-center bg-card border-border shadow-xl space-y-6">
        {/* Preset Selector */}
        <div className="flex justify-center gap-2">
          {[
            { label: "25/5 Standard", mins: 25 },
            { label: "50/10 Extended", mins: 50 },
            { label: "15 Sprint", mins: 15 },
          ].map((preset) => (
            <button
              key={preset.mins}
              type="button"
              onClick={() => handleSelectPreset(preset.mins)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                focusMinutes === preset.mins
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-surface-1 border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        {/* Task Linker */}
        <div className="max-w-md mx-auto">
          <label className="text-label-sm text-muted-foreground block mb-1">
            Link to Today&apos;s Task (Optional)
          </label>
          <select
            value={selectedTaskId}
            onChange={(e) => setSelectedTaskId(e.target.value)}
            disabled={isActive}
            className="w-full bg-background border border-border rounded-lg px-3 py-2 text-body-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-50"
          >
            <option value="">-- Independent Session --</option>
            {todayTasks.map((t) => (
              <option key={t.id} value={t.id}>
                {t.subjectName}: {t.title} ({t.durationMinutes} min)
              </option>
            ))}
          </select>
        </div>

        {/* Timer Circle View */}
        <div className="py-8 flex flex-col items-center justify-center">
          <div className="w-64 h-64 rounded-full border-4 border-primary/30 bg-surface-1 flex flex-col items-center justify-center shadow-2xl relative">
            <span className="text-6xl font-black font-mono text-foreground tracking-tight">
              {minutesStr}:{secondsStr}
            </span>
            <span className="text-xs text-primary font-semibold uppercase mt-2">
              {isActive ? "Deep Focus Active" : isCompleted ? "Session Complete!" : "Ready to Start"}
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
            disabled={submitting || isCompleted}
            className={`w-36 gap-2 text-label-md ${
              isActive ? "bg-amber-600 hover:bg-amber-500 text-white" : "bg-primary"
            }`}
          >
            <span className="material-symbols-outlined text-lg">
              {isActive ? "pause" : "play_arrow"}
            </span>
            {isActive ? "Pause" : "Start Focus"}
          </Button>
        </div>
      </Card>
    </div>
  );
}
