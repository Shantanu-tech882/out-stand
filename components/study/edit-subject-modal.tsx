"use client";

import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { AppIcon } from "@/components/ui/app-icon";

interface EditSubjectModalProps {
  isOpen: boolean;
  subjectId: string;
  initialName: string;
  initialExamDate: string; // ISO date or YYYY-MM-DD
  onClose: () => void;
  onSaved?: (updatedName: string, updatedExamDate: string) => void;
}

export function EditSubjectModal({
  isOpen,
  subjectId,
  initialName,
  initialExamDate,
  onClose,
  onSaved,
}: EditSubjectModalProps) {
  const [name, setName] = useState(initialName);
  const [examDate, setExamDate] = useState(
    initialExamDate ? new Date(initialExamDate).toISOString().split("T")[0] : ""
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setName(initialName);
    if (initialExamDate) {
      try {
        setExamDate(new Date(initialExamDate).toISOString().split("T")[0]);
      } catch {
        setExamDate(initialExamDate);
      }
    }
  }, [initialName, initialExamDate, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !examDate) return;

    setLoading(true);
    setError(null);

    try {
      const res = await fetch(`/api/subjects/${subjectId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), examDate }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to update subject");
      }

      onSaved?.(data.name, data.examDate);
      onClose();
    } catch (err: unknown) {
      console.error(err);
      setError(
        err instanceof Error ? err.message : "Failed to update subject."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <Card className="w-full max-w-md p-6 space-y-5 shadow-2xl relative border-border bg-card">
        <div className="flex justify-between items-center border-b border-border pb-3">
          <h3 className="text-headline-md font-bold text-foreground">
            Edit Subject Details
          </h3>
          <button
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground transition-colors p-1 rounded-lg"
          >
            <AppIcon name="close" className="text-xl" />
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-destructive-container/20 border border-destructive/30 text-destructive text-body-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <label className="block text-label-md text-foreground">
              Subject Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full px-4 py-3 rounded-lg bg-input border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring text-body-sm"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-label-md text-foreground">
              Exam Date
            </label>
            <input
              type="date"
              value={examDate}
              onChange={(e) => setExamDate(e.target.value)}
              required
              className="w-full px-4 py-3 rounded-lg bg-input border border-border text-foreground text-body-sm focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-border">
            <Button
              type="button"
              variant="secondary"
              onClick={onClose}
              disabled={loading}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={!name.trim() || !examDate || loading}
            >
              {loading ? "Updating..." : "Save Changes"}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
