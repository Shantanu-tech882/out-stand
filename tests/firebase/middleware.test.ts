import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { updateSession } from "../../lib/firebase/middleware";

const PROTECTED_ROOTS = [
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

const NESTED_PROTECTED_ROUTES = [
  "/subjects/math-101",
  "/subjects/uuid-1234/edit",
  "/settings/ai-usage",
  "/billing/history",
  "/notes/note-456",
  "/flashcards/deck-789",
  "/quizzes/quiz-101/attempt",
];

const FALSE_PREFIX_ROUTES = [
  "/billing-faq",
  "/planet",
  "/notes-public",
  "/focus-mode",
  "/settings-help",
  "/tutor-info",
];

const PUBLIC_ROUTES = [
  "/pricing",
  "/offline",
];

const AUTH_ROUTES = [
  "/login",
  "/signup",
  "/forgot-password",
  "/reset-password",
];

const API_ROUTES = [
  "/api/billing/webhook",
  "/api/tasks",
  "/api/ai/tutor",
];

async function main(): Promise<void> {
  const previousUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const previousAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const previousPublishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  let passedTests = 0;

  try {
    // 1. Unauthenticated requests to all 11 protected route roots redirect to /login (307)
    for (const route of PROTECTED_ROOTS) {
      const req = new NextRequest(`https://smartstudy.test${route}`);
      const res = await updateSession(req);
      assert.equal(res.status, 307, `Expected 307 for unauthenticated ${route}, got ${res.status}`);
      assert.equal(
        new URL(res.headers.get("location")!).pathname,
        "/login",
        `Expected location /login for ${route}`
      );
      passedTests++;
    }

    // 2. Unauthenticated requests to nested protected routes redirect to /login (307)
    for (const route of NESTED_PROTECTED_ROUTES) {
      const req = new NextRequest(`https://smartstudy.test${route}`);
      const res = await updateSession(req);
      assert.equal(res.status, 307, `Expected 307 for nested unauthenticated ${route}`);
      assert.equal(
        new URL(res.headers.get("location")!).pathname,
        "/login",
        `Expected location /login for nested ${route}`
      );
      passedTests++;
    }

    // 3. Unauthenticated requests to onboarding route redirect to /login (307)
    {
      const req = new NextRequest("https://smartstudy.test/onboarding");
      const res = await updateSession(req);
      assert.equal(res.status, 307);
      assert.equal(new URL(res.headers.get("location")!).pathname, "/login");
      passedTests++;
    }

    // 4. False-prefix routes do NOT trigger 307 redirect to /login (pass through to downstream handler)
    for (const route of FALSE_PREFIX_ROUTES) {
      const req = new NextRequest(`https://smartstudy.test${route}`);
      const res = await updateSession(req);
      assert.notEqual(
        res.status,
        307,
        `Route ${route} should not match protected app route prefixes`
      );
      passedTests++;
    }

    // 5. Public routes without session return 200 (pass through)
    for (const route of PUBLIC_ROUTES) {
      const req = new NextRequest(`https://smartstudy.test${route}`);
      const res = await updateSession(req);
      assert.equal(res.status, 200, `Expected 200 for public route ${route}`);
      assert.equal(res.headers.get("x-middleware-next"), "1");
      passedTests++;
    }

    // 6. Guest auth routes without session return 200 (pass through)
    for (const route of AUTH_ROUTES) {
      const req = new NextRequest(`https://smartstudy.test${route}`);
      const res = await updateSession(req);
      assert.equal(res.status, 200, `Expected 200 for unauthenticated auth route ${route}`);
      assert.equal(res.headers.get("x-middleware-next"), "1");
      passedTests++;
    }

    // 7. Authenticated protected routes with __session cookie pass through (200)
    for (const route of PROTECTED_ROOTS) {
      const req = new NextRequest(`https://smartstudy.test${route}`, {
        headers: { cookie: "__session=mock-firebase-session-cookie" },
      });
      const res = await updateSession(req);
      assert.equal(res.status, 200, `Expected 200 for authenticated ${route}`);
      assert.equal(res.headers.get("x-middleware-next"), "1");
      passedTests++;
    }

    // 8. Authenticated auth routes with __session cookie redirect to /dashboard (307)
    for (const route of AUTH_ROUTES) {
      const req = new NextRequest(`https://smartstudy.test${route}`, {
        headers: { cookie: "__session=mock-firebase-session-cookie" },
      });
      const res = await updateSession(req);
      assert.equal(res.status, 307, `Expected 307 for authenticated auth route ${route}`);
      assert.equal(
        new URL(res.headers.get("location")!).pathname,
        "/dashboard",
        `Expected location /dashboard for authenticated ${route}`
      );
      passedTests++;
    }

    // 9. Authenticated onboarding route with __session cookie passes through (200)
    {
      const req = new NextRequest("https://smartstudy.test/onboarding", {
        headers: { cookie: "__session=mock-firebase-session-cookie" },
      });
      const res = await updateSession(req);
      assert.equal(res.status, 200);
      assert.equal(res.headers.get("x-middleware-next"), "1");
      passedTests++;
    }

    // 10. API routes without session pass through middleware without redirecting to /login
    for (const route of API_ROUTES) {
      const req = new NextRequest(`https://smartstudy.test${route}`);
      const res = await updateSession(req);
      assert.equal(
        res.status,
        200,
        `API route ${route} must pass through middleware without redirect`
      );
      assert.equal(res.headers.get("x-middleware-next"), "1");
      passedTests++;
    }

    console.log(`PASS: All ${passedTests} middleware route protection & boundary test cases passed successfully.`);
  } finally {
    if (previousUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL = previousUrl;

    if (previousAnonKey === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    else process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = previousAnonKey;

    if (previousPublishableKey === undefined) {
      delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    } else {
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = previousPublishableKey;
    }
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Middleware test failed.");
  process.exitCode = 1;
});
