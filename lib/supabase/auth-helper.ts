/**
 * lib/supabase/auth-helper.ts
 *
 * Universal Authentication Abstraction Bridge for SmartStudy AI (Server-Side).
 *
 * Phase 2 Implementation:
 * Supports dual-authentication:
 * 1. Firebase Authentication (Primary Target):
 *    - Mobile clients: Authorization: Bearer <Firebase ID Token>
 *    - Web clients: HTTP-only __session cookie
 * 2. Supabase Authentication (Compatibility Path):
 *    - Mobile clients: Authorization: Bearer <Supabase JWT>
 *    - Web clients: Supabase SSR session cookies
 *
 * PRESERVED CONTRACT:
 * All 28 API routes continue using getAuthenticatedUser(request) returning:
 * {
 *   user: { id: string, email: string | null },
 *   error: Error | null,
 *   authMethod: "firebase" | "supabase" | "none"
 * }
 */

import { createClient as createCookieClient } from "./server";
import { createClient as createBareClient, type User } from "@supabase/supabase-js";
import { headers, cookies } from "next/headers";
import {
  isFirebaseAdminConfigured,
  verifyIdToken,
  verifySessionCookie,
} from "../firebase/admin";

export type AuthMethod = "firebase" | "supabase" | "bearer" | "cookie" | "none";

export interface AuthenticatedUser {
  id: string; // Firebase UID or Supabase UUID
  email: string | null;
  emailVerified: boolean;
  email_verified?: boolean; // Backward-compatibility alias
  [key: string]: unknown;
}

export interface AuthUserResult {
  user: AuthenticatedUser | null;
  error: Error | null;
  authMethod: AuthMethod;
}

export interface AuthHelperOptions {
  verifyFirebaseIdToken?: (
    token: string
  ) => Promise<{ uid: string; email?: string | null; email_verified?: boolean }>;
  verifyFirebaseSessionCookie?: (
    cookie: string
  ) => Promise<{ uid: string; email?: string | null; email_verified?: boolean }>;
  verifySupabaseToken?: (
    token: string
  ) => Promise<{ data: { user: User | null }; error: { message: string } | null }>;
  verifySupabaseCookie?: () => Promise<{
    data: { user: User | null };
    error: { message: string } | null;
  }>;
}

export const FIREBASE_SESSION_COOKIE_NAME = "__session";

/**
 * Safely inspects the unverified payload claims of a JWT to determine
 * whether it is an intended Firebase token, Supabase token, or unknown.
 * NOTE: This is NEVER used for authorization — only to route to the correct
 * cryptographic verification engine. Unverified claims are never trusted.
 */
export function inspectJwtIssuer(token: string): "firebase" | "supabase" | "unknown" {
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

    if (
      (typeof payload.iss === "string" && payload.iss.includes("supabase.co")) ||
      payload.aud === "authenticated"
    ) {
      return "supabase";
    }
  } catch {
    return "unknown";
  }

  return "unknown";
}

/**
 * Universal authentication helper supporting both Firebase and Supabase.
 *
 * @param request - Optional standard Request object
 * @param options - Optional verifier overrides (for testing/mocking)
 */
