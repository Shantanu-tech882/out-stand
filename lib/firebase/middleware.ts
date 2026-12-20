import { NextResponse, type NextRequest } from "next/server";
import { FIREBASE_SESSION_COOKIE_NAME } from "./auth-constants";
import { validateSameOrigin } from "@/lib/security/csrf";

/**
 * Firebase-only Next.js middleware session guard.
 * Protected pages and API routes still cryptographically verify Firebase cookies
 * or Bearer ID tokens server-side via Firebase Admin SDK.
 */
const PROTECTED_APP_ROUTES = [
  "/dashboard",
  "/billing",
  "/pricing",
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

function isPathMatchingPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export async function updateSession(request: NextRequest) {
  const response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  const isAuthenticated = Boolean(
    request.cookies.get(FIREBASE_SESSION_COOKIE_NAME)?.value
  );
  const { pathname } = request.nextUrl;

  if (isPathMatchingPrefix(pathname, "/api")) {
    const csrfCheck = validateSameOrigin(request);
    if (!csrfCheck.ok) {
      return csrfCheck.response;
    }
  }

  const isProtectedAppRoute = PROTECTED_APP_ROUTES.some((route) =>
    isPathMatchingPrefix(pathname, route)
  );

  const isOnboardingRoute = isPathMatchingPrefix(pathname, "/onboarding");
  const isAuthRoute =
    isPathMatchingPrefix(pathname, "/login") ||
    isPathMatchingPrefix(pathname, "/signup") ||
    isPathMatchingPrefix(pathname, "/forgot-password") ||
    isPathMatchingPrefix(pathname, "/reset-password");

  if (!isAuthenticated && (isProtectedAppRoute || isOnboardingRoute)) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  if (isAuthenticated && isAuthRoute) {
    // Prevent /login <-> /dashboard redirect loops when the server rejected a stale/revoked cookie.
    if (request.nextUrl.searchParams.get("session_expired") === "1") {
      const forwardedProto = request.headers
        .get("x-forwarded-proto")
        ?.split(",")[0]
        ?.trim()
        .toLowerCase();
      const isSecure =
        forwardedProto === "https" ||
        request.nextUrl.protocol === "https:" ||
        (process.env.NODE_ENV === "production" &&
          request.nextUrl.hostname !== "localhost" &&
          request.nextUrl.hostname !== "127.0.0.1");
      response.cookies.set({
        name: FIREBASE_SESSION_COOKIE_NAME,
        value: "",
        httpOnly: true,
        secure: isSecure,
        sameSite: "lax",
        maxAge: 0,
        path: "/",
      });
      return response;
    }

    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    return NextResponse.redirect(url);
  }

  return response;
}
