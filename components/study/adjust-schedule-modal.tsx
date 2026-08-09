"use client";

import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

interface AdjustScheduleModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved?: () => void;
}

export function AdjustScheduleModal({
  isOpen,
  onClose,
  onSaved,
}: AdjustScheduleModalProps) {
  const [weekdayMinutes, setWeekdayMinutes] = useState(60);
  const [weekendMinutes, setWeekendMinutes] = useState(120);
  const [preferredPeriod, setPreferredPeriod] = useState<
    "MORNING" | "AFTERNOON" | "EVENING" | "NIGHT" | "FLEXIBLE"
  >("FLEXIBLE");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setLoading(true);
      setError(null);
      fetch("/api/schedule")
        .then((res) => res.json())
        .then((data) => {
          if (data) {
            setWeekdayMinutes(data.weekdayMinutes || 60);
            setWeekendMinutes(data.weekendMinutes || 120);
            setPreferredPeriod(data.preferredPeriod || "FLEXIBLE");
          }
        })
        .catch((err) => {
          console.error(err);
          setError("Failed to load current schedule settings.");
        })
        .finally(() => setLoading(false));
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/schedule", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          weekdayMinutes,
          weekendMinutes,
          preferredPeriod,
        }),
      });

      if (!res.ok) {
        throw new Error("Failed to save schedule");
      }

      onSaved?.();
      onClose();
    } catch (err) {
      console.error(err);
      setError("An error occurred saving your preferences.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <Card className="w-full max-w-lg p-6 space-y-6 shadow-2xl relative border-border bg-card">
        <div className="flex justify-between items-center border-b border-border pb-4">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-2xl">
              schedule
            </span>
            <h3 className="text-headline-md font-bold text-foreground">
              Adjust Study Schedule
            </h3>
          </div>
          <button
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground transition-colors p-1 rounded-lg"
          >
            <span className="material-symbols-outlined text-xl">close</span>
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-destructive-container/20 border border-destructive/30 text-destructive text-body-sm">
            {error}
          </div>
        )}

        {loading ? (
          <div className="py-8 text-center text-muted-foreground animate-pulse">
            Loading schedule preferences...
          </div>
        ) : (
          <div className="space-y-5">
            <div>
              <label className="block text-label-md text-foreground mb-1">
                Weekday Study Commitment:{" "}
                <span className="text-primary font-bold">
                  {weekdayMinutes} min / day
                </span>
              </label>
              <input
                type="range"
                min="15"
                max="360"
                step="15"
                value={weekdayMinutes}
                onChange={(e) => setWeekdayMinutes(Number(e.target.value))}
                className="w-full accent-primary cursor-pointer"
              />
              <div className="flex justify-between text-label-sm text-muted-foreground mt-1">
                <span>15m</span>
                <span>3h</span>
                <span>6h</span>
              </div>
            </div>

            <div>
              <label className="block text-label-md text-foreground mb-1">
                Weekend Study Commitment:{" "}
                <span className="text-primary font-bold">
                  {weekendMinutes} min / day
                </span>
              </label>
              <input
                type="range"
                min="15"
                max="480"
                step="15"
                value={weekendMinutes}
                onChange={(e) => setWeekendMinutes(Number(e.target.value))}
                className="w-full accent-primary cursor-pointer"
              />
              <div className="flex justify-between text-label-sm text-muted-foreground mt-1">
                <span>15m</span>
                <span>4h</span>
                <span>8h</span>
              </div>
            </div>

            <div>
              <label className="block text-label-md text-foreground mb-2">
                Preferred Peak Study Period
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {(
                  [
                    { key: "MORNING", label: "Morning" },
                    { key: "AFTERNOON", label: "Afternoon" },
                    { key: "EVENING", label: "Evening" },
                    { key: "NIGHT", label: "Night" },
                    { key: "FLEXIBLE", label: "Flexible" },
                  ] as const
                ).map((p) => (
                  <Button
                    key={p.key}
                    type="button"
                    variant={preferredPeriod === p.key ? "primary" : "secondary"}
                    size="sm"
                    onClick={() => setPreferredPeriod(p.key)}
                    className="w-full"
                  >
                    {p.label}
                  </Button>
                ))}
              </div>
            </div>
          </div>
        )}

        <div className="flex justify-end gap-3 pt-4 border-t border-border">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={loading || saving}>
            {saving ? "Saving..." : "Save Preferences"}
          </Button>
        </div>
      </Card>
    </div>
  );
}
