/**
 * tests/firebase/server-auth-abstraction.test.ts
 *
 * Phase 2 Server Authentication Abstraction Test Suite.
 *
 * Verifies the dual-authentication bridge in lib/supabase/auth-helper.ts:
 * 1. Valid Firebase Bearer token authentication
 * 2. Invalid Firebase token failure semantics (no silent fallthrough)
 * 3. Expired Firebase token failure semantics
 * 4. Malformed Authorization headers (Basic auth, empty token, non-3-part token)
 * 5. Missing authentication credentials
 * 6. Valid Supabase authentication (Bearer token & web cookie)
 * 7. Invalid Supabase authentication failure
 * 8. Firebase UID to user.id mapping compatibility
 * 9. Explicit authMethod = "firebase"
 * 10. Explicit authMethod = "supabase"
 * 11. Firebase __session cookie verification & invalid cookie failure
 */

import assert from "node:assert/strict";
import {
  getAuthenticatedUser,
  inspectJwtIssuer,
} from "../../lib/supabase/auth-helper";

let passedTests = 0;
let failedTests = 0;

function runTest(name: string, fn: () => void | Promise<void>) {
  return Promise.resolve()
    .then(fn)
    .then(() => {
      console.log(`  PASS: ${name}`);
      passedTests++;
    })
    .catch((err) => {
      console.error(`  FAIL: ${name}`);
      console.error(err);
      failedTests++;
    });
}

function createMockJwt(payload: Record<string, unknown>): string {
  const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = "mock_crypto_signature_bytes";
  return `${header}.${body}.${signature}`;
}

