"use client";

import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

interface RescheduleTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  task: {
    id: string;
    title: string;
    subject?: string;
  } | null;
  onRescheduled?: () => void;
}

export function RescheduleTaskModal({
  isOpen,
  onClose,
  task,
  onRescheduled,
}: RescheduleTaskModalProps) {
  const [customDate, setCustomDate] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen || !task) return null;

  const handleReschedule = async (targetDate: "today" | "tomorrow" | string) => {
    setSubmitting(true);
    try {
      const res = await fetch("/api/tasks/reschedule", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          taskId: task.id,
          targetDate,
        }),
      });

      if (res.ok) {
        onClose();
        if (onRescheduled) onRescheduled();
      }
    } catch (err) {
      console.error("Failed to reschedule task:", err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <Card className="w-full max-w-md p-6 space-y-5 shadow-2xl relative border-border bg-card">
        <div className="flex justify-between items-center border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-2xl">
              edit_calendar
            </span>
            <h3 className="text-headline-md font-bold text-foreground">
              Reschedule Task
            </h3>
          </div>
          <button
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground transition-colors p-1 rounded-lg"
          >
            <span className="material-symbols-outlined text-xl">close</span>
          </button>
        </div>

        <div className="space-y-4 py-1">
          <div className="bg-accent/60 border border-border p-3.5 rounded-lg">
            <p className="text-body-sm text-muted-foreground mb-0.5">Task title:</p>
            <h4 className="text-label-md font-bold text-foreground">
              {task.title}
            </h4>
          </div>

          <p className="text-body-sm text-muted-foreground">
            Select a new target study date:
          </p>

          <div className="grid grid-cols-2 gap-3">
            <Button
              variant="secondary"
              className="justify-start gap-2 h-11"
              onClick={() => handleReschedule("today")}
              disabled={submitting}
            >
              <span className="material-symbols-outlined text-lg">today</span>
              Move to Today
            </Button>
            <Button
              variant="secondary"
              className="justify-start gap-2 h-11"
              onClick={() => handleReschedule("tomorrow")}
              disabled={submitting}
            >
              <span className="material-symbols-outlined text-lg">event_upcoming</span>
              Move to Tomorrow
            </Button>
          </div>

          <div className="pt-2 border-t border-border/50">
            <label className="block text-label-sm font-semibold text-foreground mb-2">
              Choose Custom Date
            </label>
            <div className="flex gap-2">
              <input
                type="date"
                value={customDate}
                onChange={(e) => setCustomDate(e.target.value)}
                className="flex-1 px-3 py-2 rounded-md bg-input border border-border text-foreground text-body-sm focus:outline-none focus:ring-2 focus:ring-ring"
              />
              <Button
                disabled={!customDate || submitting}
                onClick={() => handleReschedule(customDate)}
              >
                Set Date
              </Button>
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-3 border-t border-border">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
        </div>
      </Card>
    </div>
  );
}
