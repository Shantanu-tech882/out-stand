/**
 * tests/firebase/server-auth-abstraction.test.ts
 *
 * Phase 2 Server Authentication Abstraction Test Suite.
 *
 * Verifies Firebase-only authentication in lib/firebase/auth-helper.ts:
 * 1. inspectJwtIssuer identifies Firebase vs non-Firebase tokens
 * 2. Valid Firebase Bearer token authentication (authMethod='firebase')
 * 3. Invalid Firebase token failure semantics
 * 4. Expired Firebase token failure semantics
 * 5. Malformed Authorization headers (Basic auth, empty token, non-3-part token)
 * 6. Missing authentication credentials
 * 7. Firebase __session cookie verification & invalid cookie failure
 * 8. Firebase UID to user.id mapping compatibility
 */

import assert from "node:assert/strict";
import {
  getAuthenticatedUser,
  inspectJwtIssuer,
} from "../../lib/firebase/auth-helper";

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
  console.log("RUNNING SERVER AUTH ABSTRACTION TESTS (FIREBASE)");
  console.log("==================================================\n");

  const mockFirebaseToken = createMockJwt({
    iss: "https://securetoken.google.com/smartstudy-ai",
    aud: "smartstudy-ai",
    sub: "firebase_user_abc123",
    email: "student@smartstudy.ai",
    email_verified: true,
  });

  // TEST 1: Inspect JWT Issuer router
  await runTest("1. inspectJwtIssuer identifies Firebase vs non-Firebase tokens", () => {
    assert.strictEqual(inspectJwtIssuer(mockFirebaseToken), "firebase");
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

  // TEST 3: Invalid Firebase token failure semantics
  await runTest("3. Invalid Firebase token fails clearly with authMethod='none'", async () => {
    const req = new Request("http://localhost:3000/api/tasks", {
      headers: {
        Authorization: `Bearer ${mockFirebaseToken}`,
      },
    });

    const result = await getAuthenticatedUser(req, {
      verifyFirebaseIdToken: async () => {
        throw new Error("Firebase ID token has invalid signature");
      },
    });

    assert.strictEqual(result.user, null, "User must be null on invalid Firebase token");
    assert.strictEqual(result.authMethod, "none");
    assert.ok(result.error instanceof Error);
    assert.ok(result.error.message.includes("invalid signature"));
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
    const result = await getAuthenticatedUser(req);

    assert.strictEqual(result.user, null);
    assert.strictEqual(result.authMethod, "none");
    assert.ok(result.error instanceof Error);
    assert.ok(result.error.message.includes("Missing authentication credentials"));
  });

  // TEST 7: Firebase Web Session Cookie verification
  await runTest("7. Valid Firebase __session cookie returns authenticated user with authMethod='firebase'", async () => {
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

  // TEST 8: Invalid Firebase Web Session Cookie fails strictly
  await runTest("8. Invalid Firebase __session cookie fails strictly without falling through", async () => {
    const req = new Request("http://localhost:3000/api/tasks", {
      headers: {
        Cookie: "__session=invalid_cookie",
      },
    });

    const result = await getAuthenticatedUser(req, {
      verifyFirebaseSessionCookie: async () => {
        throw new Error("Firebase session cookie revoked or invalid");
      },
    });

    assert.strictEqual(result.user, null);
    assert.strictEqual(result.authMethod, "none");
    assert.ok(result.error?.message.includes("revoked or invalid"));
  });

  // TEST 9: Firebase UID user mapping compatibility with Prisma
  await runTest("9. Firebase UID directly maps to user.id matching Prisma userId String", async () => {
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
    assert.strictEqual(typeof result.user.id, "string");
    assert.strictEqual(result.user.id, "5b8f2a1e-7c9d-4e3f-b2a1-e7c9d4e3fb2a");
    const queryClause = { userId: result.user.id };
    assert.strictEqual(queryClause.userId, "5b8f2a1e-7c9d-4e3f-b2a1-e7c9d4e3fb2a");
  });

  // TEST 10: checkRevoked=true is enforced on ID tokens and session cookies
  await runTest("10. checkRevoked=true is passed to both verifyFirebaseIdToken and verifyFirebaseSessionCookie", async () => {
    let idTokenCheckRevoked: boolean | undefined;
    let cookieCheckRevoked: boolean | undefined;

    const bearerReq = new Request("http://localhost:3000/api/tasks", {
      headers: { Authorization: `Bearer ${mockFirebaseToken}` },
    });
    const bearerRes = await getAuthenticatedUser(bearerReq, {
      verifyFirebaseIdToken: async (_token, checkRevoked) => {
        idTokenCheckRevoked = checkRevoked;
        return { uid: "u_check_revoked", email: "rev@smartstudy.ai", email_verified: true };
      },
    });
    assert.ok(bearerRes.user);
    assert.strictEqual(idTokenCheckRevoked, true);

    const cookieReq = new Request("http://localhost:3000/api/tasks", {
      headers: { Cookie: "__session=cookie_val_123" },
    });
    const cookieRes = await getAuthenticatedUser(cookieReq, {
      verifyFirebaseSessionCookie: async (_cookie, checkRevoked) => {
        cookieCheckRevoked = checkRevoked;
        return { uid: "u_check_revoked", email: "rev@smartstudy.ai", email_verified: true };
      },
    });
    assert.ok(cookieRes.user);
    assert.strictEqual(cookieCheckRevoked, true);
  });

  // TEST 11: Revoked and disabled Firebase accounts are strictly rejected
  await runTest("11. Rejects auth/id-token-revoked, auth/session-cookie-revoked, and auth/user-disabled cleanly", async () => {
    const revokedTokenErr = Object.assign(new Error("Token revoked"), {
      code: "auth/id-token-revoked",
    });
    const res1 = await getAuthenticatedUser(
      new Request("http://localhost:3000/api/tasks", {
        headers: { Authorization: `Bearer ${mockFirebaseToken}` },
      }),
      {
        verifyFirebaseIdToken: async () => {
          throw revokedTokenErr;
        },
      }
    );
    assert.strictEqual(res1.user, null);
    assert.strictEqual(res1.authMethod, "none");
    assert.strictEqual((res1.error as any)?.code, "auth/id-token-revoked");

    const disabledUserErr = { code: "auth/user-disabled", message: "User disabled" };
    const res2 = await getAuthenticatedUser(
      new Request("http://localhost:3000/api/tasks", {
        headers: { Cookie: "__session=disabled_cookie" },
      }),
      {
        verifyFirebaseSessionCookie: async () => {
          throw disabledUserErr;
        },
      }
    );
    assert.strictEqual(res2.user, null);
    assert.strictEqual(res2.authMethod, "none");
    assert.strictEqual((res2.error as any)?.code, "auth/user-disabled");

    const revokedCookieErr = Object.assign(new Error("Cookie revoked"), {
      code: "auth/session-cookie-revoked",
    });
    const res3 = await getAuthenticatedUser(
      new Request("http://localhost:3000/api/tasks", {
        headers: { Cookie: "__session=revoked_cookie" },
      }),
      {
        verifyFirebaseSessionCookie: async () => {
          throw revokedCookieErr;
        },
      }
    );
    assert.strictEqual(res3.user, null);
    assert.strictEqual(res3.authMethod, "none");
    assert.strictEqual((res3.error as any)?.code, "auth/session-cookie-revoked");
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
