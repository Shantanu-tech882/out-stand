/**
 * lib/ratings/validation.ts
 *
 * Pure, client-safe validation constants & aggregation helpers for
 * OUT-STAND's private feedback and 24-hour community rating system.
 */

export const MIN_PUBLIC_RATINGS = 5;
export const SNAPSHOT_TTL_MS = 24 * 60 * 60 * 1000;
export const FEEDBACK_MIN_LENGTH = 10;
export const FEEDBACK_MAX_LENGTH = 1500;
export const MAX_PAGE_PATH_LENGTH = 120;

export const FEEDBACK_CATEGORIES = [
  "GENERAL",
  "AI_TUTOR",
  "FOCUS_PLANNER",
  "BUG_REPORT",
  "FEATURE_REQUEST",
] as const;

export type FeedbackCategoryKey = (typeof FEEDBACK_CATEGORIES)[number];

export const FEEDBACK_CATEGORY_LABELS: Record<FeedbackCategoryKey, string> = {
  GENERAL: "General",
  AI_TUTOR: "AI Tutor",
  FOCUS_PLANNER: "Focus & Planner",
  BUG_REPORT: "Bug Report",
  FEATURE_REQUEST: "Feature Request",
};

export interface RatingCounts {
  star1Count: number;
  star2Count: number;
  star3Count: number;
  star4Count: number;
  star5Count: number;
}

export interface RatingDistribution {
  1: number;
  2: number;
  3: number;
  4: number;
  5: number;
}

export interface RatingAggregate {
  averageRating: number;
  totalRatings: number;
  distribution: RatingDistribution;
  meetsThreshold: boolean;
}

export interface RatingSnapshotLike extends RatingCounts {
  totalRatings: number;
  averageRating: number;
  computedAt: Date | string;
  nextRefreshAt: Date | string;
}

export interface PublicRatingSummary {
  meetsThreshold: boolean;
  minThreshold: number;
  totalRatings: number;
  averageRating: number | null;
  distribution: RatingDistribution | null;
  computedAt: string;
  nextRefreshAt: string;
}

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: string };

function safeCount(raw: number): number {
  if (!Number.isFinite(raw) || raw < 0) return 0;
  return Math.floor(raw);
}

export function validateRatingValue(raw: unknown): ValidationResult<number> {
  if (typeof raw !== "number" || !Number.isInteger(raw) || raw < 1 || raw > 5) {
    return {
      ok: false,
      error: "Please select a whole-number rating between 1 and 5 stars.",
    };
  }
  return { ok: true, value: raw };
}

export function validateFeedbackCategory(
  raw: unknown
): ValidationResult<FeedbackCategoryKey> {
  if (typeof raw !== "string") {
    return { ok: false, error: "Please choose a valid feedback category." };
  }
  const normalized = raw.trim().toUpperCase();
  if ((FEEDBACK_CATEGORIES as readonly string[]).includes(normalized)) {
    return { ok: true, value: normalized as FeedbackCategoryKey };
  }
  return { ok: false, error: "Please choose a valid feedback category." };
}

export function validateFeedbackMessage(raw: unknown): ValidationResult<string> {
  if (typeof raw !== "string") {
    return { ok: false, error: "Please enter your feedback message." };
  }
  const trimmed = raw.trim();
  if (trimmed.length < FEEDBACK_MIN_LENGTH) {
    return {
      ok: false,
      error: `Feedback must be at least ${FEEDBACK_MIN_LENGTH} characters long.`,
    };
  }
  if (trimmed.length > FEEDBACK_MAX_LENGTH) {
    return {
      ok: false,
      error: `Feedback must be ${FEEDBACK_MAX_LENGTH} characters or fewer.`,
    };
  }
  return { ok: true, value: trimmed };
}

export function sanitizeFeedbackPagePath(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed || !trimmed.startsWith("/") || trimmed.startsWith("//")) {
    return null;
  }
  if (/\s/.test(trimmed)) return null;
  return trimmed.slice(0, MAX_PAGE_PATH_LENGTH);
}

/**
 * Computes exact 1-decimal weighted average rating, distribution counts (1..5),
 * and threshold flag (`>= 5` verified accounts).
 */
export function computeRatingAggregate(counts: RatingCounts): RatingAggregate {
  const star1 = safeCount(counts.star1Count);
  const star2 = safeCount(counts.star2Count);
  const star3 = safeCount(counts.star3Count);
  const star4 = safeCount(counts.star4Count);
  const star5 = safeCount(counts.star5Count);

  const totalRatings = star1 + star2 + star3 + star4 + star5;
  const weightedSum = star1 * 1 + star2 * 2 + star3 * 3 + star4 * 4 + star5 * 5;
  const averageRating =
    totalRatings > 0 ? Math.round((weightedSum / totalRatings) * 10) / 10 : 0;

  return {
    averageRating,
    totalRatings,
    distribution: {
      1: star1,
      2: star2,
      3: star3,
      4: star4,
      5: star5,
    },
    meetsThreshold: totalRatings >= MIN_PUBLIC_RATINGS,
  };
}

/**
 * Privacy-safe public projection of a RatingSnapshot.
 * When `totalRatings < 5`, redacts `averageRating` and `distribution` to `null`
 * so early individual ratings cannot be inferred.
 */
export function toPublicRatingSummary(
  snapshot: RatingSnapshotLike
): PublicRatingSummary {
  const aggregate = computeRatingAggregate(snapshot);
  const computedDate =
    snapshot.computedAt instanceof Date
      ? snapshot.computedAt
      : new Date(snapshot.computedAt);
  const nextRefreshDate =
    snapshot.nextRefreshAt instanceof Date
      ? snapshot.nextRefreshAt
      : new Date(snapshot.nextRefreshAt);

  if (!aggregate.meetsThreshold) {
    return {
      meetsThreshold: false,
      minThreshold: MIN_PUBLIC_RATINGS,
      totalRatings: aggregate.totalRatings,
      averageRating: null,
      distribution: null,
      computedAt: computedDate.toISOString(),
      nextRefreshAt: nextRefreshDate.toISOString(),
    };
  }

  return {
    meetsThreshold: true,
    minThreshold: MIN_PUBLIC_RATINGS,
    totalRatings: aggregate.totalRatings,
    averageRating: aggregate.averageRating,
    distribution: aggregate.distribution,
    computedAt: computedDate.toISOString(),
    nextRefreshAt: nextRefreshDate.toISOString(),
  };
}
