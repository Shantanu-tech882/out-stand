/**
 * lib/rate-limiter.ts
 *
 * Centralized Rate-Limiting Abstraction for SmartStudy AI (M-01 Remediation).
 *
 * Core Guarantees:
 * 1. Distributed Redis-backed limiter for production environments.
 * 2. In-memory sliding/fixed-window limiter for local development and testing.
 * 3. NO silent fallback to in-memory in production if Redis is unavailable.
 * 4. Fails closed (HTTP 503) in production if Redis is down or unconfigured.
 * 5. Memory-safe: in-memory store automatically prunes expired keys to prevent leaks.
 * 6. Trusted proxy IP resolution: extracts client IP via platform-trusted headers
 *    (x-vercel-forwarded-for, cf-connecting-ip, x-real-ip) before untrusted fallbacks.
 * 7. Key isolation: enforces namespace partitioning by authenticated user (`user:${id}`)
 *    or client IP (`ip:${ip}`).
 * 8. Strict response contract: HTTP 429 with standard headers:
 *    - Retry-After
 *    - X-RateLimit-Limit
 *    - X-RateLimit-Remaining
 */

import { NextResponse } from "next/server";

export interface RateLimitPolicy {
  readonly limit: number;      // Maximum requests allowed in window
  readonly windowMs: number;   // Window duration in milliseconds
}

export interface RateLimitResult {
  readonly allowed: boolean;
  readonly limit: number;
  readonly remaining: number;
  readonly resetMs: number;
  readonly retryAfterSec: number;
  readonly status?: 429 | 503;
  readonly error?: string;
}

export interface RateLimiterStore {
  increment(key: string, windowMs: number): Promise<{ count: number; ttlMs: number }>;
  reset?(key?: string): Promise<void>;
}

/**
 * Standard Rate Limit Policies defined by M-01 specification.
 */
export const RATE_LIMIT_POLICIES = {
  // Billing: 5 requests per minute per authenticated user
  BILLING_CREATE_ORDER: { limit: 5, windowMs: 60_000 } as const,

  // Billing: 10 requests per minute per authenticated user
  BILLING_VERIFY_PAYMENT: { limit: 10, windowMs: 60_000 } as const,

  // Auth: 15 requests per minute per trusted client IP
  AUTH_SESSION: { limit: 15, windowMs: 60_000 } as const,

  // AI generation endpoints: 20 requests per minute per authenticated user
  AI_GENERATION: { limit: 20, windowMs: 60_000 } as const,

  // AI text-to-speech narration: 20 requests per 10 minutes per authenticated user
  AI_TTS: { limit: 20, windowMs: 10 * 60_000 } as const,

  // High-frequency study CRUD & review mutations: 60 requests per minute per user
  STUDY_WRITE: { limit: 60, windowMs: 60_000 } as const,

  // Heavy analytics aggregation reads: 30 requests per minute per user
  ANALYTICS_READ: { limit: 30, windowMs: 60_000 } as const,

  // Standard authenticated read endpoints: 60 requests per minute per user
  API_READ: { limit: 60, windowMs: 60_000 } as const,

  // Community star ratings: 15 updates per hour per authenticated user
  USER_RATING: { limit: 15, windowMs: 60 * 60_000 } as const,

  // Private feedback submissions: 5 per 24 hours per authenticated user
  USER_FEEDBACK: { limit: 5, windowMs: 24 * 60 * 60_000 } as const,
} as const;

/**
 * In-Memory Rate Limiter Store (Development & Testing only).
 * Includes active pruning to prevent unbounded key growth and memory leaks.
 */
export class InMemoryRateLimiterStore implements RateLimiterStore {
  private store = new Map<string, { count: number; resetAt: number }>();
  private lastPrune = Date.now();
  private readonly maxEntries: number;

  constructor(maxEntries = 5_000) {
    this.maxEntries = maxEntries;
  }

