/**
 * tests/firebase/auth-proxy.test.ts
 *
 * Contract & safety tests for the Firebase Auth reverse proxy (`/__/auth/*` and
 * `/__/firebase/init.json`) supporting custom `authDomain = out-stand.vercel.app`:
 * 1. `resolveFirebaseAuthProxyHost()` defaults to `smartstudy-ai-52a32.firebaseapp.com`
 *    and strictly rejects self-proxy loops or non-`.firebaseapp.com` targets.
 * 2. `next.config.mjs` rewrites `/__/auth/:path*` and `/__/firebase/init.json` to
 *    `https://<firebase-host>` without reading `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`.
 * 3. `proxy.ts` matcher excludes `/__/auth/*` and `/__/firebase/*`.
 * 4. `public/sw.js` bypasses `/__/auth` and `/__/firebase` without intercepting.
 * 5. CSP permits `'self'` and Google/Firebase auth endpoints; `/__/auth/iframe` allows same-origin framing.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import nextConfig, {
  DEFAULT_FIREBASE_AUTH_PROXY_HOST,
  resolveFirebaseAuthProxyHost,
} from "../../next.config.mjs";
import { config as proxyConfig } from "../../proxy";
import { GET as getFirebaseInit } from "../../app/api/auth/firebase-init/route";

const ROOT = process.cwd();

async function main() {
  console.log("==================================================");
  console.log("RUNNING FIREBASE AUTH PROXY CONTRACT TESTS");
  console.log("==================================================\n");

  // 1. Host resolver validation & self-loop guards
  assert.equal(
    DEFAULT_FIREBASE_AUTH_PROXY_HOST,
    "smartstudy-ai-52a32.firebaseapp.com"
  );
  assert.equal(
    resolveFirebaseAuthProxyHost(undefined),
    "smartstudy-ai-52a32.firebaseapp.com"
  );
  assert.equal(
    resolveFirebaseAuthProxyHost("  "),
    "smartstudy-ai-52a32.firebaseapp.com"
  );
  assert.equal(
    resolveFirebaseAuthProxyHost("MY-PROJECT.FIREBASEAPP.COM"),
    "my-project.firebaseapp.com"
  );

  for (const invalid of [
    "out-stand.vercel.app",
    "https://smartstudy-ai-52a32.firebaseapp.com",
    "smartstudy-ai-52a32.firebaseapp.com/extra",
    "smartstudy-ai-52a32.firebaseapp.com.evil.com",
    "a.b.firebaseapp.com",
    "example.com",
    "smartstudy-ai-52a32.firebaseapp.com?foo=bar",
  ]) {
    assert.throws(
      () => resolveFirebaseAuthProxyHost(invalid),
      /Invalid FIREBASE_AUTH_PROXY_TARGET/,
      `Expected invalid target "${invalid}" to throw`
    );
  }
  console.log("TEST [1. Proxy host resolver strictly enforces *.firebaseapp.com] ... PASSED");

  // 2. Rewrites contract (independent of NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN)
  const prevTarget = process.env.FIREBASE_AUTH_PROXY_TARGET;
  const prevPublicDomain = process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN;
  try {
    delete process.env.FIREBASE_AUTH_PROXY_TARGET;
    process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN = "out-stand.vercel.app";

    assert.ok(nextConfig.rewrites, "nextConfig.rewrites must be defined");
    const rewrites = await nextConfig.rewrites();
    assert.deepEqual(rewrites, [
      {
        source: "/__/auth/:path*",
        destination: "https://smartstudy-ai-52a32.firebaseapp.com/__/auth/:path*",
      },
      {
        source: "/__/firebase/init.json",
        destination: "/api/auth/firebase-init",
      },
    ]);
    assert.ok(
      rewrites[0].destination.startsWith("https://") &&
        !rewrites[0].destination.includes("out-stand.vercel.app"),
      `Rewrite destination must never self-proxy: ${rewrites[0].destination}`
    );
  } finally {
    if (prevTarget === undefined) delete process.env.FIREBASE_AUTH_PROXY_TARGET;
    else process.env.FIREBASE_AUTH_PROXY_TARGET = prevTarget;
    if (prevPublicDomain === undefined) delete process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN;
    else process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN = prevPublicDomain;
  }
  const nextCfgSrc = fs.readFileSync(path.join(ROOT, "next.config.mjs"), "utf8");
  assert.ok(
    !nextCfgSrc.includes("NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN"),
    "next.config.mjs must NEVER proxy to NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN"
  );
  console.log("TEST [2. Rewrites forward /__/auth/* and /__/firebase/init.json safely] ... PASSED");

  // 3. Proxy matcher excludes /__/auth and /__/firebase
  const matcherPattern = proxyConfig.matcher[0];
  assert.ok(typeof matcherPattern === "string" && matcherPattern.length > 0, "proxy.ts must define config.matcher[0]");
  const lookaheadMatch = matcherPattern.match(/\(\?!([^)]+)\)/);
  assert.ok(lookaheadMatch, "proxy.ts matcher must contain negative lookahead exclusions");
  assert.ok(
    lookaheadMatch[1].includes("__/auth") && lookaheadMatch[1].includes("__/firebase"),
    `proxy.ts matcher must exclude __/auth and __/firebase (got: ${lookaheadMatch[1]})`
  );
  console.log("TEST [3. proxy.ts matcher excludes /__/auth/* and /__/firebase/*] ... PASSED");

  // 4. Service worker bypasses /__/auth and /__/firebase
  const swSrc = fs.readFileSync(path.join(ROOT, "public/sw.js"), "utf8");
  const bypassMatch = swSrc.match(/const BYPASS_ROUTE_PREFIXES = \[([\s\S]*?)\];/);
  assert.ok(bypassMatch, "public/sw.js must define BYPASS_ROUTE_PREFIXES");
  assert.ok(
    bypassMatch[1].includes('"/__/auth"') && bypassMatch[1].includes('"/__/firebase"'),
    "public/sw.js must bypass both /__/auth and /__/firebase prefixes"
  );
  console.log("TEST [4. public/sw.js bypasses /__/auth and /__/firebase] ... PASSED");

  // 5. CSP allows 'self' + Google/Firebase endpoints; /__/auth/iframe permits same-origin framing
  assert.ok(nextConfig.headers, "nextConfig.headers must be defined");
  const headers = await nextConfig.headers();
  const rootRule = headers.find((h) => h.source === "/:path*");
  const iframeRule = headers.find((h) => h.source === "/__/auth/iframe");
  assert.ok(rootRule, "next.config.mjs must define global /:path* headers");
  assert.ok(iframeRule, "next.config.mjs must allow same-origin framing for /__/auth/iframe");

  const globalCsp =
    rootRule.headers.find((h) => h.key === "Content-Security-Policy")?.value || "";
  assert.ok(globalCsp.includes("script-src 'self'"));
  assert.ok(globalCsp.includes("connect-src 'self'"));
  assert.ok(globalCsp.includes("frame-src 'self'"));
  assert.ok(globalCsp.includes("https://accounts.google.com"));
  assert.ok(globalCsp.includes("https://*.firebaseapp.com"));
  assert.ok(globalCsp.includes("frame-ancestors 'none'"));

  const iframeXfo =
    iframeRule.headers.find((h) => h.key === "X-Frame-Options")?.value || "";
  const iframeCsp =
    iframeRule.headers.find((h) => h.key === "Content-Security-Policy")?.value || "";
  assert.equal(iframeXfo, "SAMEORIGIN");
  assert.ok(iframeCsp.includes("frame-ancestors 'self'"));
  console.log("TEST [5. CSP & same-origin /__/auth/iframe framing verified] ... PASSED");

  // 6. /api/auth/firebase-init proxies upstream JSON when 200 and falls back to public config on 404
  const origFetch = globalThis.fetch;
  const savedEnv = {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
    privateKey: process.env.FIREBASE_PRIVATE_KEY,
  };
  try {
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY = "AIzaTestPublicKey";
    process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN = "out-stand.vercel.app";
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID = "smartstudy-ai-52a32";
    process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET = "smartstudy-ai-52a32.firebasestorage.app";
    process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID = "1234567890";
    process.env.NEXT_PUBLIC_FIREBASE_APP_ID = "1:123:web:abc";
    process.env.FIREBASE_PRIVATE_KEY = "SHOULD_NEVER_BE_RETURNED";

    // Upstream 404 (Firebase Hosting absent) -> clean public JSON fallback
    globalThis.fetch = async () =>
      new Response("<html>Site Not Found</html>", {
        status: 404,
        headers: { "content-type": "text/html" },
      });
    const fallbackRes = await getFirebaseInit();
    assert.equal(fallbackRes.status, 200);
    const fallbackJson = (await fallbackRes.json()) as Record<string, unknown>;
    assert.equal(fallbackJson.apiKey, "AIzaTestPublicKey");
    assert.equal(fallbackJson.authDomain, "out-stand.vercel.app");
    assert.equal(fallbackJson.projectId, "smartstudy-ai-52a32");
    assert.equal(fallbackJson.appId, "1:123:web:abc");
    assert.ok(!JSON.stringify(fallbackJson).includes("SHOULD_NEVER_BE_RETURNED"));

    // Upstream 200 JSON -> transparent passthrough
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({ projectId: "upstream-proj", authDomain: "smartstudy-ai-52a32.firebaseapp.com" }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    const upRes = await getFirebaseInit();
    assert.equal(upRes.status, 200);
    const upJson = (await upRes.json()) as Record<string, unknown>;
    assert.equal(upJson.projectId, "upstream-proj");
  } finally {
    globalThis.fetch = origFetch;
    const restore = (key: string, val: string | undefined) => {
      if (val === undefined) delete process.env[key];
      else process.env[key] = val;
    };
    restore("NEXT_PUBLIC_FIREBASE_API_KEY", savedEnv.apiKey);
    restore("NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN", savedEnv.authDomain);
    restore("NEXT_PUBLIC_FIREBASE_PROJECT_ID", savedEnv.projectId);
    restore("NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET", savedEnv.storageBucket);
    restore("NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID", savedEnv.messagingSenderId);
    restore("NEXT_PUBLIC_FIREBASE_APP_ID", savedEnv.appId);
    restore("FIREBASE_PRIVATE_KEY", savedEnv.privateKey);
  }
  console.log("TEST [6. /__/firebase/init.json upstream proxy & public config fallback] ... PASSED");

  console.log("\n=== ALL FIREBASE AUTH PROXY CONTRACT TESTS PASSED ===");
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Auth proxy test failed.");
  process.exitCode = 1;
});
