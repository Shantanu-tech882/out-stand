/**
 * app/api/auth/session/route.ts
 *
 * Web Authentication Session Endpoint for SmartStudy AI.
 *
 * Handlers:
 * - POST: Exchanges a verified Firebase ID Token for a secure HttpOnly __session cookie.
 * - DELETE: Clears the __session cookie (server-side logout).
 *
 * Security:
 * - Requires Authorization: Bearer <Firebase ID token>
 * - Cryptographically verifies token via Firebase Admin verifyIdToken()
 * - Issues server session cookie via Firebase Admin createSessionCookie()
 * - Sets HttpOnly, Secure (in production), SameSite=Lax, Path=/ cookie
 * - Strictly rejects unverified, missing, malformed, or expired tokens
 */

import { NextResponse } from "next/server";
import {
  isFirebaseAdminConfigured,
  verifyIdToken as defaultVerifyIdToken,
  createSessionCookie as defaultCreateSessionCookie,
} from "@/lib/firebase/admin";
import { FIREBASE_SESSION_COOKIE_NAME } from "@/lib/firebase/auth-helper";
import {
  checkRateLimit,
  createRateLimitResponse,
  getClientIp,
  RATE_LIMIT_POLICIES,
} from "@/lib/rate-limiter";

// Session duration: 5 days in milliseconds (Firebase maximum is 14 days)
const SESSION_DURATION_MS = 5 * 24 * 60 * 60 * 1000;
const SESSION_DURATION_SEC = 5 * 24 * 60 * 60;

export interface SessionRouteOptions {
  verifyIdToken?: (
    token: string,
    checkRevoked?: boolean
  ) => Promise<{ uid: string; email?: string | null }>;
  createSessionCookie?: (idToken: string, expiresInMs?: number) => Promise<string>;
}

/**
 * POST /api/auth/session
 * Establishes a secure HttpOnly server session from a client Firebase ID token.
 */
export async function POST(request: Request, options?: SessionRouteOptions) {
  // 0. Enforce rate limiting: 15 req/min per trusted client IP
  const clientIp = getClientIp(request);
  const rateLimit = await checkRateLimit(
    `ip:${clientIp}`,
    RATE_LIMIT_POLICIES.AUTH_SESSION
  );
  if (!rateLimit.allowed) {
    return createRateLimitResponse(rateLimit);
  }

  const verifyFn = options?.verifyIdToken || defaultVerifyIdToken;
  const createCookieFn = options?.createSessionCookie || defaultCreateSessionCookie;

  // 1. Extract and validate Authorization header
  const authHeader = request.headers.get("authorization");
  if (!authHeader) {
    return NextResponse.json(
      { error: "Missing Authorization header." },
      { status: 401 }
    );
  }

  if (!authHeader.toLowerCase().startsWith("bearer")) {
    return NextResponse.json(
      { error: "Malformed Authorization header: Bearer scheme required." },
      { status: 400 }
    );
  }

  const idToken = authHeader.substring(6).trim();
  if (!idToken) {
    return NextResponse.json(
      { error: "Empty Bearer token provided." },
      { status: 400 }
    );
  }

  // 2. Guard against unconfigured server environment (unless custom verifier injected)
  if (!options?.verifyIdToken && !isFirebaseAdminConfigured()) {
    return NextResponse.json(
      { error: "Firebase Admin is not configured on this server." },
      { status: 503 }
    );
  }

  // 3. Cryptographically verify the Firebase ID token
  let decodedToken: { uid: string; email?: string | null };
  try {
    decodedToken = await verifyFn(idToken, true);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Token verification failed";
    return NextResponse.json(
      { error: `Invalid or expired Firebase ID token: ${message}` },
      { status: 401 }
    );
  }

  // 4. Create server session cookie
  let sessionCookie: string;
  try {
    sessionCookie = await createCookieFn(idToken, SESSION_DURATION_MS);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to create session cookie";
    return NextResponse.json(
      { error: `Session cookie creation failed: ${message}` },
      { status: 500 }
    );
  }

  // 5. Construct response with HttpOnly __session cookie
  const response = NextResponse.json(
    {
      status: "success",
      user: {
        id: decodedToken.uid,
        email: decodedToken.email || null,
      },
    },
    { status: 200 }
  );

  response.cookies.set({
    name: FIREBASE_SESSION_COOKIE_NAME,
    value: sessionCookie,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: SESSION_DURATION_SEC,
    path: "/",
  });

  return response;
}

/**
 * DELETE /api/auth/session
 * Destroys the server session cookie on logout.
 */
export async function DELETE() {
  const response = NextResponse.json(
    { status: "logged_out" },
    { status: 200 }
  );

  // Clear __session cookie
  response.cookies.set({
    name: FIREBASE_SESSION_COOKIE_NAME,
    value: "",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 0,
    path: "/",
  });

  return response;
}
