import { NextResponse } from "next/server";
import { FIREBASE_SESSION_COOKIE_NAME } from "@/lib/firebase/auth-constants";

const SAFE_HTTP_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

const CSRF_EXEMPT_PATH_PREFIXES = [
  "/api/billing/webhook",
  "/api/cron/billing",
  "/api/cron/reconcile-credits",
];

function extractOriginCandidates(request: Request): Set<string> {
  const allowed = new Set<string>();

  try {
    allowed.add(new URL(request.url).origin.toLowerCase());
  } catch {
    // Ignore unparseable request.url
  }

  const rawHost =
    request.headers.get("x-forwarded-host") || request.headers.get("host");
  if (rawHost) {
    const firstHost = rawHost.split(",")[0]?.trim();
    if (firstHost) {
      const rawProto = request.headers.get("x-forwarded-proto");
      const firstProto = rawProto?.split(",")[0]?.trim().toLowerCase();
      if (firstProto === "http" || firstProto === "https") {
        allowed.add(`${firstProto}://${firstHost}`.toLowerCase());
      } else {
        allowed.add(`https://${firstHost}`.toLowerCase());
        allowed.add(`http://${firstHost}`.toLowerCase());
      }
    }
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (appUrl) {
    try {
      allowed.add(new URL(appUrl).origin.toLowerCase());
    } catch {}
  }

  const vercelUrl = process.env.VERCEL_URL?.trim();
  if (vercelUrl) {
    try {
      const normalized = vercelUrl.startsWith("http")
        ? vercelUrl
        : `https://${vercelUrl}`;
      allowed.add(new URL(normalized).origin.toLowerCase());
    } catch {}
  }

  return allowed;
}

function hasSessionCookie(request: Request): boolean {
  const cookieHeader = request.headers.get("cookie") || "";
  return new RegExp(`(?:^|;\\s*)${FIREBASE_SESSION_COOKIE_NAME}=`).test(
    cookieHeader
  );
}

/**
 * Validates same-origin CSRF guarantees on state-changing HTTP requests.
 * Rejects cross-origin browser requests (`Sec-Fetch-Site: cross-site`,
 * mismatched `Origin`, or mismatched `Referer`) with HTTP 403 while permitting
 * signed webhooks/crons and headerless non-cookie Bearer API calls.
 */
export function validateSameOrigin(
  request: Request
): { ok: true } | { ok: false; response: NextResponse } {
  const method = (request.method || "GET").toUpperCase();
  if (SAFE_HTTP_METHODS.has(method)) {
    return { ok: true };
  }

  let pathname = "";
  try {
    pathname = new URL(request.url).pathname;
  } catch {
    pathname = "";
  }

  if (
    CSRF_EXEMPT_PATH_PREFIXES.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
    )
  ) {
    return { ok: true };
  }

  const authHeader = request.headers.get("authorization") || "";
  const hasBearerAuth = authHeader.toLowerCase().startsWith("bearer ");
  const hasCookie = hasSessionCookie(request);

  const originHeader = request.headers.get("origin")?.trim() || "";
  const refererHeader = request.headers.get("referer")?.trim() || "";
  const secFetchSite =
    request.headers.get("sec-fetch-site")?.trim().toLowerCase() || "";

  // Pure mobile/API Bearer callers without session cookies or browser Origin pass cleanly
  if (hasBearerAuth && !hasCookie && !originHeader && secFetchSite !== "cross-site") {
    return { ok: true };
  }

  if (secFetchSite === "cross-site") {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Cross-origin request blocked." },
        { status: 403 }
      ),
    };
  }

  const allowedOrigins = extractOriginCandidates(request);

  if (originHeader) {
    let parsedOrigin = "";
    try {
      parsedOrigin = new URL(originHeader).origin.toLowerCase();
    } catch {
      parsedOrigin = "";
    }

    if (!parsedOrigin || parsedOrigin === "null" || !allowedOrigins.has(parsedOrigin)) {
      return {
        ok: false,
        response: NextResponse.json(
          { error: "Cross-origin request blocked." },
          { status: 403 }
        ),
      };
    }
    return { ok: true };
  }

  if (refererHeader) {
    let parsedRefererOrigin = "";
    try {
      parsedRefererOrigin = new URL(refererHeader).origin.toLowerCase();
    } catch {
      parsedRefererOrigin = "";
    }

    if (
      !parsedRefererOrigin ||
      parsedRefererOrigin === "null" ||
      !allowedOrigins.has(parsedRefererOrigin)
    ) {
      return {
        ok: false,
        response: NextResponse.json(
          { error: "Cross-origin request blocked." },
          { status: 403 }
        ),
      };
    }
  }

  return { ok: true };
}
