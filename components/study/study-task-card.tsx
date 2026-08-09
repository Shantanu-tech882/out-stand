"use client";

import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import type { StudyTask, Priority } from "@/types";

interface StudyTaskCardProps {
  task: StudyTask;
  isLast?: boolean;
  onToggle?: (completed: boolean) => void;
}

const priorityLabels: Record<Priority, string> = {
  high: "High Priority",
  medium: "Medium Priority",
  review: "Review",
};

export function StudyTaskCard({
  task,
  isLast = false,
  onToggle,
}: StudyTaskCardProps) {
  return (
    <div
      className={cn(
        "p-6 flex items-start gap-4 hover:bg-accent/50 transition-colors group",
        !isLast && "border-b border-border",
        task.completed && "opacity-70"
      )}
    >
      <div className="mt-1">
        <Checkbox
          checked={task.completed}
          onCheckedChange={(checked) => onToggle?.(checked)}
          aria-label={`Mark "${task.title}" as ${task.completed ? "incomplete" : "complete"}`}
        />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex justify-between items-start mb-1 gap-2">
          <h4
            className={cn(
              "text-[16px] font-semibold text-foreground transition-all",
              task.completed && "line-through decoration-border text-muted-foreground"
            )}
          >
            {task.title}
          </h4>
          <Badge variant={task.completed ? "success" : task.priority}>
            {task.completed ? "Completed" : priorityLabels[task.priority]}
          </Badge>
        </div>
        <div className="flex items-center gap-3 text-label-sm text-muted-foreground">
          <span className="flex items-center gap-1">
            <span className="material-symbols-outlined text-[14px]">
              {task.subjectIcon || "book"}
            </span>
            {task.subject}
          </span>
          <span className="w-1 h-1 rounded-full bg-border" />
          <span className="flex items-center gap-1">
            <span className="material-symbols-outlined text-[14px]">
              schedule
            </span>
            {task.duration}
          </span>
        </div>
      </div>
    </div>
  );
}