export async function getAuthenticatedUser(
  request?: Request,
  options?: AuthHelperOptions
): Promise<AuthUserResult> {
  // 1. Try extracting Authorization header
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

  // --------------------------------------------------------------------------
  // PATH A: Authorization Header Present (Mobile & Token-Based Requests)
  // --------------------------------------------------------------------------
  if (authHeader) {
    // Malformed check: must start with "Bearer"
    const lowerHeader = authHeader.toLowerCase();
    if (!lowerHeader.startsWith("bearer")) {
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

    // Verify token structure
    const parts = token.split(".");
    if (parts.length !== 3) {
      return {
        user: null,
        error: new Error("Malformed JWT token structure"),
        authMethod: "none",
      };
    }

    const tokenType = inspectJwtIssuer(token);

    // Case A1: Firebase Token
    if (tokenType === "firebase") {
      try {
        const verifyFn = options?.verifyFirebaseIdToken || verifyIdToken;
        const decoded = await verifyFn(token);

        if (decoded?.uid) {
          const isVerified = Boolean(decoded.email_verified);
          return {
            user: {
              id: decoded.uid,
              email: decoded.email || null,
              emailVerified: isVerified,
              email_verified: isVerified,
            },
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
        // STRICT FAILURE: Invalid or expired Firebase token MUST NOT fall through to Supabase
        return {
          user: null,
          error: err instanceof Error ? err : new Error(String(err)),
          authMethod: "none",
        };
      }
    }

    // Case A2: Supabase Token
    if (tokenType === "supabase") {
      try {
        let result: { data: { user: User | null }; error: { message: string } | null };

        if (options?.verifySupabaseToken) {
          result = await options.verifySupabaseToken(token);
        } else {
          const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
          const supabaseAnonKey =
            process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
            process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

          const bareClient = createBareClient(supabaseUrl, supabaseAnonKey, {
            auth: {
              persistSession: false,
              autoRefreshToken: false,
            },
          });

          result = await bareClient.auth.getUser(token);
        }

        if (result.data?.user && !result.error) {
          const sbUser = result.data.user;
          const isConfirmed = Boolean(sbUser.email_confirmed_at);
          return {
            user: {
              ...sbUser,
              id: sbUser.id,
              email: sbUser.email || null,
              emailVerified: isConfirmed,
              email_verified: isConfirmed,
            },
            error: null,
            authMethod: "supabase",
          };
        }

        return {
          user: null,
          error: result.error ? new Error(result.error.message) : new Error("Invalid Supabase token"),
          authMethod: "none",
        };
      } catch (err: unknown) {
        return {
          user: null,
          error: err instanceof Error ? err : new Error(String(err)),
          authMethod: "none",
        };
      }
    }

    // Case A3: Unknown Issuer — Attempt Firebase first if available, then Supabase
    if (options?.verifyFirebaseIdToken || isFirebaseAdminConfigured()) {
      try {
        const verifyFn = options?.verifyFirebaseIdToken || verifyIdToken;
        const decoded = await verifyFn(token);
        if (decoded?.uid) {
          const isVerified = Boolean(decoded.email_verified);
          return {
            user: {
              id: decoded.uid,
              email: decoded.email || null,
              emailVerified: isVerified,
              email_verified: isVerified,
            },
            error: null,
            authMethod: "firebase",
          };
        }
      } catch {
        // Fall through to try Supabase if Firebase rejected unclassified token
      }
    }

    try {
      let result: { data: { user: User | null }; error: { message: string } | null };
      if (options?.verifySupabaseToken) {
        result = await options.verifySupabaseToken(token);
      } else {
        const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
        const supabaseAnonKey =
          process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
          process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

        const bareClient = createBareClient(supabaseUrl, supabaseAnonKey, {
          auth: {
            persistSession: false,
            autoRefreshToken: false,
          },
        });

        result = await bareClient.auth.getUser(token);
      }

      if (result.data?.user && !result.error) {
        const sbUser = result.data.user;
        const isConfirmed = Boolean(sbUser.email_confirmed_at);
        return {
          user: {
            ...sbUser,
            id: sbUser.id,
            email: sbUser.email || null,
            emailVerified: isConfirmed,
            email_verified: isConfirmed,
          },
          error: null,
          authMethod: "supabase",
        };
      }
    } catch {
      // Both failed
    }

    return {
      user: null,
      error: new Error("Invalid or unverified Bearer token"),
      authMethod: "none",
    };
  }

  // --------------------------------------------------------------------------
  // PATH B: Cookie-Based Authentication (Web Requests)
  // --------------------------------------------------------------------------

  // Step B1: Check for Firebase __session cookie
  let sessionCookie: string | null = null;

  if (request?.headers) {
    const cookieHeader = request.headers.get("cookie");
    if (cookieHeader) {
      const match = cookieHeader.match(
        new RegExp(`(?:^|;\\s*)${FIREBASE_SESSION_COOKIE_NAME}=([^;]*)`)
      );
      if (match) {
        try {
          sessionCookie = decodeURIComponent(match[1]);
        } catch {
          return {
            user: null,
            error: new Error("Malformed Firebase session cookie"),
            authMethod: "none",
          };
        }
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
      const verifyFn = options?.verifyFirebaseSessionCookie || verifySessionCookie;
      const decoded = await verifyFn(sessionCookie);

      if (decoded?.uid) {
        const isVerified = Boolean(decoded.email_verified);
        return {
          user: {
            id: decoded.uid,
            email: decoded.email || null,
            emailVerified: isVerified,
            email_verified: isVerified,
          },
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
      // STRICT FAILURE: Invalid session cookie MUST NOT silently fall through
      return {
        user: null,
        error: err instanceof Error ? err : new Error(String(err)),
        authMethod: "none",
      };
    }
  }

  // Step B2: Fall back to existing Supabase cookie session
  try {
    let result: { data: { user: User | null }; error: { message: string } | null };

    if (options?.verifySupabaseCookie) {
      result = await options.verifySupabaseCookie();
    } else {
      const cookieClient = createCookieClient();
      result = await cookieClient.auth.getUser();
    }

    if (result.data?.user && !result.error) {
      const sbUser = result.data.user;
      const isConfirmed = Boolean(sbUser.email_confirmed_at);
      return {
        user: {
          ...sbUser,
          id: sbUser.id,
          email: sbUser.email || null,
          emailVerified: isConfirmed,
          email_verified: isConfirmed,
        },
        error: null,
        authMethod: "supabase",
      };
    }

    return {
      user: null,
      error: result.error
        ? new Error(result.error.message)
        : new Error("Missing authentication credentials"),
      authMethod: "none",
    };
  } catch (err: unknown) {
    return {
      user: null,
      error: err instanceof Error ? err : new Error(String(err)),
      authMethod: "none",
    };
  }
}
