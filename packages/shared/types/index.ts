/** Priority levels for study tasks */
export type Priority = "high" | "medium" | "review";
export type PriorityLevel = "HIGH" | "MEDIUM" | "REVIEW";

/** A single study task for the daily plan */
export interface StudyTask {
  id: string;
  title: string;
  subject: string;
  subjectIcon: string;
  duration: string;
  priority: Priority;
  completed: boolean;
}

/** A subject with progress tracking */
export interface Subject {
  id: string;
  name: string;
  icon: string;
  examDate: string;
  daysUntilExam: number;
  progress: number;
  statusMessage: string;
  statusType: "warning" | "success" | "info";
}

/** Daily progress summary */
export interface DailyProgress {
  completed: number;
  total: number;
  streak: number;
}