  async increment(key: string, windowMs: number): Promise<{ count: number; ttlMs: number }> {
    const now = Date.now();
    this.maybePrune(now);

    const entry = this.store.get(key);

    if (!entry || now >= entry.resetAt) {
      const resetAt = now + windowMs;
      this.store.set(key, { count: 1, resetAt });
      return { count: 1, ttlMs: windowMs };
    }

    entry.count += 1;
    const ttlMs = Math.max(0, entry.resetAt - now);
    return { count: entry.count, ttlMs };
  }

  async reset(key?: string): Promise<void> {
    if (key) {
      this.store.delete(key);
    } else {
      this.store.clear();
    }
  }

  /**
   * Memory leak prevention: prunes expired keys periodically or when store grows large.
   */
  public pruneExpired(now = Date.now()): number {
    let pruned = 0;
    this.store.forEach((entry, k) => {
      if (now >= entry.resetAt) {
        this.store.delete(k);
        pruned++;
      }
    });
    this.lastPrune = now;
    return pruned;
  }

  public size(): number {
    return this.store.size;
  }

  private maybePrune(now: number): void {
    // Prune if store has more than half capacity or it has been over 30 seconds since last prune
    if (this.store.size > this.maxEntries / 2 || now - this.lastPrune > 30_000) {
      this.pruneExpired(now);
    }

    // Capacity cap: if still at or exceeding maxEntries, evict oldest entries (FIFO Map order) to prevent memory leaks
    if (this.store.size >= this.maxEntries) {
      const targetSize = Math.floor(this.maxEntries * 0.8);
      const keysToDelete: string[] = [];
      this.store.forEach((_, key) => {
        if (this.store.size - keysToDelete.length > targetSize) {
          keysToDelete.push(key);
        }
      });
      for (let i = 0; i < keysToDelete.length; i++) {
        this.store.delete(keysToDelete[i]);
      }
    }
  }
}

/**
 * Upstash / REST-compatible Redis Store for production distributed rate limiting.
 */
export class UpstashRedisRateLimiterStore implements RateLimiterStore {
  private restUrl: string;
  private restToken: string;
  private timeoutMs: number;

  constructor(url?: string, token?: string, timeoutMs = 2500) {
    this.restUrl = (url || process.env.UPSTASH_REDIS_REST_URL || "").trim().replace(/\/$/, "");
    this.restToken = (token || process.env.UPSTASH_REDIS_REST_TOKEN || "").trim();
    this.timeoutMs = timeoutMs;
  }

  isConfigured(): boolean {
    return Boolean(this.restUrl && this.restToken);
  }

  async increment(key: string, windowMs: number): Promise<{ count: number; ttlMs: number }> {
    if (!this.isConfigured()) {
      throw new Error("Upstash Redis REST credentials are not configured.");
    }

    // Atomic pipeline: INCR, PEXPIRE (NX), PTTL
    // Bounded timeout (default 2500ms) with explicit AbortController to fail closed promptly
    const pipelineUrl = `${this.restUrl}/pipeline`;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => {
      controller.abort(new Error(`Upstash Redis request timed out after ${this.timeoutMs}ms`));
    }, this.timeoutMs);

    let results: Array<{ result?: unknown; error?: string }>;
    try {
      const response = await fetch(pipelineUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.restToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify([
          ["INCR", key],
          ["PEXPIRE", key, windowMs, "NX"],
          ["PTTL", key],
        ]),
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`Upstash Redis pipeline failed with status ${response.status}`);
      }

      results = (await response.json()) as Array<{ result?: unknown; error?: string }>;
    } finally {
      clearTimeout(timeoutId);
    }

    if (!Array.isArray(results) || results.length < 3) {
      throw new Error("Invalid pipeline response format from Redis.");
    }

    // Check all pipeline command outputs for errors (INCR, PEXPIRE, PTTL)
    if (results[0]?.error || results[1]?.error || results[2]?.error) {
      throw new Error(
        results[0]?.error || results[1]?.error || results[2]?.error || "Redis command execution error."
      );
    }

    // Strictly validate INCR counter value — never coerce null/""/NaN/strings/arrays to 0.
    const rawCount = results[0]?.result;
    if (
      typeof rawCount !== "number" ||
      !Number.isSafeInteger(rawCount) ||
      rawCount < 0
    ) {
      throw new Error("Invalid counter value returned from Redis.");
    }
    const count = rawCount;

    const rawTtl = results[2]?.result;
    let ttlMs = typeof rawTtl === "number" ? rawTtl : Number.NaN;

    // If PTTL returned -1 (no expire), -2 (not found), or non-finite/non-positive, fall back safely to windowMs
    if (!Number.isFinite(ttlMs) || ttlMs <= 0) {
      ttlMs = windowMs;
    }

    return { count, ttlMs };
  }

  async reset(key?: string): Promise<void> {
    if (!this.isConfigured() || !key) return;
    await fetch(`${this.restUrl}/DEL/${encodeURIComponent(key)}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${this.restToken}` },
    }).catch(() => {});
  }
}

