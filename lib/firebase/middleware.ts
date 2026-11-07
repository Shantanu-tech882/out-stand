import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { FIREBASE_SESSION_COOKIE_NAME } from "./auth-constants";

/**
 * Refreshes legacy Supabase sessions only when no Firebase session cookie is
 * present. Protected pages and APIs still verify Firebase cookies server-side.
 */
const PROTECTED_APP_ROUTES = [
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

function isPathMatchingPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  const hasFirebaseSession = Boolean(
    request.cookies.get(FIREBASE_SESSION_COOKIE_NAME)?.value
  );
  let hasSupabaseSession = false;

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!hasFirebaseSession && supabaseUrl && supabaseAnonKey) {
    const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
      cookies: {
        get(name: string) {
          return request.cookies.get(name)?.value;
        },
        set(name: string, value: string, options: CookieOptions) {
          request.cookies.set({ name, value, ...options });
          response = NextResponse.next({
            request: {
              headers: request.headers,
            },
          });
          response.cookies.set({ name, value, ...options });
        },
        remove(name: string, options: CookieOptions) {
          request.cookies.set({ name, value: "", ...options });
          response = NextResponse.next({
            request: {
              headers: request.headers,
            },
          });
          response.cookies.set({ name, value: "", ...options });
        },
      },
    });

    const {
      data: { user },
    } = await supabase.auth.getUser();
    hasSupabaseSession = Boolean(user);
  }

  const isAuthenticated = hasFirebaseSession || hasSupabaseSession;
  const { pathname } = request.nextUrl;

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
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    return NextResponse.redirect(url);
  }

  return response;
}
