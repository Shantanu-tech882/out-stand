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
  addOneMonth,
  SUBSCRIPTION_ERROR_CODES,
} from "../../lib/ai/subscription-engine";
import { getSafeTestDbUrlOrSkip } from "../helpers/test-db-guard";

async function main() {
  console.log("=".repeat(80));
  console.log("SmartStudy AI — M-03 PostgreSQL Isolated Concurrency Test");
  console.log("=".repeat(80));

  const testDbUrl = getSafeTestDbUrlOrSkip("m03-postgres-integration");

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
    // Note: PostgreSQL may log an expected P2002 unique-constraint error for the losing
    // concurrent insert; setUserSubscriptionTier catches it, retries, and rejects with
    // ACTIVE_SUBSCRIPTION_EXISTS rather than leaking P2002 or creating a duplicate row.
    console.log("TEST [PG-1. Initial subscription creation race handles concurrent inserts safely] ... ");
    const results = await Promise.allSettled([
      setUserSubscriptionTier(userId, "PRO", { now: t0, dbClient: testPrisma }),
      setUserSubscriptionTier(userId, "PRO", { now: t0, dbClient: testPrisma }),
    ]);
    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter(
      (r): r is PromiseRejectedResult => r.status === "rejected"
    );
    assert.equal(fulfilled.length, 1, "Exactly one initial creation must succeed");
    assert.equal(rejected.length, 1, "Exactly one concurrent creation must be rejected");
    assert.equal(
      rejected[0].reason?.code,
      SUBSCRIPTION_ERROR_CODES.ACTIVE_SUBSCRIPTION_EXISTS
    );
    const count = await testPrisma.userSubscription.count({ where: { userId } });
    assert.equal(count, 1);
    const subRecord = await testPrisma.userSubscription.findUnique({ where: { userId } });
    assert.equal(subRecord?.tier, "PRO");
    const expectedExpiry = addOneMonth(t0);
    assert.equal(subRecord?.renewsAt.getTime(), expectedExpiry.getTime());
    console.log("PASSED");

    // 2. Strict rejection of concurrent renewals under PostgreSQL
    console.log("TEST [PG-2. Real PostgreSQL strict single-active policy rejects concurrent renewals] ... ");
    const renewalResults = await Promise.allSettled([
      setUserSubscriptionTier(userId, "PRO", { now: t0, dbClient: testPrisma }),
      setUserSubscriptionTier(userId, "PRO", { now: t0, dbClient: testPrisma }),
    ]);

    // Both calls must be rejected because subscription is already active with typed error code
    for (const res of renewalResults) {
      assert.equal(res.status, "rejected");
      assert.equal(
        (res as PromiseRejectedResult).reason?.code,
        SUBSCRIPTION_ERROR_CODES.ACTIVE_SUBSCRIPTION_EXISTS
      );
    }

    const subAfter = await getUserSubscription(userId, null, { now: t0, dbClient: testPrisma });
    // Duration remains strictly 1 calendar month from t0 (addOneMonth), NOT 2 or 3 months!
    assert.equal(subAfter.renewsAt.getTime(), expectedExpiry.getTime());
    assert.equal(subAfter.tier, "PRO");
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

