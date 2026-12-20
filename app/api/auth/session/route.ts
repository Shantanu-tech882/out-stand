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
import { prisma } from "@/lib/prisma";
import {
  isFirebaseAdminConfigured,
  verifyIdToken as defaultVerifyIdToken,
  createSessionCookie as defaultCreateSessionCookie,
  revokeRefreshTokens as defaultRevokeRefreshTokens,
} from "@/lib/firebase/admin";
import {
  FIREBASE_SESSION_COOKIE_NAME,
  getAuthenticatedUser,
  type AuthHelperOptions,
} from "@/lib/firebase/auth-helper";
import { validateSameOrigin } from "@/lib/security/csrf";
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
  params?: Promise<Record<string, never>>;
  verifyIdToken?: (
    token: string,
    checkRevoked?: boolean
  ) => Promise<{ uid: string; email?: string | null }>;
  createSessionCookie?: (idToken: string, expiresInMs?: number) => Promise<string>;
  getOnboardingStatus?: (userId: string) => Promise<boolean>;
  revokeRefreshTokens?: (uid: string) => Promise<void>;
  authOptions?: AuthHelperOptions;
}

function extractRequestHostname(request?: Request): string {
  if (!request) return "";

  const hostHeader = request.headers.get("host")?.trim();
  if (hostHeader) {
    if (hostHeader.startsWith("[")) {
      const endBracket = hostHeader.indexOf("]");
      if (endBracket !== -1) {
        return hostHeader.slice(0, endBracket + 1).toLowerCase();
      }
    }
    return hostHeader.split(":")[0].trim().toLowerCase();
  }

  try {
    return new URL(request.url).hostname.toLowerCase();
  } catch {
    return "";
  }
}

export function isSecureRequest(request?: Request): boolean {
  const isProd = process.env.NODE_ENV === "production";

  if (request) {
    // 1. Check standard reverse proxy header (split comma-separated proxy chains)
    const proto = request.headers.get("x-forwarded-proto");
    if (proto) {
      const firstProto = proto.split(",")[0]?.trim().toLowerCase();
      if (firstProto === "https") {
        return true;
      }
    }

    // 2. Check URL protocol
    try {
      const url = new URL(request.url);
      if (url.protocol === "https:") {
        return true;
      }
    } catch {}
  }

  // 3. In production, enforce Secure unless running on local loopback host
  if (isProd) {
    const hostname = extractRequestHostname(request);
    if (
      hostname !== "localhost" &&
      hostname !== "127.0.0.1" &&
      hostname !== "[::1]" &&
      hostname !== "::1"
    ) {
      return true;
    }
  }

  return false;
}

/**
 * POST /api/auth/session
 * Establishes a secure HttpOnly server session from a client Firebase ID token.
 */
export async function POST(request: Request, options?: SessionRouteOptions) {
  const csrfCheck = validateSameOrigin(request);
  if (!csrfCheck.ok) {
    return csrfCheck.response;
  }

  // 0. Enforce rate limiting: 15 req/min per trusted client IP
  const clientIp = getClientIp(request);
  const rateLimit = await checkRateLimit(
    `ip:${clientIp}:auth_session`,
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
    console.error("[Auth Session] Server authentication provider is not configured.");
    return NextResponse.json(
      { error: "Authentication service is temporarily unavailable. Please try again later." },
      { status: 503 }
    );
  }

  // 3. Cryptographically verify the Firebase ID token
  let decodedToken: { uid: string; email?: string | null };
  try {
    decodedToken = await verifyFn(idToken, true);
  } catch (err: unknown) {
    console.error("[Auth Session] Token verification failed:", err);
    return NextResponse.json(
      { error: "Invalid or expired authentication token." },
      { status: 401 }
    );
  }

  // 4. Create server session cookie
  let sessionCookie: string;
  try {
    sessionCookie = await createCookieFn(idToken, SESSION_DURATION_MS);
  } catch (err: unknown) {
    console.error("[Auth Session] Session cookie creation failed:", err);
    return NextResponse.json(
      { error: "Something went wrong while processing your request. Please try again." },
      { status: 500 }
    );
  }

  // 5. Query and enforce onboarding status
  let onboardingCompleted = false;
  try {
    if (options?.getOnboardingStatus) {
      onboardingCompleted = await options.getOnboardingStatus(decodedToken.uid);
    } else {
      const [profile, subjectCount] = await Promise.all([
        prisma.profile.findUnique({
          where: { userId: decodedToken.uid },
          select: { onboardingCompleted: true },
        }),
        prisma.subject.count({
          where: { userId: decodedToken.uid },
        }),
      ]);

      if (profile?.onboardingCompleted) {
        onboardingCompleted = true;
      } else if (subjectCount >= 1) {
        // Existing User Backfill: If user.onboardingCompleted is false but user has >= 1 subject,
        // automatically backfill onboardingCompleted: true so active accounts are never locked out.
        await prisma.profile.upsert({
          where: { userId: decodedToken.uid },
          update: { onboardingCompleted: true },
          create: {
            userId: decodedToken.uid,
            name: decodedToken.email?.split("@")[0] || "Student",
            university: "University",
            onboardingCompleted: true,
          },
        });
        onboardingCompleted = true;
      } else {
        onboardingCompleted = false;
      }
    }
  } catch (dbErr) {
    console.warn("[POST /api/auth/session] Failed to query or backfill onboarding status:", dbErr);
    onboardingCompleted = false;
  }

  // 6. Construct response with HttpOnly __session cookie
  const response = NextResponse.json(
    {
      status: "success",
      onboardingCompleted,
      user: {
        id: decodedToken.uid,
        email: decodedToken.email || null,
      },
    },
    { status: 200 }
  );

  const isSecure = isSecureRequest(request);

  response.cookies.set({
    name: FIREBASE_SESSION_COOKIE_NAME,
    value: sessionCookie,
    httpOnly: true,
    secure: isSecure,
    sameSite: "lax",
    maxAge: SESSION_DURATION_SEC,
    path: "/",
  });

  return response;
}

/**
 * DELETE /api/auth/session
 * Revokes Firebase refresh tokens for the active user and clears the server session cookie.
 */
export async function DELETE(request: Request, options?: SessionRouteOptions) {
  const csrfCheck = validateSameOrigin(request);
  if (!csrfCheck.ok) {
    return csrfCheck.response;
  }

  const clientIp = getClientIp(request);
  const rateLimit = await checkRateLimit(
    `ip:${clientIp}:auth_delete`,
    RATE_LIMIT_POLICIES.AUTH_SESSION
  );
  if (!rateLimit.allowed) {
    return createRateLimitResponse(rateLimit);
  }

  // Revoke server-side refresh tokens when an authenticated user logs out
  try {
    const { user } = await getAuthenticatedUser(request, options?.authOptions);
    if (user?.id && (options?.revokeRefreshTokens || isFirebaseAdminConfigured())) {
      const revokeFn = options?.revokeRefreshTokens || defaultRevokeRefreshTokens;
      await revokeFn(user.id);
    }
  } catch (err) {
    console.warn("[DELETE /api/auth/session] Non-fatal token revocation failure:", err);
  }

  const response = NextResponse.json(
    { status: "logged_out" },
    { status: 200 }
  );

  const isSecure = isSecureRequest(request);

  // Clear __session cookie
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
