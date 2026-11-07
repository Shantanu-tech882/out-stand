/**
 * Security Test Suite: H-04 — Administrator Identity & Email Verification
 *
 * Verifies that administrator privilege assignment strictly enforces:
 * 1. Authoritative email verification (emailVerified === true).
 * 2. Supabase verification strictly uses Boolean(user.email_confirmed_at) with no generic confirmed_at fallback.
 * 3. Separate allowlists: SMARTSTUDY_ADMIN_EMAILS vs SMARTSTUDY_ADMIN_UIDS (no UID in email allowlist, no cross-matching).
 * 4. Firebase verification freshness: stale claims or email changes fail closed before granting admin privileges.
 * 5. Authentication normalization: normalized user always exposes boolean emailVerified across Firebase and Supabase.
 * 6. Ordinary users cannot obtain free admin credits.
 * 7. Legitimate PRO and ULTRA subscriptions remain completely intact.
 */

import { isUserAdmin, getUserSubscription } from "../../lib/ai/subscription-engine";
import { validateAndReserveCredit } from "../../lib/ai/credit-engine";
import * as firebaseAuthHelper from "../../lib/firebase/auth-helper";
import * as supabaseAuthHelper from "../../lib/supabase/auth-helper";
import * as firebaseAdminModule from "../../lib/firebase/admin";
import { createClient } from "@supabase/supabase-js";

interface TestStats {
  passed: number;
  failed: number;
  total: number;
}

const stats: TestStats = { passed: 0, failed: 0, total: 0 };

async function runTest(name: string, fn: () => Promise<void> | void) {
  stats.total++;
  process.stdout.write(`TEST [${name}] ... `);
  try {
    await fn();
    stats.passed++;
    console.log("PASSED");
  } catch (err: any) {
    stats.failed++;
    console.log("FAILED");
    console.error(`\n--- FAILURE in [${name}] ---`);
    console.error(err?.message || err);
    throw err;
  }
}

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(`Assertion failed: ${message}`);
}

