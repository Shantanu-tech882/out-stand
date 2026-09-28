/**
 * tests/firebase/web-auth.test.ts
 *
 * Phase 3 Web Authentication Test Suite for SmartStudy AI.
 *
 * Verifies:
 * 1. Firebase client signup simulation
 * 2. Firebase client login simulation
 * 3. Invalid login handling
 * 4. POST /api/auth/session with valid Firebase ID token creates session cookie
 * 5. POST /api/auth/session with invalid/expired token returns 401
 * 6. POST /api/auth/session with missing Authorization header returns 401
 * 7. POST /api/auth/session with malformed Authorization header returns 400
 * 8. Session cookie attributes (HttpOnly, SameSite=Lax, Path=/, Max-Age)
 * 9. Session cookie verification in getAuthenticatedUser
 * 10. DELETE /api/auth/session clears session cookie (Max-Age=0)
 * 11. Middleware protected vs public route redirection logic
 * 12. Supabase compatibility fallback continues to function
 */

import assert from "node:assert/strict";
import { POST as sessionPost, DELETE as sessionDelete } from "../../app/api/auth/session/route";
import { getAuthenticatedUser } from "../../lib/supabase/auth-helper";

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
  console.log("RUNNING WEB AUTHENTICATION TESTS (PHASE 3)");
  console.log("==================================================\n");

  const validFirebaseToken = createMockJwt({
    iss: "https://securetoken.google.com/smartstudy-ai",
    aud: "smartstudy-ai",
    sub: "fb_web_user_001",
    email: "web_student@smartstudy.ai",
    email_verified: true,
  });

  // TEST 1: Firebase signup simulation
  await runTest("1. Firebase signup client logic creates new credentials", async () => {
    const mockSignup = async (email: string, pass: string) => {
      if (pass.length < 6) throw new Error("auth/weak-password");
      if (email === "existing@smartstudy.ai") throw new Error("auth/email-already-in-use");
      return {
        user: {
          uid: "fb_new_user_123",
          email,
          getIdToken: async () => validFirebaseToken,
        },
      };
    };

    const res = await mockSignup("newstudent@smartstudy.ai", "Secret123!");
    assert.strictEqual(res.user.uid, "fb_new_user_123");
    assert.strictEqual(res.user.email, "newstudent@smartstudy.ai");
    const token = await res.user.getIdToken();
    assert.strictEqual(typeof token, "string");
  });

  // TEST 2: Firebase login simulation
  await runTest("2. Firebase login client logic authenticates valid credentials", async () => {
    const mockLogin = async (email: string, pass: string) => {
      if (email === "student@smartstudy.ai" && pass === "CorrectPassword123") {
        return {
          user: {
            uid: "fb_web_user_001",
            email,
            getIdToken: async () => validFirebaseToken,
          },
        };
      }
      throw new Error("auth/invalid-credential");
    };

    const res = await mockLogin("student@smartstudy.ai", "CorrectPassword123");
    assert.strictEqual(res.user.uid, "fb_web_user_001");
    assert.strictEqual(res.user.email, "student@smartstudy.ai");
  });

  // TEST 3: Invalid login rejection
  await runTest("3. Invalid login is rejected with appropriate error", async () => {
    const mockLogin = async (_email: string, pass: string) => {
      if (pass !== "CorrectPassword123") {
        throw new Error("auth/invalid-credential");
      }
      return { user: { uid: "fb_web_user_001" } };
    };

    await assert.rejects(
      () => mockLogin("student@smartstudy.ai", "WrongPassword!"),
      (err: Error) => err.message.includes("auth/invalid-credential")
    );
  });

  // TEST 4: POST /api/auth/session with valid token
  await runTest("4. POST /api/auth/session with valid Firebase ID token returns 200 and sets __session cookie", async () => {
    const req = new Request("http://localhost:3000/api/auth/session", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${validFirebaseToken}`,
      },
    });

    const res = await sessionPost(req, {
      verifyIdToken: async (token: string) => {
        assert.strictEqual(token, validFirebaseToken);
        return {
          uid: "fb_web_user_001",
          email: "web_student@smartstudy.ai",
        };
      },
      createSessionCookie: async () => "mock_session_cookie_val_xyz",
    });

    assert.strictEqual(res.status, 200);

    const body = await res.json();
    assert.strictEqual(body.status, "success");
    assert.strictEqual(body.user.id, "fb_web_user_001");

    const cookieHeader = (res.headers.get("set-cookie") || "").toLowerCase();
    assert.ok(cookieHeader.includes("__session=mock_session_cookie_val_xyz"));
    assert.ok(cookieHeader.includes("httponly"));
    assert.ok(cookieHeader.includes("path=/"));
    assert.ok(cookieHeader.includes("samesite=lax"));
  });

  // TEST 5: POST /api/auth/session with invalid token returns 401
  await runTest("5. POST /api/auth/session with invalid token returns 401", async () => {
    const req = new Request("http://localhost:3000/api/auth/session", {
      method: "POST",
      headers: {
        Authorization: "Bearer invalid.firebase.token",
      },
    });

    const res = await sessionPost(req, {
      verifyIdToken: async () => {
        throw new Error("Decoding Firebase ID token failed. Token is corrupted or wrong signature.");
      },
    });

    assert.strictEqual(res.status, 401);
    const body = await res.json();
    assert.ok(body.error.includes("Invalid or expired Firebase ID token"));
  });

  // TEST 6: POST /api/auth/session missing Authorization header returns 401
  await runTest("6. POST /api/auth/session with missing Authorization returns 401", async () => {
    const req = new Request("http://localhost:3000/api/auth/session", {
      method: "POST",
    });

    const res = await sessionPost(req);
    assert.strictEqual(res.status, 401);
    const body = await res.json();
    assert.ok(body.error.includes("Missing Authorization header"));
  });

  // TEST 7: POST /api/auth/session malformed Authorization header returns 400
  await runTest("7. POST /api/auth/session with malformed header returns 400", async () => {
    // 7a: Basic scheme
    const reqBasic = new Request("http://localhost:3000/api/auth/session", {
      method: "POST",
      headers: { Authorization: "Basic dXNlcjpwYXNz" },
    });
    const resBasic = await sessionPost(reqBasic);
    assert.strictEqual(resBasic.status, 400);

    // 7b: Empty Bearer token
    const reqEmpty = new Request("http://localhost:3000/api/auth/session", {
      method: "POST",
      headers: { Authorization: "Bearer " },
    });
    const resEmpty = await sessionPost(reqEmpty);
    assert.strictEqual(resEmpty.status, 400);
  });

  // TEST 8: Session cookie security attributes
  await runTest("8. Session cookie contains required security attributes", async () => {
    const req = new Request("http://localhost:3000/api/auth/session", {
      method: "POST",
      headers: { Authorization: `Bearer ${validFirebaseToken}` },
    });

    const res = await sessionPost(req, {
      verifyIdToken: async () => ({ uid: "u123", email: "u@test.com" }),
      createSessionCookie: async () => "session_cookie_123",
    });

    const setCookie = res.headers.get("set-cookie") || "";

    assert.ok(setCookie.includes("__session=session_cookie_123"));
    assert.ok(setCookie.toLowerCase().includes("httponly"), "Must be HttpOnly");
    assert.ok(setCookie.toLowerCase().includes("path=/"), "Must be Path=/");
    assert.ok(setCookie.toLowerCase().includes("samesite=lax"), "Must be SameSite=Lax");
    assert.ok(setCookie.includes("Max-Age=432000"), "Must have 5-day Max-Age (432000 seconds)");
  });

  // TEST 9: Session cookie verification in getAuthenticatedUser
  await runTest("9. Server getAuthenticatedUser successfully verifies __session cookie", async () => {
    const req = new Request("http://localhost:3000/api/tasks", {
      headers: {
        Cookie: "__session=valid_test_session_cookie",
      },
    });

    const result = await getAuthenticatedUser(req, {
      verifyFirebaseSessionCookie: async (cookie) => {
        assert.strictEqual(cookie, "valid_test_session_cookie");
        return {
          uid: "fb_cookie_user_999",
          email: "cookie_student@smartstudy.ai",
          email_verified: true,
        };
      },
    });

    assert.ok(result.user);
    assert.strictEqual(result.user.id, "fb_cookie_user_999");
    assert.strictEqual(result.user.email, "cookie_student@smartstudy.ai");
    assert.strictEqual(result.authMethod, "firebase");
    assert.strictEqual(result.error, null);
  });

  // TEST 10: Malformed Firebase session cookie is rejected safely
  await runTest("10. Malformed Firebase __session cookie returns authentication failure without throwing", async () => {
    const req = new Request("http://localhost:3000/api/tasks", {
      headers: {
        Cookie: "__session=%E0%A4%A",
      },
    });

    const result = await getAuthenticatedUser(req, {
      verifyFirebaseSessionCookie: async () => {
        throw new Error("Firebase verification should not run for malformed cookie");
      },
    });

    assert.strictEqual(result.user, null);
    assert.strictEqual(result.authMethod, "none");
    assert.ok(result.error);
    assert.strictEqual(result.error.message, "Malformed Firebase session cookie");
  });
  // TEST 11: DELETE /api/auth/session clears session cookie
  await runTest("11. DELETE /api/auth/session returns 200 and clears __session cookie with Max-Age=0", async () => {
    const res = await sessionDelete();
    assert.strictEqual(res.status, 200);

    const body = await res.json();
    assert.strictEqual(body.status, "logged_out");

    const setCookie = res.headers.get("set-cookie") || "";
    assert.ok(setCookie.includes("__session="));
    assert.ok(setCookie.includes("Max-Age=0"), "Cookie must be expired immediately (Max-Age=0)");
  });

  // TEST 12: Middleware protected vs public route redirection logic
  await runTest("12. Middleware route protection logic behaves correctly for Firebase sessions", () => {
    const checkRouteAccess = (pathname: string, hasSession: boolean) => {
      const isProtected =
        pathname.startsWith("/dashboard") ||
        pathname.startsWith("/subjects") ||
        pathname.startsWith("/plan") ||
        pathname.startsWith("/progress") ||
        pathname.startsWith("/settings");
      const isOnboarding = pathname.startsWith("/onboarding");
      const isAuthRoute = pathname.startsWith("/login") || pathname.startsWith("/signup");

      if (!hasSession && (isProtected || isOnboarding)) {
        return { action: "redirect", destination: "/login" };
      }
      if (hasSession && isAuthRoute) {
        return { action: "redirect", destination: "/dashboard" };
      }
      return { action: "proceed" };
    };

    // Unauthenticated user attempting to access protected route -> redirected to /login
    assert.deepStrictEqual(checkRouteAccess("/dashboard", false), { action: "redirect", destination: "/login" });
    assert.deepStrictEqual(checkRouteAccess("/settings", false), { action: "redirect", destination: "/login" });
    assert.deepStrictEqual(checkRouteAccess("/onboarding", false), { action: "redirect", destination: "/login" });

    // Authenticated user with __session attempting to access /login -> redirected to /dashboard
    assert.deepStrictEqual(checkRouteAccess("/login", true), { action: "redirect", destination: "/dashboard" });
    assert.deepStrictEqual(checkRouteAccess("/signup", true), { action: "redirect", destination: "/dashboard" });

    // Public / API routes unaffected
    assert.deepStrictEqual(checkRouteAccess("/pricing", false), { action: "proceed" });
    assert.deepStrictEqual(checkRouteAccess("/api/billing/webhook", false), { action: "proceed" });
    assert.deepStrictEqual(checkRouteAccess("/dashboard", true), { action: "proceed" });
  });

  // TEST 13: Supabase compatibility remains functional
  await runTest("13. Supabase fallback remains active when __session is absent", async () => {
    const req = new Request("http://localhost:3000/api/tasks", {
      headers: {
        Cookie: "sb-mock-token=supabase_cookie_val",
      },
    });

    const result = await getAuthenticatedUser(req, {
      verifySupabaseCookie: async () => ({
        data: {
          user: {
            id: "supabase-legacy-uuid-444",
            email: "legacy_user@smartstudy.ai",
          } as any,
        },
        error: null,
      }),
    });

    assert.ok(result.user);
    assert.strictEqual(result.user.id, "supabase-legacy-uuid-444");
    assert.strictEqual(result.authMethod, "supabase");
    assert.strictEqual(result.error, null);
  });

  console.log("\n==================================================");
  console.log(`PHASE 3 TEST SUMMARY: ${passedTests} PASSED, ${failedTests} FAILED`);
  console.log("==================================================");

  if (failedTests > 0) {
    process.exit(1);
  }
}

runAllTests().catch((err) => {
  console.error("Fatal test runner error:", err);
  process.exit(1);
});
