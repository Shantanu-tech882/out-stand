/**
 * lib/firebase/auth-helper.ts
 *
 * Firebase Authentication Helper for SmartStudy AI (Server-Side).
 *
 * In Phase 2:
 * Exposes the Firebase-specific authentication helper getFirebaseAuthenticatedUser(),
 * and re-exports the unified dual-auth bridge getAuthenticatedUser() for forward-compatibility.
 */

import { headers, cookies } from "next/headers";
import {
  isFirebaseAdminConfigured,
  verifyIdToken,
  verifySessionCookie,
} from "./admin";
import { FIREBASE_SESSION_COOKIE_NAME } from "./auth-constants";

export { FIREBASE_SESSION_COOKIE_NAME } from "./auth-constants";

export {
  getAuthenticatedUser,
  inspectJwtIssuer,
  type AuthUserResult,
  type AuthMethod,
  type AuthHelperOptions,
} from "../supabase/auth-helper";

export interface AuthenticatedUser {
  id: string; // Firebase UID (or mapped Supabase UUID), matching Prisma userId
  email: string | null;
  emailVerified: boolean;
  email_verified?: boolean;
}

export interface FirebaseAuthUserResult {
  user: AuthenticatedUser | null;
  error: Error | null;
  authMethod: "bearer" | "cookie" | "none";
}

/**
 * Extracts and verifies the authenticated user from a Request or Next.js server context
 * strictly using Firebase Authentication (ID Token or Session Cookie).
 *
 * Verification order:
 * 1. Mobile Authorization: Bearer <idToken>
 * 2. Web Session Cookie: __session (HTTP-only)
 *
 * @param request - Optional standard Request object
 */
export async function getFirebaseAuthenticatedUser(
  request?: Request
): Promise<FirebaseAuthUserResult> {
  // If Firebase Admin credentials are not yet configured in environment, fail gracefully
  if (!isFirebaseAdminConfigured()) {
    return {
      user: null,
      error: new Error("[Firebase Admin] Firebase Admin SDK is not configured in environment."),
      authMethod: "none",
    };
  }

  // 1. Try extracting Bearer ID token from Request or Next.js headers (Mobile)
  let authHeader: string | null = null;

  if (request?.headers) {
    authHeader = request.headers.get("authorization");
  }

  if (!authHeader) {
    try {
      const headerStore = headers();
      authHeader = headerStore.get("authorization");
    } catch {
      // headers() may throw if called outside of request context
    }
  }

  if (authHeader?.startsWith("Bearer ") || authHeader?.startsWith("bearer ")) {
    const token = authHeader.substring(7).trim();
    if (token) {
      try {
        const decoded = await verifyIdToken(token);
          const isVerified = Boolean(decoded.email_verified);
          return {
            user: {
              id: decoded.uid,
              email: decoded.email || null,
              emailVerified: isVerified,
              email_verified: isVerified,
            },
            error: null,
            authMethod: "bearer",
          };
      } catch (err: unknown) {
        const error = err instanceof Error ? err : new Error(String(err));
        return {
          user: null,
          error,
          authMethod: "none",
        };
      }
    }
  }

  // 2. Fall back to cookie-based session verification (Web)
  let sessionCookie: string | null = null;

  if (request?.headers) {
    const cookieHeader = request.headers.get("cookie");
    if (cookieHeader) {
      const match = cookieHeader.match(
        new RegExp(`(?:^|;\\s*)${FIREBASE_SESSION_COOKIE_NAME}=([^;]*)`)
      );
      if (match) {
        sessionCookie = decodeURIComponent(match[1]);
      }
    }
  }

  if (!sessionCookie) {
    try {
      const cookieStore = cookies();
      sessionCookie = cookieStore.get(FIREBASE_SESSION_COOKIE_NAME)?.value || null;
    } catch {
      // cookies() may throw outside request context
    }
  }

  if (sessionCookie) {
    try {
      const decoded = await verifySessionCookie(sessionCookie);
      const isVerified = Boolean(decoded.email_verified);
      return {
        user: {
          id: decoded.uid,
          email: decoded.email || null,
          emailVerified: isVerified,
          email_verified: isVerified,
        },
        error: null,
        authMethod: "cookie",
      };
    } catch (err: unknown) {
      const error = err instanceof Error ? err : new Error(String(err));
      return {
        user: null,
        error,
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