// Global default in-memory store for development/testing
let activeStoreOverride: RateLimiterStore | null = null;
const defaultMemoryStore = new InMemoryRateLimiterStore();
let hasWarnedNoRedis = false;

/**
 * Test Hook: Resets the single warning flag for unconfigured Redis.
 */
export function __resetRateLimiterWarning(): void {
  hasWarnedNoRedis = false;
}

/**
 * Test Hook: Injects or resets custom store override for deterministic tests.
 */
export function __setRateLimiterStore(store: RateLimiterStore | null): void {
  activeStoreOverride = store;
}

/**
 * Test Hook: Returns the default in-memory store for inspection.
 */
export function __getDefaultMemoryStore(): InMemoryRateLimiterStore {
  return defaultMemoryStore;
}

/**
 * Extracts trusted client IP using hosting platform's documented proxy headers.
 * Prioritizes trusted provider headers (Vercel, Cloudflare, AWS) before untrusted x-forwarded-for.
 */
export function getClientIp(request: Request): string {
  const headers = request.headers;

  // 1. Vercel deployment trusted proxy header
  const vercelIp = headers.get("x-vercel-forwarded-for");
  if (vercelIp) {
    const sanitized = sanitizeIp(vercelIp);
    if (sanitized) return sanitized;
  }

  // 2. Cloudflare trusted client IP header
  const cfIp = headers.get("cf-connecting-ip");
  if (cfIp) {
    const sanitized = sanitizeIp(cfIp);
    if (sanitized) return sanitized;
  }

  // 3. Trusted reverse-proxy real IP header
  const realIp = headers.get("x-real-ip");
  if (realIp) {
    const sanitized = sanitizeIp(realIp);
    if (sanitized) return sanitized;
  }

  // 4. Standard X-Forwarded-For header (take rightmost valid IP appended by proxy)
  const forwardedFor = headers.get("x-forwarded-for");
  if (forwardedFor) {
    const parts = forwardedFor.split(",");
    for (let i = parts.length - 1; i >= 0; i -= 1) {
      const candidate = parts[i]?.trim();
      if (!candidate) continue;
      const sanitized = sanitizeIp(candidate);
      if (sanitized) return sanitized;
    }
  }

  // Safe fallback
  return "127.0.0.1";
}

/**
 * Sanitizes and validates an IP string to prevent header injection or corrupted keys.
 */
function sanitizeIp(rawIp: string): string | null {
  if (!rawIp || typeof rawIp !== "string") return null;

  let ip = rawIp.trim();

  // Strip port if IPv4 with port (e.g. "192.168.1.1:8080")
  if (/^(\d{1,3}\.){3}\d{1,3}:\d+$/.test(ip)) {
    ip = ip.split(":")[0];
  }

  // Check IPv4 format: standard dotted-decimal
  const ipv4Regex = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
  const match = ipv4Regex.exec(ip);
  if (match) {
    const octets = [Number(match[1]), Number(match[2]), Number(match[3]), Number(match[4])];
    const valid = octets.every((o) => o >= 0 && o <= 255);
    return valid ? ip : null;
  }

  // Check IPv6 format (basic hex and colons validation)
  const ipv6Regex = /^[0-9a-fA-F:]+$/;
  if (ip.includes(":") && ipv6Regex.test(ip) && ip.length <= 45) {
    return ip.toLowerCase();
  }

  return null;
}

export interface CheckRateLimitOptions {
  store?: RateLimiterStore;
}

