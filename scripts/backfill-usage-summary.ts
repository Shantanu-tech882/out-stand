/**
 * scripts/backfill-usage-summary.ts
 *
 * Idempotent migration script that rolls legacy AIUsageLog event rows into
 * compact AIUsageSummary counters (normalizing legacy model IDs and feature keys)
 * and deletes migrated AIUsageLog event rows.
 *
 * Usage: npx tsx scripts/backfill-usage-summary.ts
 */

import {
  resolveCanonicalFeatureKey,
  resolveCanonicalModelId,
} from "../packages/shared/types/ai-models";

export interface BackfillResult {
  processedLogs: number;
  upsertedBuckets: number;
  deletedLogs: number;
}

export async function backfillUsageSummaries(dbClient: any): Promise<BackfillResult> {
  const logs = await dbClient.aIUsageLog.findMany({
    select: {
      id: true,
      userId: true,
      feature: true,
      modelId: true,
      creditsUsed: true,
      status: true,
    },
  });

  if (!Array.isArray(logs) || logs.length === 0) {
    return {
      processedLogs: 0,
      upsertedBuckets: 0,
      deletedLogs: 0,
    };
  }

  const buckets = new Map<
    string,
    {
      userId: string;
      feature: string;
      modelId: string;
      creditsUsed: number;
      requestCount: number;
    }
  >();

  const allIds: string[] = [];

  for (const row of logs) {
    allIds.push(row.id);
    if (row.status !== "SUCCESS") continue;

    const canonicalFeature = resolveCanonicalFeatureKey(row.feature);
    const canonicalModelId = resolveCanonicalModelId(row.modelId);
    const credits = Math.max(0, Number(row.creditsUsed) || 0);
    const key = `${row.userId}::${canonicalFeature}::${canonicalModelId}`;

    const existing = buckets.get(key) || {
      userId: row.userId,
      feature: canonicalFeature,
      modelId: canonicalModelId,
      creditsUsed: 0,
      requestCount: 0,
    };

    existing.creditsUsed += credits;
    existing.requestCount += 1;
    buckets.set(key, existing);
  }

  let deletedLogs = 0;

  await dbClient.$transaction(async (tx: any) => {
    for (const bucket of Array.from(buckets.values())) {
      await tx.aIUsageSummary.upsert({
        where: {
          userId_feature_modelId: {
            userId: bucket.userId,
            feature: bucket.feature,
            modelId: bucket.modelId,
          },
        },
        create: {
          userId: bucket.userId,
          feature: bucket.feature,
          modelId: bucket.modelId,
          creditsUsed: bucket.creditsUsed,
          requestCount: bucket.requestCount,
        },
        update: {
          creditsUsed: { increment: bucket.creditsUsed },
          requestCount: { increment: bucket.requestCount },
        },
      });
    }

    const deleted = await tx.aIUsageLog.deleteMany({
      where: {
        id: { in: allIds },
      },
    });
    deletedLogs = deleted?.count ?? allIds.length;
  });

  return {
    processedLogs: logs.length,
    upsertedBuckets: buckets.size,
    deletedLogs,
  };
}

async function main() {
  const { prisma } = await import("../lib/prisma");
  try {
    console.log("Starting AIUsageLog -> AIUsageSummary backfill...");
    const result = await backfillUsageSummaries(prisma);
    console.log("Backfill complete:", result);
  } finally {
    await prisma.$disconnect();
  }
}

const isDirectExecution =
  typeof process !== "undefined" &&
  Array.isArray(process.argv) &&
  process.argv[1]?.replace(/\\/g, "/").endsWith("scripts/backfill-usage-summary.ts");

if (isDirectExecution) {
  main().catch((err) => {
    console.error("Backfill failed:", err);
    process.exit(1);
  });
}
