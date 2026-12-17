/**
 * tests/security/m01-rate-limiting.test.ts
 *
 * M-01 Rate Limiting Security Regression Test Suite.
 *
 * Validates the 13 required security scenarios:
 *  1. Requests below the limit are allowed.
 *  2. The next request beyond the limit receives 429.
 *  3. Retry-After and rate-limit headers are correct.
 *  4. Expired windows permit new requests.
 *  5. Different users have isolated counters.
 *  6. Different trusted IP addresses have isolated counters.
 *  7. Untrusted forwarded headers cannot manipulate IP identity.
 *  8. Production Redis failures fail closed (HTTP 503).
 *  9. Local development can use the in-memory implementation.
 * 10. Redis-backed counters are shared across limiter instances.
 * 11. Excessive billing requests are rejected before Razorpay order creation.
 * 12. Excessive AI requests are rejected before external AI provider calls.
 * 13. Authentication and payment verification behavior remains unchanged.
 */

import assert from "node:assert";
import {
  checkRateLimit,
  createRateLimitResponse,
  getClientIp,
  InMemoryRateLimiterStore,
  RATE_LIMIT_POLICIES,
  RateLimiterStore,
  UpstashRedisRateLimiterStore,
  __setRateLimiterStore,
} from "../../lib/rate-limiter";
import * as createOrderRoute from "../../app/api/billing/create-order/route";
import * as verifyPaymentRoute from "../../app/api/billing/verify-payment/route";
import * as sessionRoute from "../../app/api/auth/session/route";
import * as tutorRoute from "../../app/api/ai/tutor/route";
import { __setTestTokenVerifier } from "../../lib/firebase/admin";

interface TestStats {
  passed: number;
  failed: number;
}

const stats: TestStats = { passed: 0, failed: 0 };

async function runTest(name: string, fn: () => Promise<void>) {
  process.stdout.write(`TEST [${name}] ... `);
  try {
    await fn();
    console.log("PASSED");
    stats.passed++;
  } catch (err: any) {
    console.log("FAILED");
    console.error("  Error:", err.message);
    stats.failed++;
  }
}

function createMockJwt(payload: Record<string, unknown>): string {
  const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = "mock_crypto_signature_bytes";
  return `${header}.${body}.${signature}`;
}

const validFirebaseToken = createMockJwt({
  iss: "https://securetoken.google.com/smartstudy-ai",
  aud: "smartstudy-ai",
  sub: "usr_rate_limit_test",
  email: "ratelimit-test@example.com",
  email_verified: true,
});

// Mock shared store simulating Redis for distributed tests
class MockRedisStore implements RateLimiterStore {
  public data = new Map<string, { count: number; expiresAt: number }>();

  async increment(key: string, windowMs: number): Promise<{ count: number; ttlMs: number }> {
    const now = Date.now();
    const entry = this.data.get(key);
    if (!entry || now >= entry.expiresAt) {
      const expiresAt = now + windowMs;
      this.data.set(key, { count: 1, expiresAt });
      return { count: 1, ttlMs: windowMs };
    }
    entry.count += 1;
    return { count: entry.count, ttlMs: Math.max(0, entry.expiresAt - now) };
  }

  async reset(key?: string): Promise<void> {
    if (key) this.data.delete(key);
    else this.data.clear();
  }
}

function setNodeEnv(val: string | undefined) {
  (process.env as Record<string, string | undefined>)["NODE_ENV"] = val;
}