/**
 * Core rate limit checker.
 *
 * In Production:
 * - Requires a distributed Redis store.
 * - If Redis is unconfigured or encounters an error, FAILS CLOSED with HTTP 503.
 * - Never silently falls back to in-memory in production.
 *
 * In Development / Test:
 * - Uses in-memory store by default or custom injected store.
 */
export async function checkRateLimit(
  key: string,
  policy: RateLimitPolicy,
  options?: CheckRateLimitOptions
): Promise<RateLimitResult> {
  const isProd = process.env.NODE_ENV === "production";

  // Select store
  let store: RateLimiterStore;

  if (options?.store) {
    store = options.store;
  } else if (activeStoreOverride) {
    store = activeStoreOverride;
  } else if (isProd) {
    const redisStore = new UpstashRedisRateLimiterStore();
    if (!redisStore.isConfigured()) {
      const enforceRedis = process.env.ENFORCE_REDIS_RATE_LIMIT === "true";
      const allowMemoryFallback =
        process.env.ALLOW_IN_MEMORY_RATE_LIMIT === "true" && !enforceRedis;

      if (!allowMemoryFallback) {
        console.error("[RATE-LIMITER] Redis is not configured in production. Failing closed.");
        return {
          allowed: false,
          limit: policy.limit,
          remaining: 0,
          resetMs: Date.now() + policy.windowMs,
          retryAfterSec: Math.ceil(policy.windowMs / 1000),
          status: 503,
          error: "Service is temporarily unavailable. Please try again in a moment.",
        };
      }

      if (!hasWarnedNoRedis) {
        console.warn(
          "[RATE-LIMITER] Upstash Redis not configured; ALLOW_IN_MEMORY_RATE_LIMIT=true enabled."
        );
        hasWarnedNoRedis = true;
      }
      store = defaultMemoryStore;
    } else {
      store = redisStore;
    }
  } else {
    store = defaultMemoryStore;
  }

  try {
    const { count, ttlMs } = await store.increment(key, policy.windowMs);
    const now = Date.now();
    const effectiveTtlMs = ttlMs > 0 ? ttlMs : policy.windowMs;
    const resetMs = now + effectiveTtlMs;
    const retryAfterSec = Math.max(1, Math.ceil(effectiveTtlMs / 1000));

    if (count <= policy.limit) {
      return {
        allowed: true,
        limit: policy.limit,
        remaining: policy.limit - count,
        resetMs,
        retryAfterSec: 0,
      };
    } else {
      return {
        allowed: false,
        limit: policy.limit,
        remaining: 0,
        resetMs,
        retryAfterSec,
        status: 429,
        error: `Too many requests. Please try again in ${retryAfterSec} seconds.`,
      };
    }
  } catch (error) {
    // When a distributed store fails, fail closed with safe 503 response
    console.error(`[RATE-LIMITER] Store failure for key '${key}':`, error instanceof Error ? error.message : error);

    return {
      allowed: false,
      limit: policy.limit,
      remaining: 0,
      resetMs: Date.now() + policy.windowMs,
      retryAfterSec: Math.ceil(policy.windowMs / 1000),
      status: 503,
      error: "Service is temporarily unavailable. Please try again in a moment.",
    };
  }
}

/**
 * Creates standardized Next.js HTTP response for rejected rate-limit attempts.
 * Returns 429 (with standard headers) when rate limit is exceeded, or 503 when service is unavailable.
 */
export function createRateLimitResponse(result: RateLimitResult): NextResponse {
  if (result.status === 503) {
    return NextResponse.json(
      { error: result.error || "Service is temporarily unavailable. Please try again in a moment." },
      {
        status: 503,
        headers: {
          "Retry-After": String(result.retryAfterSec || 60),
        },
      }
    );
  }

  return NextResponse.json(
    {
      error: result.error || `Too many requests. Please try again in ${result.retryAfterSec} seconds.`,
    },
    {
      status: 429,
      headers: {
        "Retry-After": String(result.retryAfterSec),
        "X-RateLimit-Limit": String(result.limit),
        "X-RateLimit-Remaining": String(result.remaining),
      },
    }
  );
}
