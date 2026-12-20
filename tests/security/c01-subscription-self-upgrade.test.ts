/**
 * Security Test: C-01 — Subscription Self-Upgrade Prevention
 *
 * Verifies that the insecure direct subscription mutation endpoint has been removed.
 * An authenticated user should NOT be able to POST to /api/user/subscription
 * to self-promote to PRO/ULTRA or obtain credits without payment verification.
 *
 * Security invariant:
 *   - POST /api/user/subscription must not exist as a user-facing mutation path
 *   - GET /api/user/subscription remains available for legitimate status retrieval
 */

import { enforceSafeTestDatabase } from "../helpers/test-db-guard";
import { prisma } from "../../lib/prisma";
import {
  getUserSubscription,
  setUserSubscriptionTier,
} from "../../lib/ai/subscription-engine";
import { SUBSCRIPTION_ENTITLEMENTS } from "../../packages/shared/types/ai-models";
import * as subscriptionRoute from "../../app/api/user/subscription/route";

interface TestContext {
  userIds: string[];
}

const context: TestContext = {
  userIds: [],
};

function createTestUserId(prefix: string): string {
  const id = `test_c01_${prefix}_${Date.now()}_${Math.random()
    .toString(36)
    .slice(2, 8)}`;
  context.userIds.push(id);
  return id;
}

async function cleanupTestData() {
  if (context.userIds.length > 0) {
    await prisma.userSubscription.deleteMany({
      where: { userId: { in: context.userIds } },
    });
  }
}

async function runTest(name: string, fn: () => Promise<void>) {
  process.stdout.write(`TEST [${name}] ... `);
  try {
    await fn();
    console.log("PASSED");
  } catch (err: any) {
    console.log("FAILED");
    console.error(`\n--- FAILURE in [${name}] ---`);
    console.error(err);
    throw err;
  }
}

function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

async function main() {
  console.log("=== C-01 SECURITY TEST: Subscription Self-Upgrade Prevention ===\n");
  enforceSafeTestDatabase("c01-subscription-self-upgrade");

  try {
    // ---------------------------------------------------------------
    // SCENARIO 1: Route contract — GET exists, no mutation handlers
    // ---------------------------------------------------------------
    await runTest(
      "1. Route contract: GET exists, POST/PUT/PATCH/DELETE do not exist",
      async () => {
        assert(
          typeof subscriptionRoute.GET === "function",
          "GET export must exist as a function"
        );

        assert(
          "POST" in subscriptionRoute === false,
          "POST export must NOT exist"
        );

        assert(
          "PUT" in subscriptionRoute === false,
          "PUT export must NOT exist"
        );

        assert(
          "PATCH" in subscriptionRoute === false,
          "PATCH export must NOT exist"
        );

        assert(
          "DELETE" in subscriptionRoute === false,
          "DELETE export must NOT exist"
        );

        console.log("   ✓ No mutation handlers exist in route module");
      }
    );

    // ---------------------------------------------------------------
    // SCENARIO 2: GET authentication enforcement
    // ---------------------------------------------------------------
    await runTest(
      "2. GET returns 401 for unauthenticated requests",
      async () => {
        const mockRequest = new Request(
          "http://localhost:3000/api/user/subscription",
          {
            method: "GET",
            headers: {
              "Content-Type": "application/json",
            },
          }
        );

        const response = await subscriptionRoute.GET(mockRequest);
        assert(
          response.status === 401,
          `GET must return exactly 401 for unauthenticated requests, got ${response.status}`
        );

        const body = await response.json();
        assert(
          body.error === "Unauthorized",
          `Expected error "Unauthorized", got "${body.error}"`
        );

        console.log("   ✓ GET correctly rejects unauthenticated requests");
      }
    );

    // ---------------------------------------------------------------
    // SCENARIO 3: GET remains available for authenticated use
    // ---------------------------------------------------------------
    await runTest(
      "3. GET handler exists and is invocable (authentication architecture preserved)",
      async () => {
        assert(
          typeof subscriptionRoute.GET === "function",
          "GET handler must be a function"
        );

        const routeExports = Object.keys(subscriptionRoute);
        assert(
          routeExports.includes("GET"),
          "GET must be exported"
        );
        assert(
          routeExports.includes("dynamic"),
          "Route dynamic config must be preserved"
        );

        console.log(
          "   ✓ GET endpoint preserved for legitimate authenticated use"
        );
        console.log(
          "   Note: Full authenticated GET test requires valid Supabase session/JWT"
        );
        console.log(
          "         which is outside the scope of this standalone security test"
        );
      }
    );

    // ---------------------------------------------------------------
    // SCENARIO 4: Subscription state not mutable through user route
    // ---------------------------------------------------------------
    await runTest(
      "4. Subscription state cannot be mutated through this route",
      async () => {
        const userId = createTestUserId("no_mutation");
        await setUserSubscriptionTier(userId, "FREE");

        const initialSub = await getUserSubscription(userId);
        assert(initialSub.tier === "FREE", "Initial tier must be FREE");
        assert(
          initialSub.monthlyCredits === SUBSCRIPTION_ENTITLEMENTS.FREE.monthlyCredits,
          `FREE tier must have ${SUBSCRIPTION_ENTITLEMENTS.FREE.monthlyCredits} monthly credits`
        );
        assert(
          initialSub.extraCredits === 0,
          "Initial extraCredits must be 0"
        );

        // Verify no mutation handlers exist
        assert(
          "POST" in subscriptionRoute === false,
          "POST must not exist (no mutation path)"
        );
        assert(
          "PUT" in subscriptionRoute === false,
          "PUT must not exist (no mutation path)"
        );
        assert(
          "PATCH" in subscriptionRoute === false,
          "PATCH must not exist (no mutation path)"
        );

        // Verify stored state remains unchanged
        const finalSub = await getUserSubscription(userId);
        assert(
          finalSub.tier === "FREE",
          "Tier must remain FREE (no mutation occurred)"
        );
        assert(
          finalSub.extraCredits === 0,
          "extraCredits must remain 0 (no credit grant)"
        );

        console.log("   ✓ No user-facing mutation path exists in route");
      }
    );

    console.log("\n=== ALL C-01 SECURITY TESTS PASSED ===");
    console.log("\nSummary:");
    console.log("  ✓ GET /api/user/subscription preserved (legitimate use)");
    console.log("  ✓ POST/PUT/PATCH/DELETE removed (direct mutation path eliminated)");
    console.log("  ✓ Unauthenticated GET returns 401");
    console.log("  ✓ Subscription state cannot be mutated through this route");
    console.log(
      "\nSecurity fix: The vulnerable direct user-facing subscription mutation endpoint has been removed."
    );
    console.log(
      "Subscription changes remain possible through the verified payment flow (verify-payment, webhook)."
    );
  } finally {
    await cleanupTestData();
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("Security test execution failed:", err);
  process.exit(1);
});
