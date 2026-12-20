/**
 * lib/firebase/auth-helper.ts
 *
 * Server-Side Authentication Helper for SmartStudy AI (Firebase Auth).
 *
 * Extracts and verifies user identity exclusively via Firebase Authentication:
 * 1. Mobile / API clients: Authorization: Bearer <Firebase ID Token>
 * 2. Web clients: HTTP-only __session cookie
 */

import { cache } from "react";
import { headers, cookies } from "next/headers";
import {
  isFirebaseAdminConfigured,
  verifyIdToken,
  verifySessionCookie,
} from "./admin";
import { FIREBASE_SESSION_COOKIE_NAME } from "./auth-constants";

export { FIREBASE_SESSION_COOKIE_NAME } from "./auth-constants";

export type AuthMethod = "firebase" | "bearer" | "cookie" | "none";

export interface AuthenticatedUser {
  id: string; // Firebase UID matching Prisma userId
  email: string | null;
  emailVerified: boolean;
  email_verified?: boolean;
  [key: string]: unknown;
}

export interface AuthUserResult {
  user: AuthenticatedUser | null;
  error: Error | null;
  authMethod: AuthMethod;
}

export interface FirebaseAuthUserResult {
  user: AuthenticatedUser | null;
  error: Error | null;
  authMethod: "bearer" | "cookie" | "none";
}

export interface DecodedFirebaseTokenLike {
  uid: string;
  email?: string | null;
  email_verified?: boolean;
}

export interface AuthHelperOptions {
  verifyFirebaseIdToken?: (
    token: string,
    checkRevoked?: boolean
  ) => Promise<DecodedFirebaseTokenLike>;
  verifyFirebaseSessionCookie?: (
    cookie: string,
    checkRevoked?: boolean
  ) => Promise<DecodedFirebaseTokenLike>;
}

const REVOKED_OR_DISABLED_AUTH_CODES = new Set([
  "auth/id-token-revoked",
  "auth/session-cookie-revoked",
  "auth/user-disabled",
]);

function normalizeAuthVerificationError(err: unknown): Error {
  const candidate = err as { code?: unknown; message?: unknown } | null;
  const code = typeof candidate?.code === "string" ? candidate.code : "";
  if (REVOKED_OR_DISABLED_AUTH_CODES.has(code)) {
    const message =
      typeof candidate?.message === "string" && candidate.message.trim()
        ? candidate.message
        : `Firebase authentication rejected (${code})`;
    const error = new Error(message);
    (error as Error & { code?: string }).code = code;
    return error;
  }
  return err instanceof Error ? err : new Error(String(err));
}

/**
 * Safely inspects the unverified payload claims of a JWT to determine whether it
 * matches Firebase issuer claims. Never used for authorization — only to validate
 * token structure before cryptographic verification.
 */
export function inspectJwtIssuer(token: string): "firebase" | "unknown" {
  const parts = token.split(".");
  if (parts.length !== 3) {
    return "unknown";
  }

  try {
    const payloadJson = Buffer.from(parts[1], "base64url").toString("utf-8");
    const payload = JSON.parse(payloadJson);

    if (
      (typeof payload.iss === "string" &&
        (payload.iss.startsWith("https://securetoken.google.com/") ||
          payload.iss === "https://accounts.google.com")) ||
      (typeof payload.firebase === "object" && payload.firebase !== null)
    ) {
      return "firebase";
    }
  } catch {
    return "unknown";
  }

  return "unknown";
}

async function readAuthorizationHeader(request?: Request): Promise<string | null> {
  if (request?.headers) {
    const header = request.headers.get("authorization");
    if (header) return header;
  }

  try {
    const headerStore = await headers();
    return headerStore.get("authorization");
  } catch {
    // headers() may throw outside of a Next.js request context
    return null;
  }
}

async function readSessionCookie(request?: Request): Promise<{ value: string | null; malformed: boolean }> {
  if (request?.headers) {
    const cookieHeader = request.headers.get("cookie");
    if (cookieHeader) {
      const match = cookieHeader.match(
        new RegExp(`(?:^|;\\s*)${FIREBASE_SESSION_COOKIE_NAME}=([^;]*)`)
      );
      if (match) {
        try {
          return { value: decodeURIComponent(match[1]), malformed: false };
        } catch {
          return { value: null, malformed: true };
        }
      }
    }
  }

  try {
    const cookieStore = await cookies();
    const value = cookieStore.get(FIREBASE_SESSION_COOKIE_NAME)?.value || null;
    return { value, malformed: false };
  } catch {
    // cookies() may throw outside of a Next.js request context
    return { value: null, malformed: false };
  }
}

function normalizeFirebaseUser(decoded: DecodedFirebaseTokenLike): AuthenticatedUser {
  const isVerified = Boolean(decoded.email_verified);
  return {
    id: decoded.uid,
    email: decoded.email || null,
    emailVerified: isVerified,
    email_verified: isVerified,
  };
}

/**
 * Per-request memoized Firebase session cookie verification for Server Components.
 * Shares a single verifySessionCookie(cookie, true) revocation check between
 * app/(app)/layout.tsx and child page.tsx renders without weakening security.
 */
