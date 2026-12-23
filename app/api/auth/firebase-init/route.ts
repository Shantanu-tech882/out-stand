import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const DEFAULT_FIREBASE_AUTH_PROXY_HOST = "smartstudy-ai-52a32.firebaseapp.com";
const UPSTREAM_TIMEOUT_MS = 2_000;
const CACHE_CONTROL = "public, s-maxage=3600, stale-while-revalidate=86400";

function resolveUpstreamHost(): string {
  const raw = (process.env.FIREBASE_AUTH_PROXY_TARGET || "").trim().toLowerCase();
  const candidate = raw || DEFAULT_FIREBASE_AUTH_PROXY_HOST;
  if (
    candidate.includes("://") ||
    candidate.includes("/") ||
    candidate.includes("?") ||
    candidate.includes("#") ||
    candidate === "out-stand.vercel.app" ||
    !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.firebaseapp\.com$/.test(candidate)
  ) {
    return DEFAULT_FIREBASE_AUTH_PROXY_HOST;
  }
  return candidate;
}

/**
 * Serves `/__/firebase/init.json` for Firebase Auth custom `authDomain` proxying.
 * Proxies Firebase Hosting's upstream `init.json` whenever available; if Firebase
 * Hosting is not enabled on the project (upstream 404 Site Not Found), falls back
 * cleanly to the public `NEXT_PUBLIC_FIREBASE_*` web client config.
 * Contains zero server credentials or private keys.
 */
export async function GET() {
  const upstreamHost = resolveUpstreamHost();

  try {
    const upstreamRes = await fetch(`https://${upstreamHost}/__/firebase/init.json`, {
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      cache: "no-store",
    });
    const contentType = upstreamRes.headers.get("content-type") || "";
    if (upstreamRes.ok && contentType.includes("application/json")) {
      const upstreamJson = (await upstreamRes.json()) as Record<string, unknown>;
      if (upstreamJson && typeof upstreamJson === "object" && upstreamJson.projectId) {
        return NextResponse.json(upstreamJson, {
          status: 200,
          headers: { "Cache-Control": CACHE_CONTROL },
        });
      }
    }
  } catch {
    // Fall back to public web SDK configuration below when upstream Hosting is absent/unreachable.
  }

  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim() || "";
  const authDomain = process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim() || "";
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim() || "";
  const appId = process.env.NEXT_PUBLIC_FIREBASE_APP_ID?.trim() || "";

  if (!apiKey || !authDomain || !projectId || !appId) {
    return NextResponse.json(
      { error: "Firebase client configuration is unavailable." },
      { status: 503 }
    );
  }

  const storageBucket = process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET?.trim() || undefined;
  const messagingSenderId =
    process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID?.trim() || undefined;

  return NextResponse.json(
    {
      apiKey,
      authDomain,
      projectId,
      ...(storageBucket ? { storageBucket } : {}),
      ...(messagingSenderId ? { messagingSenderId } : {}),
      appId,
    },
    {
      status: 200,
      headers: { "Cache-Control": CACHE_CONTROL },
    }
  );
}
