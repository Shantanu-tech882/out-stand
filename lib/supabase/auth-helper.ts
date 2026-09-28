/**
 * lib/supabase/auth-helper.ts
 *
 * Universal authentication helper supporting both:
 * 1. Web clients: Browser session cookies via @supabase/ssr
 * 2. Mobile clients (iOS/Android): Bearer JWT via Authorization header
 *
 * This enables the backend to remain client-agnostic so that Web,
 * Android, and iOS can consume the identical API routes.
 */

import { createClient as createCookieClient } from "./server";
import { createClient as createBareClient, type User } from "@supabase/supabase-js";
import { headers } from "next/headers";

export interface AuthUserResult {
  user: User | null;
  error: Error | null;
  authMethod: "bearer" | "cookie" | "none";
}

export async function getAuthenticatedUser(
  request?: Request
): Promise<AuthUserResult> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const supabaseAnonKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

  // 1. Try extracting Bearer token from Request or Next.js headers
  let authHeader: string | null = null;

  if (request?.headers) {
    authHeader = request.headers.get("authorization");
  }

  if (!authHeader) {
    try {
      const headerStore = headers();
      authHeader = headerStore.get("authorization");
    } catch {
      // headers() may fail if called outside of request context
    }
  }

  if (authHeader?.startsWith("Bearer ")) {
    const token = authHeader.substring(7).trim();
    if (token) {
      try {
        const bareClient = createBareClient(supabaseUrl, supabaseAnonKey, {
          auth: {
            persistSession: false,
            autoRefreshToken: false,
          },
        });

        const { data, error } = await bareClient.auth.getUser(token);
        if (data?.user && !error) {
          return {
            user: data.user,
            error: null,
            authMethod: "bearer",
          };
        }
      } catch (err: any) {
        // Fall through to cookie auth or return error
      }
    }
  }

  // 2. Fall back to cookie-based authentication (Web)
  try {
    const cookieClient = createCookieClient();
    const {
      data: { user },
      error,
    } = await cookieClient.auth.getUser();

    if (user && !error) {
      return {
        user,
        error: null,
        authMethod: "cookie",
      };
    }

    return {
      user: null,
      error: error ? new Error(error.message) : null,
      authMethod: "none",
    };
  } catch (err: any) {
    return {
      user: null,
      error: err instanceof Error ? err : new Error(String(err)),
      authMethod: "none",
    };
  }
}