const verifySessionCookiePerRequest = cache(
  async (sessionCookie: string): Promise<AuthUserResult> => {
    try {
      const decoded = await verifySessionCookie(sessionCookie, true);

      if (decoded?.uid) {
        return {
          user: normalizeFirebaseUser(decoded),
          error: null,
          authMethod: "firebase",
        };
      }

      return {
        user: null,
        error: new Error("Firebase session verification produced empty user"),
        authMethod: "none",
      };
    } catch (err: unknown) {
      return {
        user: null,
        error: normalizeAuthVerificationError(err),
        authMethod: "none",
      };
    }
  }
);

/**
 * Extracts and verifies the authenticated user from a Request or Next.js server context
 * using Firebase Authentication (ID Token or __session cookie).
 */
export async function getAuthenticatedUser(
  request?: Request,
  options?: AuthHelperOptions
): Promise<AuthUserResult> {
  // 1. Authorization: Bearer <Firebase ID Token>
  const authHeader = await readAuthorizationHeader(request);
  if (authHeader) {
    if (!authHeader.toLowerCase().startsWith("bearer")) {
      return {
        user: null,
        error: new Error("Malformed Authorization header: must use Bearer scheme"),
        authMethod: "none",
      };
    }

    const token = authHeader.substring(6).trim();
    if (!token) {
      return {
        user: null,
        error: new Error("Empty Bearer token"),
        authMethod: "none",
      };
    }

    if (token.split(".").length !== 3) {
      return {
        user: null,
        error: new Error("Malformed JWT token structure"),
        authMethod: "none",
      };
    }

    if (!options?.verifyFirebaseIdToken && !isFirebaseAdminConfigured()) {
      return {
        user: null,
        error: new Error("[Firebase Admin] Firebase Admin SDK is not configured in environment."),
        authMethod: "none",
      };
    }

    try {
      const verifyFn = options?.verifyFirebaseIdToken || verifyIdToken;
      const decoded = await verifyFn(token, true);

      if (decoded?.uid) {
        return {
          user: normalizeFirebaseUser(decoded),
          error: null,
          authMethod: "firebase",
        };
      }

      return {
        user: null,
        error: new Error("Firebase token verification produced empty user"),
        authMethod: "none",
      };
    } catch (err: unknown) {
      return {
        user: null,
        error: normalizeAuthVerificationError(err),
        authMethod: "none",
      };
    }
  }

  // 2. Web Session Cookie (__session)
  const { value: sessionCookie, malformed } = await readSessionCookie(request);
  if (malformed) {
    return {
      user: null,
      error: new Error("Malformed Firebase session cookie"),
      authMethod: "none",
    };
  }

  if (sessionCookie) {
    if (!options?.verifyFirebaseSessionCookie && !isFirebaseAdminConfigured()) {
      return {
        user: null,
        error: new Error("[Firebase Admin] Firebase Admin SDK is not configured in environment."),
        authMethod: "none",
      };
    }

    if (!options?.verifyFirebaseSessionCookie) {
      return await verifySessionCookiePerRequest(sessionCookie);
    }

    try {
      const decoded = await options.verifyFirebaseSessionCookie(sessionCookie, true);

      if (decoded?.uid) {
        return {
          user: normalizeFirebaseUser(decoded),
          error: null,
          authMethod: "firebase",
        };
      }

      return {
        user: null,
        error: new Error("Firebase session verification produced empty user"),
        authMethod: "none",
      };
    } catch (err: unknown) {
      return {
        user: null,
        error: normalizeAuthVerificationError(err),
        authMethod: "none",
      };
    }
  }

  return {
    user: null,
    error: new Error("Missing authentication credentials"),
    authMethod: "none",
  };
}

/**
 * Extracts and verifies the authenticated user from a Request or Next.js server context
 * using Firebase Authentication, reporting the specific transport channel ("bearer" | "cookie").
 */
export async function getFirebaseAuthenticatedUser(
  request?: Request
): Promise<FirebaseAuthUserResult> {
  if (!isFirebaseAdminConfigured()) {
    return {
      user: null,
      error: new Error("[Firebase Admin] Firebase Admin SDK is not configured in environment."),
      authMethod: "none",
    };
  }

  const authHeader = await readAuthorizationHeader(request);
  if (authHeader?.toLowerCase().startsWith("bearer ")) {
    const token = authHeader.substring(7).trim();
    if (token) {
      try {
        const decoded = await verifyIdToken(token, true);
        return {
          user: normalizeFirebaseUser(decoded),
          error: null,
          authMethod: "bearer",
        };
      } catch (err: unknown) {
        return {
          user: null,
          error: normalizeAuthVerificationError(err),
          authMethod: "none",
        };
      }
    }
  }

  const { value: sessionCookie, malformed } = await readSessionCookie(request);
  if (malformed) {
    return {
      user: null,
      error: new Error("Malformed Firebase session cookie"),
      authMethod: "none",
    };
  }

  if (sessionCookie) {
    try {
      const decoded = await verifySessionCookie(sessionCookie, true);
      return {
        user: normalizeFirebaseUser(decoded),
        error: null,
        authMethod: "cookie",
      };
    } catch (err: unknown) {
      return {
        user: null,
        error: normalizeAuthVerificationError(err),
        authMethod: "none",
      };
    }
  }

  return {
    user: null,
    error: null,
    authMethod: "none",
  };
}
