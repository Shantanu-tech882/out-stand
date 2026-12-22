/**
 * lib/ratings/rating-snapshot.ts
 *
 * Server-only 24-hour RatingSnapshot engine.
 * Aggregates UserRating rows once per 24h window, optionally coordinated
 * via a short Upstash Redis NX lock with graceful DB fallback.
 */

import crypto from "node:crypto";
import { prisma } from "@/lib/prisma";
import {
  MIN_PUBLIC_RATINGS,
  SNAPSHOT_TTL_MS,
  computeRatingAggregate,
  toPublicRatingSummary,
  type RatingCounts,
  type RatingSnapshotLike,
} from "@/lib/ratings/validation";

export { MIN_PUBLIC_RATINGS, SNAPSHOT_TTL_MS, toPublicRatingSummary };

export const DAILY_SNAPSHOT_ID = "daily";
const REDIS_LOCK_KEY = "lock:ratings:daily-refresh";
const REDIS_LOCK_TTL_MS = 30_000;
const REDIS_TIMEOUT_MS = 2_000;

export interface RatingSnapshotRecord extends RatingSnapshotLike {
  id: string;
  updatedAt: Date;
}

export function shouldRefreshRatingSnapshot(
  snapshot: Pick<RatingSnapshotLike, "nextRefreshAt"> | null | undefined,
  now: Date = new Date()
): boolean {
  if (!snapshot) return true;
  const nextRefresh =
    snapshot.nextRefreshAt instanceof Date
      ? snapshot.nextRefreshAt
      : new Date(snapshot.nextRefreshAt);
  if (!Number.isFinite(nextRefresh.getTime())) return true;
  return now.getTime() >= nextRefresh.getTime();
}

function getUpstashConfig(): { url: string; token: string } | null {
  const url = (process.env.UPSTASH_REDIS_REST_URL || "").trim().replace(/\/$/, "");
  const token = (process.env.UPSTASH_REDIS_REST_TOKEN || "").trim();
  if (!url || !token) return null;
  return { url, token };
}

async function tryAcquireRedisLock(lockValue: string): Promise<"acquired" | "busy" | "unavailable"> {
  const cfg = getUpstashConfig();
  if (!cfg) return "unavailable";

  try {
    const res = await fetch(`${cfg.url}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${cfg.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([["SET", REDIS_LOCK_KEY, lockValue, "PX", REDIS_LOCK_TTL_MS, "NX"]]),
      signal: AbortSignal.timeout(REDIS_TIMEOUT_MS),
    });

    if (!res.ok) return "unavailable";
    const json = (await res.json()) as Array<{ result?: unknown; error?: string }>;
    if (!Array.isArray(json) || json[0]?.error) return "unavailable";
    return json[0]?.result === "OK" ? "acquired" : "busy";
  } catch {
    return "unavailable";
  }
}

async function releaseRedisLock(lockValue: string): Promise<void> {
  const cfg = getUpstashConfig();
  if (!cfg) return;

  // Release only if the lock token still belongs to this worker
  const compareAndDelScript =
    'if redis.call("get", KEYS[1]) == ARGV[1] then return redis.call("del", KEYS[1]) else return 0 end';

  try {
    await fetch(`${cfg.url}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${cfg.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([["EVAL", compareAndDelScript, "1", REDIS_LOCK_KEY, lockValue]]),
      signal: AbortSignal.timeout(REDIS_TIMEOUT_MS),
    });
  } catch {
    // Lock auto-expires after 30s if release fails
  }
}

/**
 * Pure injectable resolver so tests can deterministically verify 24h gating
 * without connecting to PostgreSQL or Redis.
 */
export async function resolveDailyRatingSnapshot<T extends Pick<RatingSnapshotLike, "nextRefreshAt">>(params: {
  now?: Date;
  readSnapshot: () => Promise<T | null>;
  recompute: (now: Date) => Promise<T>;
  acquireLock?: () => Promise<"acquired" | "busy" | "unavailable">;
  releaseLock?: () => Promise<void>;
}): Promise<T> {
  const now = params.now ?? new Date();
  const existing = await params.readSnapshot();

  if (existing && !shouldRefreshRatingSnapshot(existing, now)) {
    return existing;
  }

  const lockState = params.acquireLock
    ? await params.acquireLock()
    : "unavailable";

  if (lockState === "busy" && existing) {
    return existing;
  }

  try {
    return await params.recompute(now);
  } finally {
    if (lockState === "acquired" && params.releaseLock) {
      await params.releaseLock();
    }
  }
}

/**
 * Aggregates all real UserRating rows via Prisma groupBy and upserts the
 * singleton RatingSnapshot ("daily") with nextRefreshAt = now + 24 hours.
 */
export async function recomputeDailyRatingSnapshot(
  now: Date = new Date()
): Promise<RatingSnapshotRecord> {
  const grouped = await prisma.userRating.groupBy({
    by: ["rating"],
    _count: { _all: true },
  });

  const counts: RatingCounts = {
    star1Count: 0,
    star2Count: 0,
    star3Count: 0,
    star4Count: 0,
    star5Count: 0,
  };

  for (const row of grouped) {
    const count = row._count._all;
    if (row.rating === 1) counts.star1Count = count;
    else if (row.rating === 2) counts.star2Count = count;
    else if (row.rating === 3) counts.star3Count = count;
    else if (row.rating === 4) counts.star4Count = count;
    else if (row.rating === 5) counts.star5Count = count;
  }

  const aggregate = computeRatingAggregate(counts);
  const nextRefreshAt = new Date(now.getTime() + SNAPSHOT_TTL_MS);

  return prisma.ratingSnapshot.upsert({
    where: { id: DAILY_SNAPSHOT_ID },
    create: {
      id: DAILY_SNAPSHOT_ID,
      averageRating: aggregate.averageRating,
      totalRatings: aggregate.totalRatings,
      star1Count: counts.star1Count,
      star2Count: counts.star2Count,
      star3Count: counts.star3Count,
      star4Count: counts.star4Count,
      star5Count: counts.star5Count,
      computedAt: now,
      nextRefreshAt,
    },
    update: {
      averageRating: aggregate.averageRating,
      totalRatings: aggregate.totalRatings,
      star1Count: counts.star1Count,
      star2Count: counts.star2Count,
      star3Count: counts.star3Count,
      star4Count: counts.star4Count,
      star5Count: counts.star5Count,
      computedAt: now,
      nextRefreshAt,
    },
  });
}

/**
 * Returns the cached 24-hour RatingSnapshot. Recomputes only when missing or
 * strictly past `nextRefreshAt`, using a short Redis NX lock when available.
 */
export async function getDailyRatingSnapshot(
  now: Date = new Date()
): Promise<RatingSnapshotRecord> {
  const lockValue = crypto.randomUUID();
  return resolveDailyRatingSnapshot({
    now,
    readSnapshot: () =>
      prisma.ratingSnapshot.findUnique({ where: { id: DAILY_SNAPSHOT_ID } }),
    recompute: recomputeDailyRatingSnapshot,
    acquireLock: () => tryAcquireRedisLock(lockValue),
    releaseLock: () => releaseRedisLock(lockValue),
  });
}