async function main() {
  console.log("================================================================================");
  console.log("SmartStudy AI — M-01 Rate Limiting Security Regression Test Suite");
  console.log("================================================================================\n");

  const originalNodeEnv = process.env.NODE_ENV;
  setNodeEnv("test");

  try {
    // -------------------------------------------------------------------------
    // Scenario 1: Requests below the limit are allowed.
    // -------------------------------------------------------------------------
    await runTest("1. Requests below limit are allowed", async () => {
      const memoryStore = new InMemoryRateLimiterStore();
      const policy = { limit: 3, windowMs: 60_000 };
      const key = "test:user_below_limit";

      const r1 = await checkRateLimit(key, policy, { store: memoryStore });
      assert.strictEqual(r1.allowed, true);
      assert.strictEqual(r1.remaining, 2);

      const r2 = await checkRateLimit(key, policy, { store: memoryStore });
      assert.strictEqual(r2.allowed, true);
      assert.strictEqual(r2.remaining, 1);

      const r3 = await checkRateLimit(key, policy, { store: memoryStore });
      assert.strictEqual(r3.allowed, true);
      assert.strictEqual(r3.remaining, 0);
    });

    // -------------------------------------------------------------------------
    // Scenario 2: The next request beyond the limit receives 429.
    // -------------------------------------------------------------------------
    await runTest("2. Request beyond limit receives 429", async () => {
      const memoryStore = new InMemoryRateLimiterStore();
      const policy = { limit: 2, windowMs: 60_000 };
      const key = "test:user_exceed_limit";

      await checkRateLimit(key, policy, { store: memoryStore });
      await checkRateLimit(key, policy, { store: memoryStore });

      const r3 = await checkRateLimit(key, policy, { store: memoryStore });
      assert.strictEqual(r3.allowed, false);
      assert.strictEqual(r3.status, 429);
      assert.strictEqual(r3.remaining, 0);
      assert.ok(r3.retryAfterSec > 0);

      const response = createRateLimitResponse(r3);
      assert.strictEqual(response.status, 429);
      const json = await response.json();
      assert.ok(json.error.includes("Too many requests"));
    });

    // -------------------------------------------------------------------------
    // Scenario 3: Retry-After and rate-limit headers are correct.
    // -------------------------------------------------------------------------
    await runTest("3. Retry-After and rate-limit headers are correct", async () => {
      const memoryStore = new InMemoryRateLimiterStore();
      const policy = { limit: 5, windowMs: 30_000 };
      const key = "test:headers_check";

      for (let i = 0; i < 5; i++) {
        await checkRateLimit(key, policy, { store: memoryStore });
      }

      const blocked = await checkRateLimit(key, policy, { store: memoryStore });
      const response = createRateLimitResponse(blocked);

      assert.strictEqual(response.status, 429);
      assert.strictEqual(response.headers.get("X-RateLimit-Limit"), "5");
      assert.strictEqual(response.headers.get("X-RateLimit-Remaining"), "0");
      const retryAfter = Number(response.headers.get("Retry-After"));
      assert.ok(!isNaN(retryAfter) && retryAfter > 0 && retryAfter <= 30);
    });

    // -------------------------------------------------------------------------
    // Scenario 4: Expired windows permit new requests.
    // -------------------------------------------------------------------------
    await runTest("4. Expired windows permit new requests", async () => {
      const memoryStore = new InMemoryRateLimiterStore();
      // Very small window (50ms)
      const policy = { limit: 1, windowMs: 50 };
      const key = "test:expired_window";

      const r1 = await checkRateLimit(key, policy, { store: memoryStore });
      assert.strictEqual(r1.allowed, true);

      const r2 = await checkRateLimit(key, policy, { store: memoryStore });
      assert.strictEqual(r2.allowed, false);

      // Wait for window to expire
      await new Promise((resolve) => setTimeout(resolve, 60));

      const r3 = await checkRateLimit(key, policy, { store: memoryStore });
      assert.strictEqual(r3.allowed, true, "Expired window must allow request");
      assert.strictEqual(r3.remaining, 0);
    });

    // -------------------------------------------------------------------------
    // Scenario 5: Different users have isolated counters.
    // -------------------------------------------------------------------------
    await runTest("5. Different users have isolated counters", async () => {
      const memoryStore = new InMemoryRateLimiterStore();
      const policy = { limit: 1, windowMs: 60_000 };

      const userA = "user:student_alice";
      const userB = "user:student_bob";

      const rA1 = await checkRateLimit(userA, policy, { store: memoryStore });
      assert.strictEqual(rA1.allowed, true);

      // User A exhausted
      const rA2 = await checkRateLimit(userA, policy, { store: memoryStore });
      assert.strictEqual(rA2.allowed, false);

      // User B must still have full allowance
      const rB1 = await checkRateLimit(userB, policy, { store: memoryStore });
      assert.strictEqual(rB1.allowed, true, "User B should not be affected by User A");
    });

    // -------------------------------------------------------------------------
    // Scenario 6: Different trusted IP addresses have isolated counters.
    // -------------------------------------------------------------------------
    await runTest("6. Different trusted IP addresses have isolated counters", async () => {
      const memoryStore = new InMemoryRateLimiterStore();
      const policy = { limit: 2, windowMs: 60_000 };

      const ip1 = "ip:198.51.100.1";
      const ip2 = "ip:203.0.113.50";

      await checkRateLimit(ip1, policy, { store: memoryStore });
      await checkRateLimit(ip1, policy, { store: memoryStore });
      const blockedIp1 = await checkRateLimit(ip1, policy, { store: memoryStore });
      assert.strictEqual(blockedIp1.allowed, false);

      const allowedIp2 = await checkRateLimit(ip2, policy, { store: memoryStore });
      assert.strictEqual(allowedIp2.allowed, true, "Different trusted IP should be allowed");
    });

    // -------------------------------------------------------------------------
    // Scenario 7: Untrusted forwarded headers cannot manipulate IP identity.
    // -------------------------------------------------------------------------
    await runTest("7. Untrusted forwarded headers cannot manipulate IP identity", async () => {
      // Attacker passes spoofed x-forwarded-for, but Vercel platform header is present
      const spoofedReq = new Request("http://localhost/api/auth/session", {
        headers: {
          "x-vercel-forwarded-for": "198.51.100.77",
          "x-forwarded-for": "10.0.0.1, 127.0.0.1, 192.168.1.5",
        },
      });

      const extractedIp = getClientIp(spoofedReq);
      assert.strictEqual(
        extractedIp,
        "198.51.100.77",
        "Must prioritize trusted Vercel proxy header over spoofed x-forwarded-for"
      );

      // Cloudflare trusted header priority
      const cfReq = new Request("http://localhost/api/auth/session", {
        headers: {
          "cf-connecting-ip": "203.0.113.88",
          "x-forwarded-for": "1.2.3.4",
        },
      });
      assert.strictEqual(getClientIp(cfReq), "203.0.113.88");

      // Injection / malformed attack in header
      const attackReq = new Request("http://localhost/api/auth/session", {
        headers: {
          "x-forwarded-for": "not-an-ip; DROP TABLE users; 999.999.999.999",
        },
      });
      assert.strictEqual(getClientIp(attackReq), "127.0.0.1", "Malformed IP must fall back safely");
    });

    // -------------------------------------------------------------------------
    // Scenario 8: Production Redis failures fail closed.
    // -------------------------------------------------------------------------
    await runTest("8. Production Redis failures fail closed (HTTP 503)", async () => {
      setNodeEnv("production");
      delete process.env.UPSTASH_REDIS_REST_URL;
      delete process.env.UPSTASH_REDIS_REST_TOKEN;
      __setRateLimiterStore(null);

      // Case A: Redis unconfigured in production -> fails closed with 503 by default
      delete process.env.ENFORCE_REDIS_RATE_LIMIT;
      delete process.env.ALLOW_IN_MEMORY_RATE_LIMIT;
      const unconfResult = await checkRateLimit("user:prod_user_default_fail_closed", { limit: 5, windowMs: 60_000 });
      assert.strictEqual(unconfResult.allowed, false);
      assert.strictEqual(unconfResult.status, 503);
      assert.strictEqual(unconfResult.error, "Service is temporarily unavailable. Please try again in a moment.");

      const unconfResp = createRateLimitResponse(unconfResult);
      assert.strictEqual(unconfResp.status, 503);
      const unconfJson = await unconfResp.json();
      assert.strictEqual(unconfJson.error, "Service is temporarily unavailable. Please try again in a moment.");
      assert.ok(!/rate\s*limit|redis|upstash/i.test(unconfJson.error));

      // Case A2: Explicit ALLOW_IN_MEMORY_RATE_LIMIT="true" permits in-memory fallback when ENFORCE_REDIS_RATE_LIMIT is not true
      process.env.ALLOW_IN_MEMORY_RATE_LIMIT = "true";
      const fallbackResult = await checkRateLimit("user:prod_user_fallback", { limit: 5, windowMs: 60_000 });
      assert.strictEqual(fallbackResult.allowed, true, "Must allow in-memory fallback only when ALLOW_IN_MEMORY_RATE_LIMIT=true");
      assert.strictEqual(fallbackResult.remaining, 4);

      // Case A3: ENFORCE_REDIS_RATE_LIMIT="true" overrides ALLOW_IN_MEMORY_RATE_LIMIT and fails closed
      process.env.ENFORCE_REDIS_RATE_LIMIT = "true";
      const enforcedResult = await checkRateLimit("user:prod_user_enforced", { limit: 5, windowMs: 60_000 });
      assert.strictEqual(enforcedResult.allowed, false);
      assert.strictEqual(enforcedResult.status, 503);
      delete process.env.ENFORCE_REDIS_RATE_LIMIT;
      delete process.env.ALLOW_IN_MEMORY_RATE_LIMIT;

      // Case B: Redis throws runtime connection / network exception -> fail closed with 503
      const brokenStore: RateLimiterStore = {
        async increment() {
          throw new Error("ECONNREFUSED: Redis cluster unreachable");
        },
      };
      __setRateLimiterStore(brokenStore);

      const brokenResult = await checkRateLimit("user:prod_user", { limit: 5, windowMs: 60_000 });
      assert.strictEqual(brokenResult.allowed, false);
      assert.strictEqual(brokenResult.status, 503);

      const brokenResp = createRateLimitResponse(brokenResult);
      assert.strictEqual(brokenResp.status, 503);

      // Restore
      __setRateLimiterStore(null);
      setNodeEnv("test");
    });

    // -------------------------------------------------------------------------
    // Scenario 9: Local development can use the in-memory implementation.
    // -------------------------------------------------------------------------
    await runTest("9. Local development can use the in-memory implementation", async () => {
      setNodeEnv("development");
      __setRateLimiterStore(null);

      const devResult = await checkRateLimit("user:dev_user", { limit: 3, windowMs: 60_000 });
      assert.strictEqual(devResult.allowed, true);
      assert.strictEqual(devResult.remaining, 2);

      setNodeEnv("test");
    });

    // -------------------------------------------------------------------------
    // Scenario 10: Redis-backed counters are shared across limiter instances.
    // -------------------------------------------------------------------------
    await runTest("10. Redis-backed counters are shared across limiter instances", async () => {
      const sharedBackend = new MockRedisStore();
      const policy = { limit: 5, windowMs: 60_000 };
      const key = "user:shared_cluster_user";

      // Serverless Instance 1
      const inst1Result = await checkRateLimit(key, policy, { store: sharedBackend });
      assert.strictEqual(inst1Result.allowed, true);
      assert.strictEqual(inst1Result.remaining, 4);

      // Serverless Instance 2 (different execution context, same Redis backend)
      const inst2Result = await checkRateLimit(key, policy, { store: sharedBackend });
      assert.strictEqual(inst2Result.allowed, true);
      assert.strictEqual(inst2Result.remaining, 3);

      // Instance 1 again
      const inst1Again = await checkRateLimit(key, policy, { store: sharedBackend });
      assert.strictEqual(inst1Again.remaining, 2);
    });

    // -------------------------------------------------------------------------
    // Scenario 11: Excessive billing requests are rejected before Razorpay order creation.
    // -------------------------------------------------------------------------
    await runTest("11. Excessive billing requests are rejected before Razorpay order creation", async () => {
      const memoryStore = new InMemoryRateLimiterStore();
      __setRateLimiterStore(memoryStore);

      const testUser = {
        id: "usr_billing_limit_test",
        email: "billing-test@example.com",
        emailVerified: true,
      };

      // Mock auth verifier to return testUser
      __setTestTokenVerifier(async () => ({
        uid: testUser.id,
        email: testUser.email,
        email_verified: true,
      } as any));

      const makeRequest = () =>
        new Request("http://localhost/api/billing/create-order", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${validFirebaseToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            type: "CREDIT_PACK",
            creditPackId: "pack_100",
          }),
        });

      // Policy limit is 5 requests per minute
      for (let i = 0; i < 5; i++) {
        // Will fail on Razorpay / DB config, but NOT 429
        const res = await createOrderRoute.POST(makeRequest());
        assert.notStrictEqual(res.status, 429, `Request ${i + 1} should not be rate-limited`);
      }

      // 6th request must be intercepted by rate limiter with 429 BEFORE createPaymentOrder
      const blockedRes = await createOrderRoute.POST(makeRequest());
      assert.strictEqual(blockedRes.status, 429, "6th billing request must receive 429");
      assert.strictEqual(blockedRes.headers.get("X-RateLimit-Limit"), "5");
      assert.strictEqual(blockedRes.headers.get("X-RateLimit-Remaining"), "0");
      assert.ok(Number(blockedRes.headers.get("Retry-After")) > 0);

      __setRateLimiterStore(null);
    });

    // -------------------------------------------------------------------------
    // Scenario 12: Excessive AI requests are rejected before external AI provider calls.
    // -------------------------------------------------------------------------
    await runTest("12. Excessive AI requests are rejected before external AI provider calls", async () => {
      const memoryStore = new InMemoryRateLimiterStore();
      __setRateLimiterStore(memoryStore);

      const testUser = {
        id: "usr_rate_limit_test",
        email: "ratelimit-test@example.com",
        emailVerified: true,
      };

      __setTestTokenVerifier(async () => ({
        uid: testUser.id,
        email: testUser.email,
        email_verified: true,
      } as any));

      const makeTutorRequest = () =>
        new Request("http://localhost/api/ai/tutor", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${validFirebaseToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            messages: [],
          }),
        });

      // AI limit is 20 requests per minute
      for (let i = 0; i < 20; i++) {
        const res = await tutorRoute.POST(makeTutorRequest());
        assert.notStrictEqual(res.status, 429, `Request ${i + 1} should not be 429`);
      }

      // 21st request must be 429 BEFORE credit engine or AI provider
      const blockedAiRes = await tutorRoute.POST(makeTutorRequest());
      assert.strictEqual(blockedAiRes.status, 429, "21st AI request must receive 429");
      assert.strictEqual(blockedAiRes.headers.get("X-RateLimit-Limit"), "20");
      assert.strictEqual(blockedAiRes.headers.get("X-RateLimit-Remaining"), "0");

      __setRateLimiterStore(null);
    });

    // -------------------------------------------------------------------------
    // Scenario 13: Authentication and payment verification behavior remains unchanged.
    // -------------------------------------------------------------------------
    await runTest("13. Authentication and payment verification behavior remains unchanged", async () => {
      const memoryStore = new InMemoryRateLimiterStore();
      __setRateLimiterStore(memoryStore);

      // Auth Session: 15 req/min per IP
      const authReq = new Request("http://localhost/api/auth/session", {
        method: "POST",
        headers: {
          "x-real-ip": "198.51.100.99",
          Authorization: `Bearer ${validFirebaseToken}`,
        },
      });

      // Handler executes normally without being blocked
      const authRes = await sessionRoute.POST(authReq, {
        verifyIdToken: async () => ({ uid: "user_session_123", email: "test@session.com" }),
        createSessionCookie: async () => "session_cookie_mock",
      });
      assert.strictEqual(authRes.status, 200);

      // Verify payment: normal validation check (e.g. missing fields -> 400, not 429)
      const payReq = new Request("http://localhost/api/billing/verify-payment", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${validFirebaseToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({}),
      });
      const payRes = await verifyPaymentRoute.POST(payReq);
      assert.strictEqual(payRes.status, 400, "Validation failure should return 400, proving handler reached");

      __setRateLimiterStore(null);
    });

    // -------------------------------------------------------------------------
    // Scenario 14: Redis request timeout (bounded ~2.5s) fails closed (HTTP 503).
    // -------------------------------------------------------------------------
    await runTest("14. Redis request timeout fails closed (HTTP 503)", async () => {
      const originalFetch = globalThis.fetch;
      try {
        // Mock fetch that hangs or honors signal abort
        globalThis.fetch = async (_url: any, init?: any) => {
          return new Promise((resolve, reject) => {
            const signal = init?.signal as AbortSignal | undefined;
            if (signal) {
              signal.addEventListener("abort", () => {
                reject(new Error("The operation was aborted due to timeout"));
              });
            }
            // Do not resolve; simulate hung connection
          });
        };

        // Create store with very short timeout (50ms) to run fast deterministically
        const timingStore = new UpstashRedisRateLimiterStore(
          "https://mock-redis.upstash.io",
          "mock-token",
          50
        );

        const startTime = Date.now();
        const result = await checkRateLimit("user:timeout_user", { limit: 5, windowMs: 60_000 }, { store: timingStore });
        const elapsed = Date.now() - startTime;

        assert.strictEqual(result.allowed, false, "Timed out Redis must fail closed");
        assert.strictEqual(result.status, 503);
        assert.strictEqual(result.error, "Service is temporarily unavailable. Please try again in a moment.");
        assert.ok(!/rate\s*limit|redis|upstash/i.test(result.error || ""));
        assert.ok(elapsed < 2000, "Must abort within short bounded timeout, not hang indefinitely");

        const resp = createRateLimitResponse(result);
        assert.strictEqual(resp.status, 503);
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    // -------------------------------------------------------------------------
    // Scenario 15: Concurrent increments on the same key are serialized accurately.
    // -------------------------------------------------------------------------
    await runTest("15. Concurrent increments on same key are serialized accurately", async () => {
      const sharedStore = new MockRedisStore();
      const policy = { limit: 5, windowMs: 60_000 };
      const key = "user:concurrent_test_key";

      // Fire 10 concurrent requests simultaneously
      const results = await Promise.all(
        Array.from({ length: 10 }, () =>
          checkRateLimit(key, policy, { store: sharedStore })
        )
      );

      const allowedCount = results.filter((r) => r.allowed).length;
      const rejectedCount = results.filter((r) => !r.allowed && r.status === 429).length;

      assert.strictEqual(allowedCount, 5, "Exactly 5 concurrent requests should be allowed");
      assert.strictEqual(rejectedCount, 5, "Exactly 5 concurrent requests should be rejected with 429");

      // Verify that final count in store is exactly 10
      const finalEntry = sharedStore.data.get(key);
      assert.strictEqual(finalEntry?.count, 10, "Counter must reflect all 10 increment attempts");
    });

    // -------------------------------------------------------------------------
    // Scenario 16: Fixed-window boundary burst behavior (documented characteristic).
    // -------------------------------------------------------------------------
    await runTest("16. Fixed-window boundary burst behavior (documented characteristic)", async () => {
      const memoryStore = new InMemoryRateLimiterStore();
      // Small window of 60ms with limit 3
      const policy = { limit: 3, windowMs: 60 };
      const key = "user:burst_test_key";

      // Window 1: Consume all 3 requests
      const w1_1 = await checkRateLimit(key, policy, { store: memoryStore });
      const w1_2 = await checkRateLimit(key, policy, { store: memoryStore });
      const w1_3 = await checkRateLimit(key, policy, { store: memoryStore });
      assert.strictEqual(w1_1.allowed, true);
      assert.strictEqual(w1_2.allowed, true);
      assert.strictEqual(w1_3.allowed, true);

      // 4th request in window 1 is rejected
      const w1_4 = await checkRateLimit(key, policy, { store: memoryStore });
      assert.strictEqual(w1_4.allowed, false);

      // Sleep until window boundary expires (70ms)
      await new Promise((res) => setTimeout(res, 70));

      // Window 2 immediately consumes 3 requests across the boundary
      const w2_1 = await checkRateLimit(key, policy, { store: memoryStore });
      const w2_2 = await checkRateLimit(key, policy, { store: memoryStore });
      const w2_3 = await checkRateLimit(key, policy, { store: memoryStore });
      assert.strictEqual(w2_1.allowed, true);
      assert.strictEqual(w2_2.allowed, true);
      assert.strictEqual(w2_3.allowed, true);

      // Documented Observation: In fixed-window counters, 6 requests (2x limit) are permitted across
      // the boundary transition window (from end of window 1 to start of window 2).
      // This documents the inherent mathematical characteristic of fixed windows.
    });

    // -------------------------------------------------------------------------
    // Scenario 17: Partial Redis pipeline failure fails closed (HTTP 503).
    // -------------------------------------------------------------------------
    await runTest("17. Partial Redis pipeline failure fails closed (HTTP 503)", async () => {
      const originalFetch = globalThis.fetch;
      try {
        // Command 1 (INCR) succeeded, but command 2 (PEXPIRE) failed
        globalThis.fetch = async () =>
          new Response(
            JSON.stringify([
              { result: 1 },
              { error: "ERR unknown command 'PEXPIRE'" },
              { result: 60000 },
            ]),
            { status: 200, headers: { "Content-Type": "application/json" } }
          );

        const store = new UpstashRedisRateLimiterStore(
          "https://mock-redis.upstash.io",
          "mock-token"
        );

        const result = await checkRateLimit("user:partial_fail_user", { limit: 5, windowMs: 60_000 }, { store });
        assert.strictEqual(result.allowed, false, "Partial pipeline failure must fail closed");
        assert.strictEqual(result.status, 503);
        assert.strictEqual(result.error, "Service is temporarily unavailable. Please try again in a moment.");
        assert.ok(!/rate\s*limit|redis|upstash/i.test(result.error || ""));
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    // -------------------------------------------------------------------------
    // Scenario 18: Missing, negative, or malformed TTL safely defaults to window duration.
    // -------------------------------------------------------------------------
    await runTest("18. Missing or malformed TTL safely defaults to window duration", async () => {
      const originalFetch = globalThis.fetch;
      try {
        // PTTL returns -1 (key has no expiration)
        globalThis.fetch = async () =>
          new Response(
            JSON.stringify([
              { result: 2 },
              { result: 1 },
              { result: -1 }, // No expiration set or unknown
            ]),
            { status: 200, headers: { "Content-Type": "application/json" } }
          );

        const store = new UpstashRedisRateLimiterStore(
          "https://mock-redis.upstash.io",
          "mock-token"
        );

        const result = await checkRateLimit("user:malformed_ttl_user", { limit: 5, windowMs: 60_000 }, { store });
        assert.strictEqual(result.allowed, true);
        assert.strictEqual(result.remaining, 3);
        assert.ok(!isNaN(result.resetMs));
        assert.ok(!isNaN(result.retryAfterSec));

        // PTTL returns null or invalid
        globalThis.fetch = async () =>
          new Response(
            JSON.stringify([
              { result: 6 }, // Exceeded limit
              { result: 1 },
              { result: null }, // Null TTL
            ]),
            { status: 200, headers: { "Content-Type": "application/json" } }
          );

        const exceededResult = await checkRateLimit("user:malformed_ttl_user_2", { limit: 5, windowMs: 60_000 }, { store });
        assert.strictEqual(exceededResult.allowed, false);
        assert.strictEqual(exceededResult.status, 429);
        assert.ok(!isNaN(exceededResult.retryAfterSec));
        assert.strictEqual(exceededResult.retryAfterSec, 60, "Must fall back to 60s window duration");

        const resp = createRateLimitResponse(exceededResult);
        assert.strictEqual(resp.headers.get("Retry-After"), "60");
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

  } finally {
    setNodeEnv(originalNodeEnv);
    __setRateLimiterStore(null);
    __setTestTokenVerifier(null);
  }

  console.log("\n================================================================================");
  console.log(`Results: ${stats.passed} Passed, ${stats.failed} Failed`);
  console.log("================================================================================");

  if (stats.failed > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("Unhandled test suite error:", err);
  process.exit(1);
});