async function runAllTests() {
  console.log("==================================================");
  console.log("RUNNING SERVER AUTH ABSTRACTION TESTS (PHASE 2)");
  console.log("==================================================\n");

  const mockFirebaseToken = createMockJwt({
    iss: "https://securetoken.google.com/smartstudy-ai",
    aud: "smartstudy-ai",
    sub: "firebase_user_abc123",
    email: "student@smartstudy.ai",
    email_verified: true,
  });

  const mockSupabaseToken = createMockJwt({
    iss: "https://fhqwqrvmswuhkryiwzrq.supabase.co/auth/v1",
    aud: "authenticated",
    sub: "supabase-uuid-987-654",
    email: "legacy@smartstudy.ai",
  });

  // TEST 1: Inspect JWT Issuer router
  await runTest("1. inspectJwtIssuer correctly identifies Firebase vs Supabase tokens", () => {
    assert.strictEqual(inspectJwtIssuer(mockFirebaseToken), "firebase");
    assert.strictEqual(inspectJwtIssuer(mockSupabaseToken), "supabase");
    assert.strictEqual(inspectJwtIssuer("invalid.token"), "unknown");
    assert.strictEqual(inspectJwtIssuer(createMockJwt({ iss: "https://other.com" })), "unknown");
  });

  // TEST 2: Valid Firebase ID token authentication
  await runTest("2. Valid Firebase ID token returns authenticated user with authMethod='firebase'", async () => {
    const req = new Request("http://localhost:3000/api/tasks", {
      headers: {
        Authorization: `Bearer ${mockFirebaseToken}`,
      },
    });

    const result = await getAuthenticatedUser(req, {
      verifyFirebaseIdToken: async (token) => {
        assert.strictEqual(token, mockFirebaseToken);
        return {
          uid: "firebase_user_abc123",
          email: "student@smartstudy.ai",
          email_verified: true,
        };
      },
    });

    assert.ok(result.user, "User must be returned");
    assert.strictEqual(result.user.id, "firebase_user_abc123");
    assert.strictEqual(result.user.email, "student@smartstudy.ai");
    assert.strictEqual(result.error, null);
    assert.strictEqual(result.authMethod, "firebase");
  });

  // TEST 3: Invalid Firebase token failure semantics (MUST NOT fall through to Supabase)
  await runTest("3. Invalid Firebase token fails immediately without falling through to Supabase", async () => {
    const req = new Request("http://localhost:3000/api/tasks", {
      headers: {
        Authorization: `Bearer ${mockFirebaseToken}`,
      },
    });

    let supabaseVerifierCalled = false;

    const result = await getAuthenticatedUser(req, {
      verifyFirebaseIdToken: async () => {
        throw new Error("Firebase ID token has invalid signature");
      },
      verifySupabaseToken: async () => {
        supabaseVerifierCalled = true;
        return {
          data: { user: { id: "fake_fallback_id" } as any },
          error: null,
        };
      },
    });

    assert.strictEqual(result.user, null, "User must be null on invalid Firebase token");
    assert.strictEqual(result.authMethod, "none");
    assert.ok(result.error instanceof Error);
    assert.ok(result.error.message.includes("invalid signature"));
    assert.strictEqual(
      supabaseVerifierCalled,
      false,
      "Supabase verifier MUST NOT be called when a Firebase token fails verification"
    );
  });

  // TEST 4: Expired Firebase token failure semantics
  await runTest("4. Expired Firebase token fails with explicit expiration error", async () => {
    const req = new Request("http://localhost:3000/api/tasks", {
      headers: {
        Authorization: `Bearer ${mockFirebaseToken}`,
      },
    });

    const result = await getAuthenticatedUser(req, {
      verifyFirebaseIdToken: async () => {
        throw new Error("Firebase ID token has expired. Get a fresh ID token from your client.");
      },
    });

    assert.strictEqual(result.user, null);
    assert.strictEqual(result.authMethod, "none");
    assert.ok(result.error instanceof Error);
    assert.ok(result.error.message.includes("expired"));
  });

  // TEST 5: Malformed Authorization header failure
  await runTest("5. Malformed Authorization headers fail clearly", async () => {
    // 5a: Basic auth scheme instead of Bearer
    const reqBasic = new Request("http://localhost:3000/api/tasks", {
      headers: { Authorization: "Basic dXNlcjpwYXNz" },
    });
    const resBasic = await getAuthenticatedUser(reqBasic);
    assert.strictEqual(resBasic.user, null);
    assert.strictEqual(resBasic.authMethod, "none");
    assert.ok(resBasic.error?.message.includes("Bearer"));

    // 5b: Empty Bearer token
    const reqEmpty = new Request("http://localhost:3000/api/tasks", {
      headers: { Authorization: "Bearer " },
    });
    const resEmpty = await getAuthenticatedUser(reqEmpty);
    assert.strictEqual(resEmpty.user, null);
    assert.strictEqual(resEmpty.authMethod, "none");
    assert.ok(resEmpty.error?.message.includes("Empty"));

    // 5c: Non-3-part token
    const reqMalformed = new Request("http://localhost:3000/api/tasks", {
      headers: { Authorization: "Bearer header.payload_only" },
    });
    const resMalformed = await getAuthenticatedUser(reqMalformed);
    assert.strictEqual(resMalformed.user, null);
    assert.strictEqual(resMalformed.authMethod, "none");
    assert.ok(resMalformed.error?.message.includes("Malformed JWT"));
  });

  // TEST 6: Missing credentials
  await runTest("6. Missing credentials returns unauthenticated result without throwing", async () => {
    const req = new Request("http://localhost:3000/api/tasks");
    const result = await getAuthenticatedUser(req, {
      verifySupabaseCookie: async () => ({
        data: { user: null },
        error: null,
      }),
    });

    assert.strictEqual(result.user, null);
    assert.strictEqual(result.authMethod, "none");
    assert.ok(result.error instanceof Error);
    assert.ok(result.error.message.includes("Missing authentication credentials"));
  });

  // TEST 7: Valid Supabase Bearer authentication (Mobile compatibility)
  await runTest("7. Valid Supabase Bearer token returns authenticated user with authMethod='supabase'", async () => {
    const req = new Request("http://localhost:3000/api/tasks", {
      headers: {
        Authorization: `Bearer ${mockSupabaseToken}`,
      },
    });

    const result = await getAuthenticatedUser(req, {
      verifySupabaseToken: async (token) => {
        assert.strictEqual(token, mockSupabaseToken);
        return {
          data: {
            user: {
              id: "supabase-uuid-987-654",
              email: "legacy@smartstudy.ai",
            } as any,
          },
          error: null,
        };
      },
    });

    assert.ok(result.user, "User must be returned");
    assert.strictEqual(result.user.id, "supabase-uuid-987-654");
    assert.strictEqual(result.user.email, "legacy@smartstudy.ai");
    assert.strictEqual(result.error, null);
    assert.strictEqual(result.authMethod, "supabase");
  });

  // TEST 8: Valid Supabase Cookie authentication (Web compatibility)
  await runTest("8. Valid Supabase cookie session returns authenticated user with authMethod='supabase'", async () => {
    const req = new Request("http://localhost:3000/api/tasks", {
      headers: {
        Cookie: "sb-access-token=mock_session_token",
      },
    });

    const result = await getAuthenticatedUser(req, {
      verifySupabaseCookie: async () => ({
        data: {
          user: {
            id: "supabase-web-uuid-111",
            email: "web@smartstudy.ai",
          } as any,
        },
        error: null,
      }),
    });

    assert.ok(result.user);
    assert.strictEqual(result.user.id, "supabase-web-uuid-111");
    assert.strictEqual(result.authMethod, "supabase");
    assert.strictEqual(result.error, null);
  });

  // TEST 9: Invalid Supabase token fails immediately
  await runTest("9. Invalid Supabase token fails without fallback to Firebase", async () => {
    const req = new Request("http://localhost:3000/api/tasks", {
      headers: {
        Authorization: `Bearer ${mockSupabaseToken}`,
      },
    });

    let firebaseVerifierCalled = false;

    const result = await getAuthenticatedUser(req, {
      verifySupabaseToken: async () => ({
        data: { user: null },
        error: { message: "Invalid or expired Supabase token" },
      }),
      verifyFirebaseIdToken: async () => {
        firebaseVerifierCalled = true;
        return { uid: "fake_fb_id" };
      },
    });

    assert.strictEqual(result.user, null);
    assert.strictEqual(result.authMethod, "none");
    assert.ok(result.error instanceof Error);
    assert.strictEqual(firebaseVerifierCalled, false, "Firebase must not be called when Supabase token fails");
  });

  // TEST 10: Firebase Web Session Cookie verification
  await runTest("10. Valid Firebase __session cookie returns authenticated user with authMethod='firebase'", async () => {
    const req = new Request("http://localhost:3000/api/tasks", {
      headers: {
        Cookie: "__session=mock_firebase_session_cookie_string",
      },
    });

    const result = await getAuthenticatedUser(req, {
      verifyFirebaseSessionCookie: async (cookie) => {
        assert.strictEqual(cookie, "mock_firebase_session_cookie_string");
        return {
          uid: "web_session_user_444",
          email: "web_session@smartstudy.ai",
          email_verified: true,
        };
      },
    });

    assert.ok(result.user);
    assert.strictEqual(result.user.id, "web_session_user_444");
    assert.strictEqual(result.user.email, "web_session@smartstudy.ai");
    assert.strictEqual(result.authMethod, "firebase");
    assert.strictEqual(result.error, null);
  });

  // TEST 11: Invalid Firebase Web Session Cookie fails strictly
  await runTest("11. Invalid Firebase __session cookie fails immediately without falling through", async () => {
    const req = new Request("http://localhost:3000/api/tasks", {
      headers: {
        Cookie: "__session=invalid_cookie; sb-access-token=valid_sb",
      },
    });

    let supabaseCookieCalled = false;

    const result = await getAuthenticatedUser(req, {
      verifyFirebaseSessionCookie: async () => {
        throw new Error("Firebase session cookie revoked or invalid");
      },
      verifySupabaseCookie: async () => {
        supabaseCookieCalled = true;
        return { data: { user: { id: "sb_user" } as any }, error: null };
      },
    });

    assert.strictEqual(result.user, null);
    assert.strictEqual(result.authMethod, "none");
    assert.strictEqual(supabaseCookieCalled, false, "Supabase cookie must not be evaluated if Firebase session cookie was presented and invalid");
  });

  // TEST 12: Firebase UID user mapping compatibility with Prisma
  await runTest("12. Firebase UID directly maps to user.id matching Prisma userId String", async () => {
    const req = new Request("http://localhost:3000/api/tasks", {
      headers: {
        Authorization: `Bearer ${mockFirebaseToken}`,
      },
    });

    const result = await getAuthenticatedUser(req, {
      verifyFirebaseIdToken: async () => ({
        uid: "5b8f2a1e-7c9d-4e3f-b2a1-e7c9d4e3fb2a",
        email: "student@smartstudy.ai",
      }),
    });

    assert.ok(result.user);
    // Confirm the returned object has the exact contract shape required by all 28 API routes
    assert.strictEqual(typeof result.user.id, "string");
    assert.strictEqual(result.user.id, "5b8f2a1e-7c9d-4e3f-b2a1-e7c9d4e3fb2a");
    // Verify an arbitrary API route operation:
    const queryClause = { userId: result.user.id };
    assert.strictEqual(queryClause.userId, "5b8f2a1e-7c9d-4e3f-b2a1-e7c9d4e3fb2a");
  });

  console.log("\n==================================================");
  console.log(`PHASE 2 TEST SUMMARY: ${passedTests} PASSED, ${failedTests} FAILED`);
  console.log("==================================================");

  if (failedTests > 0) {
    process.exit(1);
  }
}

runAllTests().catch((err) => {
  console.error("Fatal test runner error:", err);
  process.exit(1);
});
