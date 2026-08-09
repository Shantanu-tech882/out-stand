/**
 * SmartStudy AI — Static Mock Data
 *
 * This file contains ONLY static placeholder data for the Phase 1 UI shell.
 * It does NOT represent real database data, API responses, or AI output.
 * All data here will be replaced by real backend integration in later phases.
 */

import type { StudyTask, Subject, DailyProgress } from "@/types";

export const MOCK_STUDENT_NAME = "Alex";

export const MOCK_DAYS_UNTIL_EXAM = 18;

export const MOCK_STUDY_TASKS: StudyTask[] = [
  {
    id: "task-1",
    title: "Linked Lists",
    subject: "Data Structures",
    subjectIcon: "category",
    duration: "45 min",
    priority: "high",
    completed: false,
  },
  {
    id: "task-2",
    title: "Probability Basics",
    subject: "Mathematics",
    subjectIcon: "functions",
    duration: "30 min",
    priority: "medium",
    completed: false,
  },
  {
    id: "task-3",
    title: "Python Functions",
    subject: "Programming",
    subjectIcon: "terminal",
    duration: "40 min",
    priority: "review",
    completed: true,
  },
];

export const MOCK_SUBJECTS: Subject[] = [
  {
    id: "subject-1",
    name: "Data Structures",
    icon: "account_tree",
    examDate: "18 Sep",
    daysUntilExam: 32,
    progress: 62,
    statusMessage: "4 weak topics identified",
    statusType: "warning",
  },
  {
    id: "subject-2",
    name: "Linear Algebra",
    icon: "functions",
    examDate: "05 Oct",
    daysUntilExam: 49,
    progress: 45,
    statusMessage: "On track with study plan",
    statusType: "success",
  },
];

export const MOCK_DAILY_PROGRESS: DailyProgress = {
  completed: 1,
  total: 3,
  streak: 5,
};

export const MOCK_EXAM_READINESS = 68;

export const MOCK_STUDY_INSIGHT = {
  message:
    "Based on your recent performance, dedicating 15 extra minutes to **Data Structures** could improve your projected exam score.",
  highlightSubject: "Data Structures",
};
