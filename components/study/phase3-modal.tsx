"use client";

import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

interface Phase3ModalProps {
  isOpen: boolean;
  title?: string;
  description?: string;
  onClose: () => void;
}

export function Phase3Modal({
  isOpen,
  title = "Phase 3 AI Roadmap Notice",
  description = "AI Study Plan Generation & Adaptive Re-scheduling will be enabled in Phase 3. Your schedule is currently structured directly from your subject exam dates, topic confidence ratings, and daily study availability.",
  onClose,
}: Phase3ModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <Card className="w-full max-w-md p-6 space-y-4 shadow-2xl relative border-primary/30 bg-card">
        <div className="flex items-center gap-3 text-primary">
          <div className="w-10 h-10 rounded-full bg-primary-muted flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-2xl">
              auto_awesome
            </span>
          </div>
          <h3 className="text-headline-md font-bold text-foreground">
            {title}
          </h3>
        </div>

        <p className="text-body-sm text-muted-foreground">{description}</p>

        <div className="flex justify-end pt-4 border-t border-border">
          <Button onClick={onClose}>Got it</Button>
        </div>
      </Card>
    </div>
  );
}
