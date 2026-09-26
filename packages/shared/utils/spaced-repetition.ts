// Review intervals in days: Review 1 (+1d), Review 2 (+3d), Review 3 (+7d), Review 4 (+14d)
export const REVIEW_INTERVALS_DAYS = [1, 3, 7, 14] as const;

/**
 * Calculates the next review date based on the current review stage.
 * Returns null if reviewStage >= 5 (Topic Mastered).
 */
export function calculateNextReviewDate(baseDate: Date, reviewStage: number): Date | null {
  if (reviewStage >= 5) {
    return null;
  }
  const stageIndex = Math.max(0, Math.min(reviewStage - 1, REVIEW_INTERVALS_DAYS.length - 1));
  const daysToAdd = REVIEW_INTERVALS_DAYS[stageIndex] || 1;

  const targetDate = new Date(baseDate.getTime() + daysToAdd * 86400000);
  const dateStr = targetDate.toISOString().split("T")[0];
  return new Date(dateStr + "T00:00:00.000Z");
}
