/**
 * tests/ai/usage-analytics.test.ts
 *
 * Verifies:
 * 1. Canonical AIUsageSummary aggregation sorts by creditsUsed desc, merges legacy
 *    feature aliases (SUMMARIZE/SUMMARY, FLASHCARD/FLASHCARDS) into clean Title Case labels,
 *    and maps legacy model IDs to public display names ("Fast", "Advance", "Thinking").
 * 2. Singular/plural formatting helpers ("1 credit", "2 credits", "1 request", "1 call").
 * 3. Idempotent backfillUsageSummaries() rolls legacy AIUsageLog rows into AIUsageSummary,
 *    deletes migrated AIUsageLog rows, and returns 0 work on re-run.
 * 4. API route and UI source contracts contain zero backend provider/model leaks or Recent AI Activity Log.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  aggregateUsageSummaries,
  formatCallCount,
  formatCreditCount,
  formatRequestCount,
} from "@/lib/ai/usage-analytics";
import { backfillUsageSummaries } from "@/scripts/backfill-usage-summary";

async function run() {
  console.log("=== STARTING AI USAGE ANALYTICS TEST SUITE ===\n");

  // 1. Aggregation & canonical display mapping
  {
    const aggregated = aggregateUsageSummaries([
      { feature: "SUMMARIZE", modelId: "smartstudy-gemini", creditsUsed: 2, requestCount: 1 },
      { feature: "SUMMARY", modelId: "fast", creditsUsed: 4, requestCount: 2 },
      { feature: "TUTOR", modelId: "advance", creditsUsed: 12, requestCount: 3 },
      { feature: "FLASHCARD", modelId: "thinking", creditsUsed: 5, requestCount: 1 },
      { feature: "QUIZ", modelId: "fast", creditsUsed: 2, requestCount: 1 },
      { feature: "PLAN", modelId: "advance", creditsUsed: 4, requestCount: 1 },
    ]);

    assert.equal(aggregated.totalCreditsConsumed, 29);
    assert.equal(aggregated.totalRequests, 9);

    assert.deepEqual(aggregated.featureStats, [
      { feature: "TUTOR", label: "AI Study Tutor", requestsCount: 3, creditsUsed: 12 },
      { feature: "SUMMARY", label: "Note Summarizer", requestsCount: 3, creditsUsed: 6 },
      { feature: "FLASHCARDS", label: "Flashcards Generator", requestsCount: 1, creditsUsed: 5 },
      { feature: "PLAN", label: "Study Plan Generator", requestsCount: 1, creditsUsed: 4 },
      { feature: "QUIZ", label: "Quiz Generator", requestsCount: 1, creditsUsed: 2 },
    ]);

    assert.deepEqual(aggregated.modelStats, [
      { modelId: "advance", displayName: "Advance", requestsCount: 4, creditsUsed: 16 },
      { modelId: "fast", displayName: "Fast", requestsCount: 4, creditsUsed: 8 },
      { modelId: "thinking", displayName: "Thinking", requestsCount: 1, creditsUsed: 5 },
    ]);
    console.log("TEST [1. Canonical summary aggregation & sorting] ... PASSED");
  }

  // 2. Empty state & singular/plural formatters
  {
    const empty = aggregateUsageSummaries([]);
    assert.equal(empty.totalCreditsConsumed, 0);
    assert.equal(empty.totalRequests, 0);
    assert.deepEqual(empty.featureStats, []);
    assert.deepEqual(empty.modelStats, []);

    assert.equal(formatCreditCount(0), "0 credits");
    assert.equal(formatCreditCount(1), "1 credit");
    assert.equal(formatCreditCount(4), "4 credits");
    assert.equal(formatRequestCount(1), "1 request");
    assert.equal(formatRequestCount(3), "3 requests");
    assert.equal(formatCallCount(1), "1 call");
    assert.equal(formatCallCount(14), "14 calls");
    console.log("TEST [2. Empty state & singular/plural formatting] ... PASSED");
  }

  // 3. Idempotent backfill script
  {
    let logs = [
      { id: "l1", userId: "u1", feature: "SUMMARIZE", modelId: "smartstudy-gemini", creditsUsed: 2, status: "SUCCESS" },
      { id: "l2", userId: "u1", feature: "SUMMARY", modelId: "fast", creditsUsed: 2, status: "SUCCESS" },
      { id: "l3", userId: "u1", feature: "TUTOR", modelId: "smartstudy-advanced", creditsUsed: 4, status: "SUCCESS" },
      { id: "l4", userId: "u1", feature: "TUTOR", modelId: "fast", creditsUsed: 1, status: "FAILED" },
      { id: "l5", userId: "u2", feature: "QUIZ", modelId: "smartstudy-reasoning", creditsUsed: 5, status: "SUCCESS" },
    ];
    const summaries = new Map<string, { userId: string; feature: string; modelId: string; creditsUsed: number; requestCount: number }>();

    const mockDb = {
      aIUsageLog: {
        findMany: async () => logs.map((l) => ({ ...l })),
        deleteMany: async ({ where }: any) => {
          const ids = new Set(where?.id?.in || []);
          const before = logs.length;
          logs = logs.filter((l) => !ids.has(l.id));
          return { count: before - logs.length };
        },
      },
      aIUsageSummary: {
        upsert: async ({ where, create, update }: any) => {
          const k = `${where.userId_feature_modelId.userId}:${where.userId_feature_modelId.feature}:${where.userId_feature_modelId.modelId}`;
          const existing = summaries.get(k);
          if (existing) {
            existing.creditsUsed += update.creditsUsed.increment;
            existing.requestCount += update.requestCount.increment;
            return { ...existing };
          }
          const created = { ...create };
          summaries.set(k, created);
          return { ...created };
        },
      },
      $transaction: async (cb: any) => cb(mockDb),
    };

    const firstRun = await backfillUsageSummaries(mockDb);
    assert.equal(firstRun.processedLogs, 5);
    assert.equal(firstRun.upsertedBuckets, 3);
    assert.equal(firstRun.deletedLogs, 5);
    assert.equal(logs.length, 0);

    assert.deepEqual(summaries.get("u1:SUMMARY:fast"), {
      userId: "u1",
      feature: "SUMMARY",
      modelId: "fast",
      creditsUsed: 4,
      requestCount: 2,
    });
    assert.deepEqual(summaries.get("u1:TUTOR:advance"), {
      userId: "u1",
      feature: "TUTOR",
      modelId: "advance",
      creditsUsed: 4,
      requestCount: 1,
    });
    assert.deepEqual(summaries.get("u2:QUIZ:thinking"), {
      userId: "u2",
      feature: "QUIZ",
      modelId: "thinking",
      creditsUsed: 5,
      requestCount: 1,
    });

    const secondRun = await backfillUsageSummaries(mockDb);
    assert.deepEqual(secondRun, { processedLogs: 0, upsertedBuckets: 0, deletedLogs: 0 });
    console.log("TEST [3. Idempotent backfill rolls up & clears AIUsageLog] ... PASSED");
  }

  // 4. Static contract check: zero backend provider/model leaks or Recent AI Activity Log
  {
    const routeSrc = fs.readFileSync(path.resolve("app/api/billing/usage/route.ts"), "utf8");
    const pageSrc = fs.readFileSync(path.resolve("app/(app)/settings/ai-usage/page.tsx"), "utf8");
    const creditEngineSrc = fs.readFileSync(path.resolve("lib/ai/credit-engine.ts"), "utf8");

    for (const [label, src] of [
      ["app/api/billing/usage/route.ts", routeSrc],
      ["app/(app)/settings/ai-usage/page.tsx", pageSrc],
    ] as const) {
      assert(!/aIUsageLog/i.test(src), `${label} must not query AIUsageLog`);
      assert(!/recentLogs/i.test(src), `${label} must not reference recentLogs`);
      assert(!/Recent AI Activity Log/i.test(src), `${label} must not render Recent AI Activity Log`);
      assert(!/smartstudy-gemini|gemini|claude|anthropic|nvidia/i.test(src), `${label} must not expose provider/legacy model strings`);
    }

    assert(
      pageSrc.includes("Clean breakdown of your AI credit usage by model tier and feature."),
      "ai-usage page must contain updated subtitle"
    );
    assert(
      !creditEngineSrc.includes("aIUsageLog.create"),
      "lib/ai/credit-engine.ts must never write per-event AIUsageLog rows"
    );
    assert(
      creditEngineSrc.includes("aIUsageSummary.upsert"),
      "lib/ai/credit-engine.ts must upsert AIUsageSummary counters"
    );
    console.log("TEST [4. Usage API, page, and credit-engine privacy contracts] ... PASSED");
  }

  console.log("\n=== ALL USAGE ANALYTICS TESTS PASSED ===");
}

run().catch((err) => {
  console.error("Test failed:", err);
  process.exit(1);
});
