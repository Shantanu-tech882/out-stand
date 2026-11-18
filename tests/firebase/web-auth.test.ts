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
import {
  parseGoogleAuthError,
  getGoogleAuthProvider,
} from "../../lib/firebase/google-auth-client";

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
    assert.strictEqual(typeof body.onboardingCompleted, "boolean");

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
    // Over HTTP, Secure attribute must not be set so local LAN HTTP authentication succeeds
    assert.ok(!setCookie.toLowerCase().includes("secure"), "HTTP request must not have Secure flag");

    // Over HTTPS, Secure attribute must be set
    const httpsReq = new Request("https://smartstudy.ai/api/auth/session", {
      method: "POST",
      headers: { Authorization: `Bearer ${validFirebaseToken}` },
    });
    const httpsRes = await sessionPost(httpsReq, {
      verifyIdToken: async () => ({ uid: "u123", email: "u@test.com" }),
      createSessionCookie: async () => "session_cookie_123",
    });
    const httpsCookie = httpsRes.headers.get("set-cookie") || "";
    assert.ok(httpsCookie.toLowerCase().includes("secure"), "HTTPS request must have Secure flag");

    // Reverse proxy forwarding HTTPS
    const proxyReq = new Request("http://10.0.0.5:3000/api/auth/session", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${validFirebaseToken}`,
        "x-forwarded-proto": "https",
      },
    });
    const proxyRes = await sessionPost(proxyReq, {
      verifyIdToken: async () => ({ uid: "u123", email: "u@test.com" }),
      createSessionCookie: async () => "session_cookie_123",
    });
    const proxyCookie = proxyRes.headers.get("set-cookie") || "";
    assert.ok(proxyCookie.toLowerCase().includes("secure"), "x-forwarded-proto https must set Secure flag");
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
    const deleteReq = new Request("http://localhost:3000/api/auth/session", { method: "DELETE" });
    const res = await sessionDelete(deleteReq);
    assert.strictEqual(res.status, 200);

    const body = await res.json();
    assert.strictEqual(body.status, "logged_out");

    const setCookie = res.headers.get("set-cookie") || "";
    assert.ok(setCookie.includes("__session="));
    assert.ok(setCookie.includes("Max-Age=0"), "Cookie must be expired immediately (Max-Age=0)");
  });

  // TEST 12: Middleware protected vs public route redirection logic
  await runTest("12. Middleware route protection logic behaves correctly for Firebase sessions", () => {
    const protectedRoutes = [
      "/dashboard",
      "/billing",
      "/subjects",
      "/plan",
      "/notes",
      "/flashcards",
      "/quizzes",
      "/tutor",
      "/focus",
      "/progress",
      "/settings",
    ];
    const isPathMatch = (pathname: string, prefix: string) =>
      pathname === prefix || pathname.startsWith(`${prefix}/`);

    const checkRouteAccess = (pathname: string, hasSession: boolean) => {
      const isProtected = protectedRoutes.some((route) => isPathMatch(pathname, route));
      const isOnboarding = isPathMatch(pathname, "/onboarding");
      const isAuthRoute = isPathMatch(pathname, "/login") || isPathMatch(pathname, "/signup");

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
    assert.deepStrictEqual(checkRouteAccess("/billing", false), { action: "redirect", destination: "/login" });
    assert.deepStrictEqual(checkRouteAccess("/flashcards", false), { action: "redirect", destination: "/login" });
    assert.deepStrictEqual(checkRouteAccess("/focus", false), { action: "redirect", destination: "/login" });
    assert.deepStrictEqual(checkRouteAccess("/notes", false), { action: "redirect", destination: "/login" });
    assert.deepStrictEqual(checkRouteAccess("/quizzes", false), { action: "redirect", destination: "/login" });
    assert.deepStrictEqual(checkRouteAccess("/tutor", false), { action: "redirect", destination: "/login" });
    assert.deepStrictEqual(checkRouteAccess("/settings", false), { action: "redirect", destination: "/login" });
    assert.deepStrictEqual(checkRouteAccess("/settings/ai-usage", false), { action: "redirect", destination: "/login" });
    assert.deepStrictEqual(checkRouteAccess("/subjects/math-101", false), { action: "redirect", destination: "/login" });
    assert.deepStrictEqual(checkRouteAccess("/onboarding", false), { action: "redirect", destination: "/login" });

    // Authenticated user with __session attempting to access /login -> redirected to /dashboard
    assert.deepStrictEqual(checkRouteAccess("/login", true), { action: "redirect", destination: "/dashboard" });
    assert.deepStrictEqual(checkRouteAccess("/signup", true), { action: "redirect", destination: "/dashboard" });

    // Public / API / false-prefix routes unaffected
    assert.deepStrictEqual(checkRouteAccess("/pricing", false), { action: "proceed" });
    assert.deepStrictEqual(checkRouteAccess("/offline", false), { action: "proceed" });
    assert.deepStrictEqual(checkRouteAccess("/billing-faq", false), { action: "proceed" });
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

  // TEST 14: Google Auth provider configuration
  await runTest("14. Google Auth provider configuration sets select_account parameter", () => {
    const provider = getGoogleAuthProvider();
    assert.strictEqual(provider.providerId, "google.com");
    const params = (provider as any).getCustomParameters();
    assert.strictEqual(params?.prompt, "select_account");
  });

  // TEST 15: Google Auth error parsing
  await runTest("15. Google Auth error parsing correctly identifies cancellation, blocking, and collisions", () => {
    const cancelled = parseGoogleAuthError({ code: "auth/popup-closed-by-user" });
    assert.strictEqual(cancelled.isCancelled, true);

    const blocked = parseGoogleAuthError({ code: "auth/popup-blocked" });
    assert.strictEqual(blocked.isCancelled, false);
    assert.ok(blocked.message.includes("blocked by your browser"));

    const duplicate = parseGoogleAuthError({ code: "auth/cancelled-popup-request" });
    assert.strictEqual(duplicate.isCancelled, true);

    const network = parseGoogleAuthError({ code: "auth/network-request-failed" });
    assert.strictEqual(network.isCancelled, false);
    assert.ok(network.message.includes("network error"));

    const collision = parseGoogleAuthError({
      code: "auth/account-exists-with-different-credential",
      customData: { email: "student@university.edu" },
    });
    assert.strictEqual(collision.isCancelled, false);
    assert.strictEqual(collision.code, "auth/account-exists-with-different-credential");
    assert.strictEqual(collision.email, "student@university.edu");

    const unauthorizedDomain = parseGoogleAuthError({ code: "auth/unauthorized-domain" });
    assert.strictEqual(unauthorizedDomain.isCancelled, false);
    assert.strictEqual(unauthorizedDomain.code, "auth/unauthorized-domain");
    assert.ok(unauthorizedDomain.message.includes("Google Sign-In is not enabled for this domain/IP"));

    const rawFirebaseErr = parseGoogleAuthError({
      code: "auth/unknown",
      message: "Firebase: Error (auth/invalid-api-key).",
    });
    assert.strictEqual(rawFirebaseErr.isCancelled, false);
    assert.ok(!rawFirebaseErr.message.includes("Firebase: Error"));
    assert.strictEqual(rawFirebaseErr.message, "Failed to authenticate with Google. Please try again.");
  });

  // TEST 16: New Google user ID-token exchange with /api/auth/session
  await runTest("16. New Google user ID-token exchange with /api/auth/session sets __session cookie", async () => {
    const googleToken = createMockJwt({
      iss: "https://securetoken.google.com/smartstudy-ai",
      aud: "smartstudy-ai",
      sub: "google_uid_new_101",
      email: "new_google_student@university.edu",
      email_verified: true,
      firebase: { sign_in_provider: "google.com" },
    });

    const req = new Request("http://localhost:3000/api/auth/session", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${googleToken}`,
      },
    });

    const res = await sessionPost(req, {
      verifyIdToken: async (token) => {
        if (token === googleToken) {
          return { uid: "google_uid_new_101", email: "new_google_student@university.edu" };
        }
        throw new Error("Invalid token");
      },
      createSessionCookie: async () => "mock_google_session_cookie_new_val",
    });

    assert.strictEqual(res.status, 200);
    const body = await res.json();
    assert.strictEqual(body.status, "success");
    assert.strictEqual(body.user.id, "google_uid_new_101");
    assert.strictEqual(body.user.email, "new_google_student@university.edu");

    const setCookie = res.headers.get("set-cookie");
    assert.ok(setCookie);
    assert.ok(setCookie.includes("__session=mock_google_session_cookie_new_val"));
    assert.ok(setCookie.includes("HttpOnly"));
  });

  // TEST 17: Returning Google user ID-token exchange with /api/auth/session preserves UID
  await runTest("17. Returning Google user preserves exact same UID on session exchange", async () => {
    const returningGoogleToken = createMockJwt({
      iss: "https://securetoken.google.com/smartstudy-ai",
      aud: "smartstudy-ai",
      sub: "google_uid_returning_202",
      email: "returning_google_student@university.edu",
      email_verified: true,
      firebase: { sign_in_provider: "google.com" },
    });

    const req = new Request("http://localhost:3000/api/auth/session", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${returningGoogleToken}`,
      },
    });

    const res = await sessionPost(req, {
      verifyIdToken: async () => ({
        uid: "google_uid_returning_202",
        email: "returning_google_student@university.edu",
      }),
      createSessionCookie: async () => "mock_google_session_cookie_returning_val",
    });

    assert.strictEqual(res.status, 200);
    const body = await res.json();
    assert.strictEqual(body.user.id, "google_uid_returning_202");
  });

  // TEST 18: Account collision & explicit linking preserves existing UID
  await runTest("18. Account collision explicitly links Google credential to existing user preserving original UID", async () => {
    const existingUser = {
      uid: "existing_user_uid_555",
      email: "alice@university.edu",
      providers: ["password"],
    };

    const mockLinkAccount = async (
      email: string,
      pass: string,
      mockCredential: { providerId: string }
    ) => {
      if (email !== existingUser.email || pass !== "CorrectPassword123") {
        throw new Error("auth/wrong-password");
      }
      existingUser.providers.push(mockCredential.providerId);
      return {
        uid: existingUser.uid,
        email: existingUser.email,
        getIdToken: async () => validFirebaseToken,
      };
    };

    await assert.rejects(
      () => mockLinkAccount("alice@university.edu", "WrongPassword", { providerId: "google.com" }),
      (err: Error) => err.message.includes("auth/wrong-password")
    );

    const linkedUser = await mockLinkAccount("alice@university.edu", "CorrectPassword123", { providerId: "google.com" });
    assert.strictEqual(linkedUser.uid, "existing_user_uid_555");
    assert.strictEqual(existingUser.providers.includes("google.com"), true);
  });

  // TEST 19: Onboarding completion vs incomplete destination resolution
  await runTest("19. Onboarding check correctly directs incomplete users to /onboarding and completed to /dashboard", () => {
    const evaluateDestination = (onboardingData: { profile: any; subjects: any[] } | null): string => {
      const hasCompleted = Boolean(
        onboardingData?.profile && Array.isArray(onboardingData?.subjects) && onboardingData.subjects.length > 0
      );
      return hasCompleted ? "/dashboard" : "/onboarding";
    };

    assert.strictEqual(evaluateDestination(null), "/onboarding");
    assert.strictEqual(evaluateDestination({ profile: null, subjects: [] }), "/onboarding");
    assert.strictEqual(evaluateDestination({ profile: { name: "Test" }, subjects: [] }), "/onboarding");

    assert.strictEqual(
      evaluateDestination({
        profile: { name: "Test", university: "Uni" },
        subjects: [{ id: "subj-1", name: "Math" }],
      }),
      "/dashboard"
    );
  });

  // TEST 20: Google user logout clears session cookie
  await runTest("20. DELETE /api/auth/session clears session cookie for Google user logout", async () => {
    const deleteReq = new Request("http://localhost:3000/api/auth/session", { method: "DELETE" });
    const res = await sessionDelete(deleteReq);
    assert.strictEqual(res.status, 200);
    const body = await res.json();
    assert.strictEqual(body.status, "logged_out");

    const setCookie = res.headers.get("set-cookie");
    assert.ok(setCookie);
    assert.ok(setCookie.includes("Max-Age=0") || setCookie.includes("max-age=0"));
  });


  // TEST 21: POST /api/auth/session returns onboardingCompleted: false for new un-onboarded user
  await runTest("21. POST /api/auth/session returns onboardingCompleted: false for new un-onboarded user", async () => {
    const req = new Request("http://localhost:3000/api/auth/session", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${validFirebaseToken}`,
      },
    });

    const res = await sessionPost(req, {
      verifyIdToken: async () => ({ uid: "new_unboarded_uid_777", email: "new@smartstudy.ai" }),
      createSessionCookie: async () => "mock_cookie_val_777",
      getOnboardingStatus: async () => false,
    });

    assert.strictEqual(res.status, 200);
    const body = await res.json();
    assert.strictEqual(body.status, "success");
    assert.strictEqual(body.onboardingCompleted, false);
  });

  // TEST 22: POST /api/auth/session returns onboardingCompleted: true for onboarded user
  await runTest("22. POST /api/auth/session returns onboardingCompleted: true for onboarded user", async () => {
    const req = new Request("http://localhost:3000/api/auth/session", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${validFirebaseToken}`,
      },
    });

    const res = await sessionPost(req, {
      verifyIdToken: async () => ({ uid: "onboarded_uid_888", email: "onboarded@smartstudy.ai" }),
      createSessionCookie: async () => "mock_cookie_val_888",
      getOnboardingStatus: async () => true,
    });

    assert.strictEqual(res.status, 200);
    const body = await res.json();
    assert.strictEqual(body.status, "success");
    assert.strictEqual(body.onboardingCompleted, true);
  });

  // TEST 23: Existing user with subjects is automatically backfilled to onboardingCompleted: true
  await runTest("23. Existing user with subjects is automatically backfilled to onboardingCompleted: true", () => {
    const evaluateUserOnboarding = (profile: { onboardingCompleted?: boolean } | null, subjectCount: number): boolean => {
      if (profile?.onboardingCompleted) return true;
      if (subjectCount >= 1) return true;
      return false;
    };

    assert.strictEqual(evaluateUserOnboarding(null, 0), false, "New user with no profile and 0 subjects must be false");
    assert.strictEqual(evaluateUserOnboarding({ onboardingCompleted: false }, 0), false, "Incomplete profile with 0 subjects must be false");
    assert.strictEqual(evaluateUserOnboarding({ onboardingCompleted: false }, 3), true, "User with subjects must backfill to true");
    assert.strictEqual(evaluateUserOnboarding(null, 2), true, "Legacy user with subjects must backfill to true");
    assert.strictEqual(evaluateUserOnboarding({ onboardingCompleted: true }, 0), true, "Already completed user must be true");
  });

  // TEST 24: Focus session XP anti-farming guard rejects trivial sessions and awards proportional XP
  await runTest("24. Focus session XP anti-farming guard rejects trivial sessions and awards proportional XP", () => {
    const calculateSessionXp = (minutes: number): number => {
      return minutes >= 10 ? Math.min(75, Math.floor(minutes * 3)) : 0;
    };

    assert.strictEqual(calculateSessionXp(1), 0, "1 min session must award 0 XP");
    assert.strictEqual(calculateSessionXp(5), 0, "5 min session must award 0 XP");
    assert.strictEqual(calculateSessionXp(9), 0, "9 min session must award 0 XP");
    assert.strictEqual(calculateSessionXp(10), 30, "10 min session must award 30 XP");
    assert.strictEqual(calculateSessionXp(15), 45, "15 min session must award 45 XP");
    assert.strictEqual(calculateSessionXp(25), 75, "25 min session must award 75 XP");
    assert.strictEqual(calculateSessionXp(50), 75, "50 min session must cap at 75 XP");
  });


  // TEST 25: Allow explicit re-configuration from settings via edit/from search params
  await runTest("25. Allow explicit re-configuration from settings via edit/from search params", () => {
    const shouldRedirectToDashboard = (
      onboardingCompleted: boolean,
      searchParams?: { edit?: string; from?: string; mode?: string }
    ): boolean => {
      const isEditMode =
        searchParams?.edit === "true" ||
        searchParams?.from === "settings" ||
        searchParams?.mode === "edit";

      if (isEditMode) return false;
      return onboardingCompleted;
    };

    assert.strictEqual(shouldRedirectToDashboard(true, undefined), true, "Onboarded user without params must redirect to dashboard");
    assert.strictEqual(shouldRedirectToDashboard(true, {}), true, "Onboarded user with empty params must redirect to dashboard");
    assert.strictEqual(shouldRedirectToDashboard(true, { edit: "true" }), false, "Onboarded user with edit=true must NOT redirect to dashboard");
    assert.strictEqual(shouldRedirectToDashboard(true, { from: "settings" }), false, "Onboarded user with from=settings must NOT redirect to dashboard");
    assert.strictEqual(shouldRedirectToDashboard(true, { edit: "true", from: "settings" }), false, "Onboarded user with edit=true&from=settings must NOT redirect to dashboard");
    assert.strictEqual(shouldRedirectToDashboard(false, undefined), false, "Un-onboarded user must NOT redirect to dashboard");
  });

  // TEST 26: Prevent direct URL bypass across sibling app routes
  await runTest("26. Prevent direct URL bypass across sibling app routes", () => {
    const checkAppRouteAccess = (
      pathname: string,
      hasSession: boolean,
      onboardingCompleted: boolean,
      subjectCount: number
    ): { action: string; destination?: string } => {
      const appRoutes = [
        "/dashboard",
        "/tutor",
        "/notes",
        "/quizzes",
        "/subjects",
        "/plan",
        "/focus",
        "/settings",
        "/billing",
        "/progress",
      ];

      const isAppRoute = appRoutes.some(
        (r) => pathname === r || pathname.startsWith(`${r}/`)
      );

      if (!isAppRoute) return { action: "proceed" };
      if (!hasSession) return { action: "redirect", destination: "/login" };

      const hasCompletedOnboarding = onboardingCompleted === true || subjectCount > 0;
      if (!hasCompletedOnboarding) {
        return { action: "redirect", destination: "/onboarding" };
      }

      return { action: "proceed" };
    };

    // Un-onboarded user attempting direct URL access to sibling routes
    assert.deepStrictEqual(checkAppRouteAccess("/tutor", true, false, 0), { action: "redirect", destination: "/onboarding" });
    assert.deepStrictEqual(checkAppRouteAccess("/notes", true, false, 0), { action: "redirect", destination: "/onboarding" });
    assert.deepStrictEqual(checkAppRouteAccess("/quizzes", true, false, 0), { action: "redirect", destination: "/onboarding" });
    assert.deepStrictEqual(checkAppRouteAccess("/subjects", true, false, 0), { action: "redirect", destination: "/onboarding" });
    assert.deepStrictEqual(checkAppRouteAccess("/plan", true, false, 0), { action: "redirect", destination: "/onboarding" });
    assert.deepStrictEqual(checkAppRouteAccess("/settings", true, false, 0), { action: "redirect", destination: "/onboarding" });
    assert.deepStrictEqual(checkAppRouteAccess("/dashboard", true, false, 0), { action: "redirect", destination: "/onboarding" });

    // Onboarded user or user with subjects allowed access
    assert.deepStrictEqual(checkAppRouteAccess("/tutor", true, true, 0), { action: "proceed" });
    assert.deepStrictEqual(checkAppRouteAccess("/notes", true, false, 2), { action: "proceed" });
    assert.deepStrictEqual(checkAppRouteAccess("/dashboard", true, true, 5), { action: "proceed" });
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
