/**
 * tests/concurrency/m03-postgres-integration.test.ts
 *
 * Dedicated PostgreSQL Integration & Concurrency Test for M-03.
 *
 * STRICT SAFETY REQUIREMENT:
 * This test MUST ONLY connect to an isolated, local PostgreSQL test database.
 * It strictly rejects remote Supabase, cloud poolers, and production databases.
 */

import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import {
  getUserSubscription,
  setUserSubscriptionTier,
  getBillingCycleBoundaries,
} from "../../lib/ai/subscription-engine";

function getSafeTestDatabaseUrl(): string | null {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) {
    return null;
  }

  const isLocal = url.includes("localhost") || url.includes("127.0.0.1");
  const isTest = url.includes("test") || url.includes("5433");
  const isRemote =
    url.includes("supabase.co") ||
    url.includes("supabase.com") ||
    url.includes("pooler") ||
    url.includes("aws");

  if (!isLocal || !isTest || isRemote) {
    throw new Error(
      `FATAL SAFETY VIOLATION: TEST_DATABASE_URL must point to a local test database. Rejected URL: ${url}`
    );
  }

  return url;
}

async function main() {
  console.log("=".repeat(80));
  console.log("SmartStudy AI — M-03 PostgreSQL Isolated Concurrency Test");
  console.log("=".repeat(80));

  const testDbUrl = getSafeTestDatabaseUrl();

  if (!testDbUrl) {
    console.log(
      "\n[SKIP] TEST_DATABASE_URL is not configured. Skipping live PostgreSQL test.\n" +
      "To run against a local test database:\n" +
      "  docker run -d --name smartstudy-test-db -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=smartstudy_test -p 5433:5432 postgres:16-alpine\n" +
      "  TEST_DATABASE_URL=\"postgresql://postgres:postgres@localhost:5433/smartstudy_test\" npx tsx tests/concurrency/m03-postgres-integration.test.ts\n"
    );
    return;
  }

  const testPrisma = new PrismaClient({
    datasources: { db: { url: testDbUrl } },
    log: ["error"],
  });

  try {
    await testPrisma.$connect();
    console.log("Connected to verified local PostgreSQL test database.\n");

    const userId = `test_pg_m03_${Date.now()}`;
    const t0 = new Date("2026-03-01T10:00:00.000Z");

    // Clean up any test user if existed
    await testPrisma.userSubscription.deleteMany({ where: { userId } });

    // 1. Initial creation race test under PostgreSQL
    console.log("TEST [PG-1. Initial subscription creation race handles concurrent inserts safely] ... ");
    const [sub1, sub2] = await Promise.all([
      setUserSubscriptionTier(userId, "PRO", { now: t0, tx: undefined }),
      setUserSubscriptionTier(userId, "PRO", { now: t0, tx: undefined }),
    ]);
    assert.equal(sub1.tier, "PRO");
    assert.equal(sub2.tier, "PRO");
    const count = await testPrisma.userSubscription.count({ where: { userId } });
    assert.equal(count, 1);
    console.log("PASSED");

    // 2. OCC under real PostgreSQL multi-promise load
    console.log("TEST [PG-2. Real PostgreSQL OCC increments versions across concurrent renewals] ... ");
    await Promise.all([
      setUserSubscriptionTier(userId, "PRO", { now: t0 }),
      setUserSubscriptionTier(userId, "PRO", { now: t0 }),
    ]);
    const subAfter = await getUserSubscription(userId, null, { now: t0 });
    // Initial 30 + renewal 1 (+30) + renewal 2 (+30) = 90 days total
    assert.equal(subAfter.renewsAt.getTime(), t0.getTime() + 90 * 24 * 60 * 60 * 1000);
    assert.ok(subAfter.version >= 3);
    console.log("PASSED");

    // Cleanup
    await testPrisma.userSubscription.deleteMany({ where: { userId } });
    console.log("\nPostgreSQL live integration checks PASSED successfully.");
  } finally {
    await testPrisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("Test execution failed:", err);
  process.exit(1);
});

