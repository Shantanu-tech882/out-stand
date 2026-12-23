/**
 * tests/ratings/ratings-and-feedback.test.ts
 *
 * Standalone unit & contract tests for OUT-STAND's private feedback and
 * 24-hour verified community rating system:
 * 1. computeRatingAggregate(): exact 1-decimal weighted average, distribution, >=5 threshold.
 * 2. toPublicRatingSummary(): privacy-redacts averageRating & distribution when <5; no PII/feedback.
 * 3. 24-hour snapshot gating: skips recompute when now < nextRefreshAt, recomputes when due or missing.
 * 4. Input validation: ratings (1..5 ints), feedback categories, message length (10..1500), pagePath.
 * 5. Route & UI contracts: auth checks, fail-closed CRON_SECRET 401, landing <5 null render, safe SSR fallback.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  FEEDBACK_CATEGORIES,
  FEEDBACK_MAX_LENGTH,
  FEEDBACK_MIN_LENGTH,
  MIN_PUBLIC_RATINGS,
  SNAPSHOT_TTL_MS,
  computeRatingAggregate,
  sanitizeFeedbackPagePath,
  toPublicRatingSummary,
  validateFeedbackCategory,
  validateFeedbackMessage,
  validateRatingValue,
} from "../../lib/ratings/validation";
import {
  resolveDailyRatingSnapshot,
  shouldRefreshRatingSnapshot,
} from "../../lib/ratings/rating-snapshot";
import { RATE_LIMIT_POLICIES } from "../../lib/rate-limiter";
import { GET as getCronRefresh } from "../../app/api/cron/refresh-ratings/route";

const ROOT = process.cwd();

async function main() {
  console.log("==================================================");
  console.log("RUNNING RATINGS & PRIVATE FEEDBACK TESTS");
  console.log("==================================================\n");

  // 1. computeRatingAggregate()
  {
    const zero = computeRatingAggregate({
      star1Count: 0,
      star2Count: 0,
      star3Count: 0,
      star4Count: 0,
      star5Count: 0,
    });
    assert.equal(zero.totalRatings, 0);
    assert.equal(zero.averageRating, 0);
    assert.equal(zero.meetsThreshold, false);

    const four = computeRatingAggregate({
      star1Count: 0,
      star2Count: 0,
      star3Count: 0,
      star4Count: 1,
      star5Count: 3,
    });
    assert.equal(four.totalRatings, 4);
    assert.equal(four.averageRating, 4.8); // (4 + 15) / 4 = 4.75 -> 4.8
    assert.equal(four.meetsThreshold, false, "4 ratings must NOT meet >=5 threshold");

    const five = computeRatingAggregate({
      star1Count: 1,
      star2Count: 0,
      star3Count: 1,
      star4Count: 1,
      star5Count: 2,
    });
    assert.equal(five.totalRatings, 5);
    assert.equal(five.averageRating, 3.6); // (1 + 3 + 4 + 10) / 5 = 3.6
    assert.equal(five.meetsThreshold, true, "5 ratings must meet >=5 threshold");
    assert.deepEqual(five.distribution, { 1: 1, 2: 0, 3: 1, 4: 1, 5: 2 });
  }
  console.log("TEST [1. computeRatingAggregate weighted avg, distribution & >=5 threshold] ... PASSED");

  // 2. toPublicRatingSummary() privacy redaction & key allowlist
  {
    const t0 = new Date("2026-12-22T00:00:00.000Z");
    const t1 = new Date(t0.getTime() + SNAPSHOT_TTL_MS);

    const hidden = toPublicRatingSummary({
      star1Count: 0,
      star2Count: 0,
      star3Count: 0,
      star4Count: 1,
      star5Count: 3,
      totalRatings: 4,
      averageRating: 4.8,
      computedAt: t0,
      nextRefreshAt: t1,
    });
    assert.equal(hidden.meetsThreshold, false);
    assert.equal(hidden.minThreshold, MIN_PUBLIC_RATINGS);
    assert.equal(hidden.totalRatings, 4);
    assert.equal(hidden.averageRating, null, "Must redact averageRating when < 5");
    assert.equal(hidden.distribution, null, "Must redact distribution when < 5");
    assert.deepEqual(
      Object.keys(hidden).sort(),
      ["averageRating", "computedAt", "distribution", "meetsThreshold", "minThreshold", "nextRefreshAt", "totalRatings"]
    );

    const visible = toPublicRatingSummary({
      star1Count: 0,
      star2Count: 1,
      star3Count: 0,
      star4Count: 2,
      star5Count: 2,
      totalRatings: 5,
      averageRating: 4,
      computedAt: t0,
      nextRefreshAt: t1,
    });
    assert.equal(visible.meetsThreshold, true);
    assert.equal(visible.totalRatings, 5);
    assert.equal(visible.averageRating, 4);
    assert.deepEqual(visible.distribution, { 1: 0, 2: 1, 3: 0, 4: 2, 5: 2 });
    assert.equal(visible.computedAt, t0.toISOString());
    assert.equal(visible.nextRefreshAt, t1.toISOString());
  }
  console.log("TEST [2. toPublicRatingSummary redacts <5 & emits zero PII/feedback] ... PASSED");

  // 3. 24-hour snapshot gating
  {
    const base = new Date("2026-12-22T00:00:00.000Z");
    const nextRefreshAt = new Date(base.getTime() + SNAPSHOT_TTL_MS);

    assert.equal(shouldRefreshRatingSnapshot(null, base), true);
    assert.equal(
      shouldRefreshRatingSnapshot({ nextRefreshAt }, new Date(nextRefreshAt.getTime() - 1)),
      false
    );
    assert.equal(
      shouldRefreshRatingSnapshot({ nextRefreshAt }, nextRefreshAt),
      true
    );

    let recomputeCalls = 0;
    const cached = await resolveDailyRatingSnapshot({
      now: new Date(base.getTime() + 60_000),
      readSnapshot: async () => ({ marker: "cached", nextRefreshAt }),
      recompute: async (now) => {
        recomputeCalls++;
        return {
          marker: "fresh",
          nextRefreshAt: new Date(now.getTime() + SNAPSHOT_TTL_MS),
        };
      },
    });
    assert.equal(recomputeCalls, 0, "Must NOT recompute before nextRefreshAt");
    assert.equal(cached.marker, "cached");

    const dueNow = new Date(nextRefreshAt.getTime() + 1_000);
    let lockReleased = false;
    const refreshed = await resolveDailyRatingSnapshot({
      now: dueNow,
      readSnapshot: async () => ({ marker: "stale", nextRefreshAt }),
      acquireLock: async () => "acquired",
      releaseLock: async () => {
        lockReleased = true;
      },
      recompute: async (now) => {
        recomputeCalls++;
        return {
          marker: "fresh",
          nextRefreshAt: new Date(now.getTime() + SNAPSHOT_TTL_MS),
        };
      },
    });
    assert.equal(recomputeCalls, 1, "Must recompute once when now >= nextRefreshAt");
    assert.equal(lockReleased, true, "Must release Redis lock after recompute");
    assert.equal(refreshed.marker, "fresh");
    assert.equal(refreshed.nextRefreshAt.getTime(), dueNow.getTime() + SNAPSHOT_TTL_MS);

    // Concurrent worker with busy lock returns existing stale snapshot cleanly
    const busyResult = await resolveDailyRatingSnapshot({
      now: dueNow,
      readSnapshot: async () => ({ marker: "stale-during-refresh", nextRefreshAt }),
      acquireLock: async () => "busy",
      recompute: async () => {
        recomputeCalls++;
        return { marker: "unexpected", nextRefreshAt: dueNow };
      },
    });
    assert.equal(recomputeCalls, 1, "Busy lock must skip duplicate recompute");
    assert.equal(busyResult.marker, "stale-during-refresh");
  }
  console.log("TEST [3. 24-hour snapshot gating & Redis lock behavior] ... PASSED");

  // 4. Input validation
  {
    for (const valid of [1, 2, 3, 4, 5]) {
      assert.deepEqual(validateRatingValue(valid), { ok: true, value: valid });
    }
    for (const invalid of [0, 6, -1, 4.5, NaN, Infinity, "5", null, undefined]) {
      assert.equal(validateRatingValue(invalid).ok, false, `Expected rating ${String(invalid)} rejected`);
    }

    for (const cat of FEEDBACK_CATEGORIES) {
      assert.equal(validateFeedbackCategory(cat).ok, true);
    }
    assert.equal(validateFeedbackCategory("ai_tutor").ok, true);
    assert.equal(validateFeedbackCategory("PUBLIC_REVIEW").ok, false);
    assert.equal(validateFeedbackCategory("").ok, false);

    assert.equal(validateFeedbackMessage("short").ok, false);
    assert.equal(validateFeedbackMessage("   123456789   ").ok, false);
    assert.equal(validateFeedbackMessage("a".repeat(FEEDBACK_MIN_LENGTH)).ok, true);
    assert.equal(validateFeedbackMessage("a".repeat(FEEDBACK_MAX_LENGTH)).ok, true);
    assert.equal(validateFeedbackMessage("a".repeat(FEEDBACK_MAX_LENGTH + 1)).ok, false);

    assert.equal(sanitizeFeedbackPagePath("/settings"), "/settings");
    assert.equal(sanitizeFeedbackPagePath("https://evil.test"), null);
    assert.equal(sanitizeFeedbackPagePath("//evil.test"), null);
    assert.equal(sanitizeFeedbackPagePath("/bad path"), null);
  }
  console.log("TEST [4. Rating, category, message & pagePath validators] ... PASSED");

  // 5. Rate limit policies & cron fail-closed 401 behavior
  {
    assert.equal(RATE_LIMIT_POLICIES.USER_RATING.limit, 15);
    assert.equal(RATE_LIMIT_POLICIES.USER_RATING.windowMs, 60 * 60_000);
    assert.equal(RATE_LIMIT_POLICIES.USER_FEEDBACK.limit, 5);
    assert.equal(RATE_LIMIT_POLICIES.USER_FEEDBACK.windowMs, 24 * 60 * 60_000);

    const prevSecret = process.env.CRON_SECRET;
    try {
      delete process.env.CRON_SECRET;
      const missingRes = await getCronRefresh(
        new Request("https://out-stand.test/api/cron/refresh-ratings")
      );
      assert.equal(missingRes.status, 401, "Missing CRON_SECRET must fail closed 401");

      process.env.CRON_SECRET = "test-cron-secret-123";
      const wrongRes = await getCronRefresh(
        new Request("https://out-stand.test/api/cron/refresh-ratings", {
          headers: { authorization: "Bearer wrong-secret" },
        })
      );
      assert.equal(wrongRes.status, 401, "Mismatched Bearer token must return 401");

      const noHeaderRes = await getCronRefresh(
        new Request("https://out-stand.test/api/cron/refresh-ratings")
      );
      assert.equal(noHeaderRes.status, 401, "Missing Authorization header must return 401");
    } finally {
      if (prevSecret === undefined) delete process.env.CRON_SECRET;
      else process.env.CRON_SECRET = prevSecret;
    }
  }
  console.log("TEST [5. Rate limits & fail-closed 401 cron auth] ... PASSED");

  // 6. Route, schema & UI contract assertions
  {
    const ratingsRoute = fs.readFileSync(path.join(ROOT, "app/api/ratings/route.ts"), "utf8");
    assert.ok(ratingsRoute.includes("getAuthenticatedUser") && ratingsRoute.includes("USER_RATING"));
    assert.ok(
      ratingsRoute.includes("prisma.userRating.create(") &&
        !ratingsRoute.includes("prisma.userRating.upsert("),
      "app/api/ratings/route.ts must enforce one-time create and NOT upsert"
    );
    assert.ok(
      ratingsRoute.includes("P2002") &&
        ratingsRoute.includes("status: 409") &&
        ratingsRoute.includes("You have already submitted your rating."),
      "app/api/ratings/route.ts must handle existing rating / P2002 with HTTP 409"
    );
    assert.ok(
      ratingsRoute.includes("export async function PUT") &&
        ratingsRoute.includes("export async function POST"),
      "app/api/ratings/route.ts must export both PUT and POST handlers"
    );
    assert.ok(!ratingsRoute.includes("recomputeDailyRatingSnapshot"), "PUT/POST /api/ratings must NOT recompute snapshot early");

    const feedbackUi = fs.readFileSync(
      path.join(ROOT, "components/settings/feedback-rating-section.tsx"),
      "utf8"
    );
    assert.ok(
      feedbackUi.includes("!loading && !savedRating") &&
        feedbackUi.includes("Submit Rating") &&
        !feedbackUi.includes("Update Rating"),
      "FeedbackRatingSection must hide the interactive rating picker once userRating exists"
    );
    assert.ok(
      !feedbackUi.includes("Send Private Feedback") &&
        !feedbackUi.includes("never shown publicly") &&
        feedbackUi.includes("Send Feedback") &&
        feedbackUi.includes("Send your valuable feedback and we will try to improve."),
      "FeedbackRatingSection must use simplified feedback copy without privacy callout text"
    );
    assert.ok(
      feedbackUi.includes("We'll try to fix this within 2–5 days.") &&
        feedbackUi.includes("Your order, our task."),
      "FeedbackRatingSection must render Bug Report and Feature Request contextual quotes"
    );

    const feedbackRoute = fs.readFileSync(path.join(ROOT, "app/api/feedback/route.ts"), "utf8");
    assert.ok(feedbackRoute.includes("getAuthenticatedUser") && feedbackRoute.includes("USER_FEEDBACK"));
    assert.ok(feedbackRoute.includes("status: 201"));

    const summaryRoute = fs.readFileSync(path.join(ROOT, "app/api/ratings/summary/route.ts"), "utf8");
    assert.ok(summaryRoute.includes("toPublicRatingSummary"));
    assert.ok(summaryRoute.includes("s-maxage=300, stale-while-revalidate=600"));
    assert.ok(!summaryRoute.includes("userFeedback"), "Public summary route must NEVER query UserFeedback");

    const communitySection = fs.readFileSync(
      path.join(ROOT, "components/landing/community-rating-section.tsx"),
      "utf8"
    );
    assert.ok(
      communitySection.includes("!ratingSummary.meetsThreshold") &&
        communitySection.includes("return null"),
      "CommunityRatingSection must strictly return null when !meetsThreshold"
    );

    const homeSrc = fs.readFileSync(path.join(ROOT, "app/page.tsx"), "utf8");
    assert.ok(homeSrc.includes("Promise.allSettled") && homeSrc.includes("ratingSummary"));
    assert.ok(
      homeSrc.includes('redirect("/dashboard")') && !homeSrc.includes("/login"),
      "app/page.tsx may redirect verified users to /dashboard but must never bounce stale cookies to /login"
    );

    const settingsSrc = fs.readFileSync(path.join(ROOT, "app/(app)/settings/page.tsx"), "utf8");
    assert.ok(settingsSrc.includes("FeedbackRatingSection"));
  }
  console.log("TEST [6. API privacy, landing <5 null guard & Settings mount] ... PASSED");

  console.log("\n=== ALL RATINGS & PRIVATE FEEDBACK TESTS PASSED ===");
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Ratings test failed.");
  process.exitCode = 1;
});
