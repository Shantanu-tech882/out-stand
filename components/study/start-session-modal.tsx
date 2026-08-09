"use client";

import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface StartSessionModalProps {
  isOpen: boolean;
  onClose: () => void;
  task: {
    id: string;
    title: string;
    subject: string;
    durationMinutes: number;
  } | null;
  onSessionComplete?: () => void;
}

export function StartSessionModal({
  isOpen,
  onClose,
  task,
  onSessionComplete,
}: StartSessionModalProps) {
  const [actualMinutes, setActualMinutes] = useState<number>(
    task?.durationMinutes || 30
  );
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen || !task) return null;

  const handleFinishSession = async (markComplete: boolean) => {
    setSubmitting(true);
    try {
      const res = await fetch("/api/tasks/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          taskId: task.id,
          actualMinutes,
          completed: markComplete,
        }),
      });

      if (res.ok) {
        onClose();
        if (onSessionComplete) onSessionComplete();
      }
    } catch (err) {
      console.error("Failed to record study session:", err);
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
              timer
            </span>
            <h3 className="text-headline-md font-bold text-foreground">
              Study Session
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
          <div className="bg-accent/60 border border-border p-4 rounded-lg space-y-1">
            <Badge variant="medium" className="mb-1">
              {task.subject}
            </Badge>
            <h4 className="text-label-lg font-bold text-foreground">
              {task.title}
            </h4>
            <p className="text-body-sm text-muted-foreground">
              Target duration: {task.durationMinutes} minutes
            </p>
          </div>

          <div>
            <label className="block text-label-sm font-semibold text-foreground mb-2">
              Recorded Study Duration (Minutes)
            </label>
            <div className="flex items-center gap-2">
              {[15, 30, 45, 60].map((mins) => (
                <Button
                  key={mins}
                  type="button"
                  variant={actualMinutes === mins ? "primary" : "secondary"}
                  size="sm"
                  onClick={() => setActualMinutes(mins)}
                  className="flex-1"
                >
                  {mins}m
                </Button>
              ))}
            </div>
            <div className="mt-3 flex items-center gap-2">
              <span className="text-body-sm text-muted-foreground">Custom:</span>
              <input
                type="number"
                min="5"
                max="360"
                value={actualMinutes}
                onChange={(e) => setActualMinutes(parseInt(e.target.value) || 0)}
                className="w-24 px-3 py-1.5 rounded-md bg-input border border-border text-foreground text-body-sm focus:outline-none focus:ring-2 focus:ring-ring"
              />
              <span className="text-body-sm text-muted-foreground">mins</span>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-3 border-t border-border">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            variant="secondary"
            onClick={() => handleFinishSession(false)}
            disabled={submitting}
          >
            Log Time Only
          </Button>
          <Button
            onClick={() => handleFinishSession(true)}
            disabled={submitting}
          >
            {submitting ? "Saving..." : "Log & Complete"}
          </Button>
        </div>
      </Card>
    </div>
  );
}
