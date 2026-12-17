"use client";

import { cn, formatAcademicName } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import type { StudyTask, Priority } from "@smartstudy/shared";

interface StudyTaskCardProps {
  task: StudyTask;
  isLast?: boolean;
  onToggle?: (completed: boolean) => void;
  onStartSession?: () => void;
  onReschedule?: () => void;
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
  onStartSession,
  onReschedule,
}: StudyTaskCardProps) {
  return (
    <div
      className={cn(
        "p-5 flex items-start gap-4 hover:bg-accent/40 transition-colors group",
        !isLast && "border-b border-border",
        task.completed && "opacity-70"
      )}
    >
      <div className="mt-1">
        <Checkbox
          checked={task.completed}
          onCheckedChange={(checked) => onToggle?.(Boolean(checked))}
          aria-label={`Mark "${task.title}" as ${task.completed ? "incomplete" : "complete"}`}
        />
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex justify-between items-start mb-1 gap-2">
          <h4
            className={cn(
              "text-[16px] font-bold text-foreground transition-all",
              task.completed && "line-through decoration-border text-muted-foreground"
            )}
          >
            {formatAcademicName(task.title)}
          </h4>
          <Badge variant={task.completed ? "success" : task.priority}>
            {task.completed ? "Completed" : priorityLabels[task.priority]}
          </Badge>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 mt-2">
          <div className="flex items-center gap-3 text-label-sm text-muted-foreground">
            <span className="flex items-center gap-1 font-medium text-foreground/90">
              <span className="material-symbols-outlined text-[14px]">
                {task.subjectIcon || "book"}
              </span>
              {formatAcademicName(task.subject)}
            </span>
            <span className="w-1 h-1 rounded-full bg-border" />
            <span className="flex items-center gap-1">
              <span className="material-symbols-outlined text-[14px]">
                schedule
              </span>
              {task.duration}
            </span>
          </div>

          <div className="flex items-center gap-2 opacity-90 group-hover:opacity-100 transition-opacity">
            {!task.completed && onStartSession && (
              <button
                onClick={onStartSession}
                className="text-xs text-primary hover:underline font-semibold flex items-center gap-0.5 bg-primary/10 hover:bg-primary/20 px-2.5 py-1 rounded transition-colors"
                title="Start Study Session"
              >
                <span className="material-symbols-outlined text-sm">play_arrow</span>
                Start
              </button>
            )}

            {onReschedule && (
              <button
                onClick={onReschedule}
                className="text-xs text-muted-foreground hover:text-foreground font-medium flex items-center gap-0.5 px-2 py-1 rounded hover:bg-accent transition-colors"
                title="Reschedule Task"
              >
                <span className="material-symbols-outlined text-sm">edit_calendar</span>
                Move
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
