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
        destination: "https://smartstudy-ai-52a32.firebaseapp.com/__/firebase/init.json",
      },
    ]);
    for (const rule of rewrites) {
      assert.ok(
        rule.destination.startsWith("https://") &&
          !rule.destination.includes("out-stand.vercel.app"),
        `Rewrite destination must never self-proxy: ${rule.destination}`
      );
    }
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

  console.log("\n=== ALL FIREBASE AUTH PROXY CONTRACT TESTS PASSED ===");
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Auth proxy test failed.");
  process.exitCode = 1;
});
