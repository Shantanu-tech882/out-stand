export const XP_REWARDS = {
  TASK_COMPLETED: 50,
  FOCUS_SESSION: 75,
  REVIEW_COMPLETED: 40,
  QUIZ_COMPLETED: 60,
  STREAK_BONUS: 100,
} as const;

export interface AchievementDefinition {
  key: string;
  title: string;
  description: string;
  icon: string;
}

export const ACHIEVEMENTS: AchievementDefinition[] = [
  { key: "FIRST_SESSION", title: "First Steps", description: "Completed your first study session", icon: "school" },
  { key: "STREAK_3", title: "Consistency Novice", description: "Maintained a 3-day study streak", icon: "local_fire_department" },
  { key: "STREAK_7", title: "Unstoppable", description: "Maintained a 7-day study streak", icon: "whatshot" },
  { key: "TASKS_10", title: "Task Master", description: "Completed 10 study tasks", icon: "check_circle" },
  { key: "REVIEW_MASTER", title: "Memory Engine", description: "Completed 5 spaced repetition reviews", icon: "psychology" },
  { key: "FOCUS_MASTER", title: "Deep Focus", description: "Completed 3 focus pomodoro sessions", icon: "timer" },
  { key: "QUIZ_MASTER", title: "Knowledge Verified", description: "Completed your first practice quiz", icon: "quiz" },
];