// In-memory mock database client for deterministic, offline testing of subscription & credit logic
function createMockDb(initialSubscriptions: Record<string, any> = {}) {
  const subscriptions: Record<string, any> = { ...initialSubscriptions };
  const reservations: any[] = [];
  const logs: any[] = [];

  const mockDb: any = {
    userSubscription: {
      findUnique: async ({ where }: any) => {
        return subscriptions[where.userId] || null;
      },
      create: async ({ data }: any) => {
        subscriptions[data.userId] = {
          ...data,
          id: `sub_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        return subscriptions[data.userId];
      },
      update: async ({ where, data }: any) => {
        if (!subscriptions[where.userId]) throw new Error("Subscription not found");
        subscriptions[where.userId] = {
          ...subscriptions[where.userId],
          ...data,
          version: (subscriptions[where.userId].version || 1) + 1,
        };
        return subscriptions[where.userId];
      },
    },
    aIUsageLog: {
      aggregate: async () => ({ _sum: { creditsUsed: 0 } }),
    },
    aICreditReservation: {
      aggregate: async () => ({ _sum: { creditsReserved: 0 } }),
      create: async ({ data }: any) => {
        const res = {
          id: `res_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          ...data,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        reservations.push(res);
        return res;
      },
    },
    $transaction: async (callback: any) => {
      return callback(mockDb);
    },
  };

  return { mockDb, subscriptions, reservations, logs };
}

async function main() {
  console.log("=== STARTING H-04 ADMINISTRATOR EMAIL VERIFICATION TEST SUITE ===\n");

  const originalAdminEmails = process.env.SMARTSTUDY_ADMIN_EMAILS;
  const originalAdminUids = process.env.SMARTSTUDY_ADMIN_UIDS;

  try {
    // Setup standard test allowlists
    process.env.SMARTSTUDY_ADMIN_EMAILS = "admin@study.ai,superuser@domain.com";
    process.env.SMARTSTUDY_ADMIN_UIDS = "uid_admin_123,uid_developer_456";

    // =========================================================================
    // SECTION 1: isUserAdmin Authorization Logic
    // =========================================================================

    await runTest("1. isUserAdmin rejects matching email when isEmailVerified is false", () => {
      const result = isUserAdmin("admin@study.ai", "user_1", false);
      assert(result === false, "Expected admin to be rejected when email is unverified");
    });

    await runTest("2. isUserAdmin rejects matching email when isEmailVerified is omitted (default false)", () => {
      const result = isUserAdmin("admin@study.ai", "user_1");
      assert(result === false, "Expected admin to be rejected when isEmailVerified defaults to false");
    });

    await runTest("3. isUserAdmin grants admin when email matches and isEmailVerified is true", () => {
      const result = isUserAdmin("admin@study.ai", "user_1", true);
      assert(result === true, "Expected admin to be granted when email matches and is verified");
    });

    await runTest("4. isUserAdmin normalizes email case (Admin@Study.AI vs admin@study.ai)", () => {
      const resultLower = isUserAdmin("admin@study.ai", "user_1", true);
      const resultUpper = isUserAdmin("ADMIN@STUDY.AI", "user_1", true);
      const resultMixed = isUserAdmin("   Admin@Study.Ai   ", "user_1", true);
      assert(resultLower === true, "Expected lowercase match");
      assert(resultUpper === true, "Expected uppercase match");
      assert(resultMixed === true, "Expected mixed-case trimmed match");
    });

    await runTest("5. isUserAdmin rejects non-allowlisted email even when isEmailVerified is true", () => {
      const result = isUserAdmin("attacker@evil.com", "user_2", true);
      assert(result === false, "Non-allowlisted verified user must not be granted admin");
    });

    await runTest("6. isUserAdmin grants admin for UID in SMARTSTUDY_ADMIN_UIDS without email", () => {
      const result = isUserAdmin(null, "uid_admin_123", false);
      assert(result === true, "Dedicated UID in allowlist must be granted admin");
    });

    await runTest("7. isUserAdmin NEVER matches a UID against SMARTSTUDY_ADMIN_EMAILS", () => {
      // Put a test UID in emails allowlist to verify it is NOT matched as a UID
      process.env.SMARTSTUDY_ADMIN_EMAILS = "uid_in_email_list,admin@study.ai";
      const result = isUserAdmin(null, "uid_in_email_list", false);
      assert(result === false, "UID must never be matched against SMARTSTUDY_ADMIN_EMAILS");
      // Restore standard
      process.env.SMARTSTUDY_ADMIN_EMAILS = "admin@study.ai,superuser@domain.com";
    });

    await runTest("8. isUserAdmin NEVER matches an email against SMARTSTUDY_ADMIN_UIDS", () => {
      process.env.SMARTSTUDY_ADMIN_EMAILS = "other@domain.com";
      process.env.SMARTSTUDY_ADMIN_UIDS = "admin@study.ai";
      const result = isUserAdmin("admin@study.ai", "normal_user", true);
      assert(result === false, "Email must never be matched against SMARTSTUDY_ADMIN_UIDS");
      // Restore standard
      process.env.SMARTSTUDY_ADMIN_EMAILS = "admin@study.ai,superuser@domain.com";
      process.env.SMARTSTUDY_ADMIN_UIDS = "uid_admin_123,uid_developer_456";
    });

    await runTest("9. isUserAdmin handles missing or empty allowlists gracefully", () => {
      delete process.env.SMARTSTUDY_ADMIN_EMAILS;
      delete process.env.SMARTSTUDY_ADMIN_UIDS;
      assert(isUserAdmin("admin@study.ai", "uid_admin_123", true) === false, "Missing env must fail closed");
      assert(isUserAdmin(null, null, false) === false, "Null parameters must fail closed");
      // Restore
      process.env.SMARTSTUDY_ADMIN_EMAILS = "admin@study.ai,superuser@domain.com";
      process.env.SMARTSTUDY_ADMIN_UIDS = "uid_admin_123,uid_developer_456";
    });

    // =========================================================================
    // SECTION 2: Authentication Normalization (Firebase & Supabase)
    // =========================================================================

    await runTest("10. Firebase Bearer token: email_verified: true -> emailVerified: true (boolean)", async () => {
      try {
        firebaseAdminModule.__setTestTokenVerifier(async () => ({
          uid: "fb_user_1",
          email: "admin@study.ai",
          email_verified: true,
        } as any));

        const req = new Request("http://localhost:3000/api/test", {
          headers: { Authorization: "Bearer valid_fb_token" },
        });

        const { user } = await firebaseAuthHelper.getFirebaseAuthenticatedUser(req);
        assert(user !== null, "User should be authenticated");
        assert(user!.emailVerified === true, "emailVerified must be boolean true");
        assert(typeof user!.emailVerified === "boolean", "emailVerified must be typeof boolean");
      } finally {
        firebaseAdminModule.__setTestTokenVerifier(null);
      }
    });

    await runTest("11. Firebase Bearer token: email_verified: false -> emailVerified: false (boolean)", async () => {
      try {
        firebaseAdminModule.__setTestTokenVerifier(async () => ({
          uid: "fb_user_2",
          email: "admin@study.ai",
          email_verified: false,
        } as any));

        const req = new Request("http://localhost:3000/api/test", {
          headers: { Authorization: "Bearer unverified_token" },
        });

        const { user } = await firebaseAuthHelper.getFirebaseAuthenticatedUser(req);
        assert(user !== null, "User should be authenticated");
        assert(user!.emailVerified === false, "emailVerified must be boolean false");
        assert(typeof user!.emailVerified === "boolean", "emailVerified must be typeof boolean");
      } finally {
        firebaseAdminModule.__setTestTokenVerifier(null);
      }
    });

    await runTest("12. Firebase Bearer token: missing email_verified claim -> emailVerified: false", async () => {
      try {
        firebaseAdminModule.__setTestTokenVerifier(async () => ({
          uid: "fb_user_3",
          email: "admin@study.ai",
          // email_verified omitted / undefined
        } as any));

        const req = new Request("http://localhost:3000/api/test", {
          headers: { Authorization: "Bearer missing_claim_token" },
        });

        const { user } = await firebaseAuthHelper.getFirebaseAuthenticatedUser(req);
        assert(user !== null, "User should be authenticated");
        assert(user!.emailVerified === false, "Missing claim must normalize to false");
        assert(typeof user!.emailVerified === "boolean", "Must strictly be boolean");
      } finally {
        firebaseAdminModule.__setTestTokenVerifier(null);
      }
    });

    await runTest("13. Firebase Cookie authentication: session cookie verification claims", async () => {
      try {
        firebaseAdminModule.__setTestCookieVerifier(async (cookie: string) => ({
          uid: "fb_user_4",
          email: "admin@study.ai",
          email_verified: cookie === "verified_session",
        } as any));

        // Test verified cookie
        const reqVerified = new Request("http://localhost:3000/api/test", {
          headers: { cookie: "__session=verified_session" },
        });
        const resVerified = await firebaseAuthHelper.getFirebaseAuthenticatedUser(reqVerified);
        assert(resVerified.user!.emailVerified === true, "Verified cookie must yield emailVerified: true");

        // Test unverified cookie
        const reqUnverified = new Request("http://localhost:3000/api/test", {
          headers: { cookie: "__session=unverified_session" },
        });
        const resUnverified = await firebaseAuthHelper.getFirebaseAuthenticatedUser(reqUnverified);
        assert(resUnverified.user!.emailVerified === false, "Unverified cookie must yield emailVerified: false");
      } finally {
        firebaseAdminModule.__setTestCookieVerifier(null);
      }
    });

    await runTest("14. Supabase Bearer token: email_confirmed_at timestamp -> emailVerified: true", async () => {
      const fakeToken = "header.payload.signature";
      const req = new Request("http://localhost:3000/api/test", {
        headers: { Authorization: `Bearer ${fakeToken}` },
      });

      const res = await supabaseAuthHelper.getAuthenticatedUser(req, {
        verifySupabaseToken: async () => ({
          data: {
            user: {
              id: "sb_user_1",
              email: "admin@study.ai",
              email_confirmed_at: "2026-01-15T12:00:00Z",
            } as any,
          },
          error: null,
        }),
      });

      assert(res.user !== null, "User should authenticate");
      assert(res.user!.emailVerified === true, "Supabase confirmed_at timestamp must yield emailVerified: true");
      assert(typeof res.user!.emailVerified === "boolean", "Must strictly be boolean");
    });

    await runTest("15. Supabase Bearer token: email_confirmed_at: null -> emailVerified: false", async () => {
      const fakeToken = "header.payload.signature";
      const req = new Request("http://localhost:3000/api/test", {
        headers: { Authorization: `Bearer ${fakeToken}` },
      });

      const res = await supabaseAuthHelper.getAuthenticatedUser(req, {
        verifySupabaseToken: async () => ({
          data: {
            user: {
              id: "sb_user_2",
              email: "admin@study.ai",
              email_confirmed_at: null,
            } as any,
          },
          error: null,
        }),
      });

      assert(res.user !== null, "User should authenticate");
      assert(res.user!.emailVerified === false, "Null email_confirmed_at must yield emailVerified: false");
      assert(typeof res.user!.emailVerified === "boolean", "Must strictly be boolean");
    });

    await runTest("16. Supabase verification: generic confirmed_at fallback is STRICTLY FORBIDDEN", async () => {
      const fakeToken = "header.payload.signature";
      const req = new Request("http://localhost:3000/api/test", {
        headers: { Authorization: `Bearer ${fakeToken}` },
      });

      const res = await supabaseAuthHelper.getAuthenticatedUser(req, {
        verifySupabaseToken: async () => ({
          data: {
            user: {
              id: "sb_user_3",
              email: "admin@study.ai",
              email_confirmed_at: null,
              confirmed_at: "2026-01-15T12:00:00Z", // Generic fallback that MUST NOT override email_confirmed_at
            } as any,
          },
          error: null,
        }),
      });

      assert(res.user !== null, "User should authenticate");
      assert(res.user!.emailVerified === false, "Generic confirmed_at must NEVER bypass unconfirmed email");
    });

    await runTest("17. Supabase Cookie authentication: confirmed vs unconfirmed cookie session", async () => {
      // 17a: Confirmed Supabase cookie session
      const reqConfirmed = new Request("http://localhost:3000/api/test");
      const resConfirmed = await supabaseAuthHelper.getAuthenticatedUser(reqConfirmed, {
        verifySupabaseCookie: async () => ({
          data: {
            user: {
              id: "sb_cookie_user_1",
              email: "admin@study.ai",
              email_confirmed_at: "2026-01-15T12:00:00Z",
            } as any,
          },
          error: null,
        }),
      });
      assert(resConfirmed.user !== null, "Should authenticate via cookie");
      assert(resConfirmed.user!.emailVerified === true, "Confirmed cookie must yield emailVerified: true");

      // 17b: Unconfirmed Supabase cookie session
      const reqUnconfirmed = new Request("http://localhost:3000/api/test");
      const resUnconfirmed = await supabaseAuthHelper.getAuthenticatedUser(reqUnconfirmed, {
        verifySupabaseCookie: async () => ({
          data: {
            user: {
              id: "sb_cookie_user_2",
              email: "admin@study.ai",
              email_confirmed_at: null,
            } as any,
          },
          error: null,
        }),
      });
      assert(resUnconfirmed.user !== null, "Should authenticate via cookie");
      assert(resUnconfirmed.user!.emailVerified === false, "Unconfirmed cookie must yield emailVerified: false");
    });

    // =========================================================================
    // SECTION 3: getUserSubscription Centralized Authorization & Freshness
    // =========================================================================

    await runTest("18. getUserSubscription: unverified admin email receives FREE tier and isAdmin: false", async () => {
      const { mockDb } = createMockDb();
      const sub = await getUserSubscription("user_unverified", "admin@study.ai", {
        tx: mockDb,
        isEmailVerified: false,
      });

      assert(sub.tier === "FREE", "Unverified user must receive FREE tier");
      assert(sub.isAdmin === undefined || sub.isAdmin === false, "Unverified user must not have isAdmin flag");
      assert(sub.monthlyCredits === 100, "Unverified user must receive FREE monthlyCredits (100)");
    });

    await runTest("19. getUserSubscription: verified admin email with fresh user record receives ULTRA tier", async () => {
      const { mockDb } = createMockDb();
      const sub = await getUserSubscription("user_admin_fresh", "admin@study.ai", {
        tx: mockDb,
        isEmailVerified: true,
        fetchFreshUserRecord: async (uid: string) => ({
          email: "admin@study.ai",
          emailVerified: true,
        }),
      });

      assert(sub.tier === "ULTRA", "Authoritative admin must receive ULTRA tier");
      assert(sub.isAdmin === true, "Authoritative admin must have isAdmin: true");
      assert(sub.monthlyCredits === 999999, "Admin must receive 999,999 credits");
      assert(sub.creditsRemaining === 999999, "Admin credits remaining must be 999,999");
    });

    await runTest("20. getUserSubscription freshness: stale session cookie fails closed", async () => {
      // Attacker has cookie claiming isEmailVerified: true, but live Firebase record says emailVerified: false
      const { mockDb } = createMockDb();
      const sub = await getUserSubscription("attacker_stale", "admin@study.ai", {
        tx: mockDb,
        isEmailVerified: true, // token/cookie claim
        fetchFreshUserRecord: async () => ({
          email: "admin@study.ai",
          emailVerified: false, // LIVE record revoked verification!
        }),
      });

      assert(sub.tier === "FREE", "Stale session cookie must fail closed to FREE tier");
      assert(!sub.isAdmin, "Stale session must not be granted admin");
    });

    await runTest("21. getUserSubscription freshness: email change after account creation fails closed", async () => {
      // Attacker token claims admin@study.ai, but account email was changed to attacker@other.com
      const { mockDb } = createMockDb();
      const sub = await getUserSubscription("attacker_changed_email", "admin@study.ai", {
        tx: mockDb,
        isEmailVerified: true,
        fetchFreshUserRecord: async () => ({
          email: "attacker@other.com", // live email changed!
          emailVerified: true,
        }),
      });

      assert(sub.tier === "FREE", "Email mismatch between token and live record must fail closed");
      assert(!sub.isAdmin, "Email mismatch must not be granted admin");
    });

    await runTest("22. getUserSubscription freshness: live user lookup failure fails closed", async () => {
      // Live Firebase Admin lookup throws network error or user deleted
      const { mockDb } = createMockDb();
      const sub = await getUserSubscription("user_lookup_error", "admin@study.ai", {
        tx: mockDb,
        isEmailVerified: true,
        fetchFreshUserRecord: async () => {
          throw new Error("Firebase Admin network timeout");
        },
      });

      assert(sub.tier === "FREE", "Network or lookup failure must fail closed");
      assert(!sub.isAdmin, "Lookup failure must not grant admin");
    });

    await runTest("23. getUserSubscription: ordinary user with verified email never triggers freshness network calls", async () => {
      let networkCallAttempted = false;
      const { mockDb } = createMockDb();

      const sub = await getUserSubscription("student_1", "student@school.edu", {
        tx: mockDb,
        isEmailVerified: true,
        fetchFreshUserRecord: async () => {
          networkCallAttempted = true;
          return { email: "student@school.edu", emailVerified: true };
        },
      });

      assert(sub.tier === "FREE", "Ordinary user is FREE tier");
      assert(!sub.isAdmin, "Ordinary user is not admin");
      assert(networkCallAttempted === false, "Ordinary users must NEVER incur freshness network overhead");
    });

    await runTest("24. getUserSubscription: dedicated admin UID receives ULTRA tier directly", async () => {
      const { mockDb } = createMockDb();
      const sub = await getUserSubscription("uid_admin_123", "random_email@example.com", {
        tx: mockDb,
        isEmailVerified: false, // UID match does NOT depend on email verification
      });

      assert(sub.tier === "ULTRA", "UID allowlisted admin must receive ULTRA tier");
      assert(sub.isAdmin === true, "UID allowlisted admin must have isAdmin: true");
      assert(sub.monthlyCredits === 999999, "Admin credits must be 999,999");
    });

    // =========================================================================
    // SECTION 4: Legitimate Paid Subscriptions Unchanged
    // =========================================================================

    await runTest("25. Legitimate PRO subscription remains unchanged", async () => {
      const now = new Date();
      const futureRenewsAt = new Date(now.getTime() + 20 * 24 * 60 * 60 * 1000);
      const { mockDb } = createMockDb({
        pro_user_id: {
          userId: "pro_user_id",
          tier: "PRO",
          monthlyCredits: 1000,
          extraCredits: 200,
          pendingCredits: 0,
          version: 1,
          renewsAt: futureRenewsAt,
        },
      });

      const sub = await getUserSubscription("pro_user_id", "paying_customer@gmail.com", {
        now,
        tx: mockDb,
        isEmailVerified: true,
      });

      assert(sub.tier === "PRO", "Tier must remain PRO");
      assert(sub.monthlyCredits === 1000, "PRO monthlyCredits must be 1000");
      assert(sub.extraCredits === 200, "PRO extraCredits must remain 200");
      assert(!sub.isAdmin, "Paying customer must not be marked admin");
    });

    await runTest("26. Legitimate ULTRA subscription remains unchanged", async () => {
      const now = new Date();
      const futureRenewsAt = new Date(now.getTime() + 15 * 24 * 60 * 60 * 1000);
      const { mockDb } = createMockDb({
        ultra_user_id: {
          userId: "ultra_user_id",
          tier: "ULTRA",
          monthlyCredits: 2500,
          extraCredits: 0,
          pendingCredits: 0,
          version: 1,
          renewsAt: futureRenewsAt,
        },
      });

      const sub = await getUserSubscription("ultra_user_id", "ultra_customer@gmail.com", {
        now,
        tx: mockDb,
        isEmailVerified: true,
      });

      assert(sub.tier === "ULTRA", "Tier must remain ULTRA");
      assert(sub.monthlyCredits === 2500, "ULTRA monthlyCredits must be 2500");
      assert(!sub.isAdmin, "Ultra customer must not be marked admin");
    });

    // =========================================================================
    // SECTION 5: Credit Engine Authorization & Bypasses
    // =========================================================================

    await runTest("27. validateAndReserveCredit grants 0-credit reservation for verified admin", async () => {
      const { mockDb } = createMockDb();
      const result = await validateAndReserveCredit("uid_admin_123", "smartstudy-advanced", null, "TUTOR", {
        tx: mockDb,
      });

      assert(result.allowed === true, "Admin should be allowed");
      assert(result.userSub?.isAdmin === true, "userSub must reflect admin");
      assert(result.reservationId !== undefined, "Reservation ID must be created");
    });

    await runTest("28. validateAndReserveCredit forbids free admin bypass for unverified admin email", async () => {
      const { mockDb } = createMockDb();
      // An unverified user attempting to use an admin email address
      const result = await validateAndReserveCredit(
        "unverified_user",
        "smartstudy-advanced", // Advanced model requires PRO tier
        "admin@study.ai",
        "TUTOR",
        {
          tx: mockDb,
          isEmailVerified: false, // UNVERIFIED!
        }
      );

      // Free tier cannot use "smartstudy-advanced" (requires PRO tier minimum)
      assert(result.allowed === false, "Unverified user must not bypass tier restrictions");
      assert(result.errorCode === "UNAUTHORIZED_MODEL_TIER", "Should be rejected with unauthorized model tier");
    });

    await runTest("29. validateAndReserveCredit forbids free admin bypass for ordinary user with verified email", async () => {
      const { mockDb } = createMockDb();
      const result = await validateAndReserveCredit(
        "ordinary_student",
        "smartstudy-advanced", // requires PRO tier
        "student@college.edu",
        "TUTOR",
        {
          tx: mockDb,
          isEmailVerified: true, // Ordinary user with verified email
        }
      );

      assert(result.allowed === false, "Ordinary user must not bypass tier restrictions");
      assert(result.errorCode === "UNAUTHORIZED_MODEL_TIER", "Expected UNAUTHORIZED_MODEL_TIER");
    });

    console.log("\n============================================================");
    console.log(`TEST SUITE RESULTS: ${stats.passed} / ${stats.total} PASSED (0 FAILED)`);
    console.log("============================================================\n");
  } finally {
    // Restore original env
    if (originalAdminEmails !== undefined) process.env.SMARTSTUDY_ADMIN_EMAILS = originalAdminEmails;
    else delete process.env.SMARTSTUDY_ADMIN_EMAILS;

    if (originalAdminUids !== undefined) process.env.SMARTSTUDY_ADMIN_UIDS = originalAdminUids;
    else delete process.env.SMARTSTUDY_ADMIN_UIDS;
  }
}

main().catch((err) => {
  console.error("Test execution failed:", err);
  process.exit(1);
});
