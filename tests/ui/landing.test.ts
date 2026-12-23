/**
 * tests/ui/landing.test.ts
 *
 * Contract & safety tests for the public OUT-STAND landing page at `/`:
 * 1. All interactive demo samples contain non-empty data across all 3 depths.
 * 2. Every internal navbar, footer, and landing component link resolves to a real app route.
 * 3. `/` is not shadowed by an auth-only redirect in middleware or unauthenticated Home().
 * 4. Service worker does not precache `/` and keeps document navigations network-first.
 * 5. Zero references to unbuilt or internal AI provider strings (ElevenLabs, NVIDIA NIM, gemini-).
 * 6. Pricing section imports canonical plans & packs instead of inventing hardcoded numbers.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { NextRequest } from "next/server";
import { updateSession } from "../../lib/firebase/middleware";
import {
  FLASHCARD_DEMO_CARDS,
  HOW_IT_WORKS_STEPS,
  LANDING_FOOTER_GROUPS,
  LANDING_NAV_LINKS,
  PLANNER_DEMO_TASKS,
  QUIZ_DEMO_QUESTIONS,
  SUBJECT_PROGRESS_DEMO,
  TUTOR_DEMO_SAMPLES,
  TUTOR_SOURCE_CHIPS,
  type DemoDepth,
} from "../../lib/landing/landing-data";

const ROOT = process.cwd();
const DEPTHS: readonly DemoDepth[] = ["beginner", "intermediate", "advanced"];

function collectAppRoutes(dir: string, segments: string[] = [], out = new Set<string>()): Set<string> {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      // Skip API routes and dynamic metadata internals; unwrap route groups like (app) / (auth)
      if (entry.name === "api" || entry.name === "fonts") continue;
      const isRouteGroup = entry.name.startsWith("(") && entry.name.endsWith(")");
      const nextSegments = isRouteGroup ? segments : [...segments, entry.name];
      collectAppRoutes(fullPath, nextSegments, out);
    } else if (entry.isFile() && /^page\.(tsx|ts|jsx|js)$/.test(entry.name)) {
      const route = segments.length === 0 ? "/" : `/${segments.join("/")}`;
      out.add(route);
    }
  }
  return out;
}

function collectFilesRecursively(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectFilesRecursively(fullPath, out);
    } else if (entry.isFile() && /\.(ts|tsx)$/.test(entry.name)) {
      out.push(fullPath);
    }
  }
  return out;
}

async function main(): Promise<void> {
  console.log("==================================================");
  console.log("RUNNING PUBLIC LANDING PAGE CONTRACT TESTS");
  console.log("==================================================\n");

  // 1. Validate Tutor demo samples across all 3 depths
  assert.ok(TUTOR_DEMO_SAMPLES.length >= 3, "Expected at least 3 Tutor demo samples");
  for (const sample of TUTOR_DEMO_SAMPLES) {
    assert.ok(sample.id.trim().length > 0, "Sample id must be non-empty");
    assert.ok(sample.shortLabel.trim().length > 0, "Sample shortLabel must be non-empty");
    assert.ok(sample.prompt.trim().length > 0, "Sample prompt must be non-empty");
    assert.ok(sample.attachment.name.trim().length > 0, "Sample attachment name must be non-empty");
    assert.ok(sample.attachment.groundedNote.trim().length > 0, "Sample groundedNote must be non-empty");
    assert.ok(sample.generalNote.trim().length > 0, "Sample generalNote must be non-empty");
    assert.ok(sample.audioDurationSeconds > 0, "Sample audioDurationSeconds must be positive");

    for (const depth of DEPTHS) {
      const resp = sample.responses[depth];
      assert.ok(resp, `Missing ${depth} response for sample ${sample.id}`);
      assert.ok(resp.headline.trim().length > 0, `Empty ${depth} headline for ${sample.id}`);
      assert.ok(resp.summary.trim().length > 0, `Empty ${depth} summary for ${sample.id}`);
      assert.ok(resp.bullets.length >= 2, `Expected >= 2 bullets for ${sample.id}/${depth}`);
      for (const b of resp.bullets) {
        assert.ok(b.trim().length > 0, `Empty bullet for ${sample.id}/${depth}`);
      }
      assert.ok(resp.takeaway.trim().length > 0, `Empty ${depth} takeaway for ${sample.id}`);
    }
  }
  console.log("TEST [1. Tutor demo samples valid across Beginner/Intermediate/Advanced] ... PASSED");

  // 2. Validate Bento interactive micro-widget datasets
  assert.ok(FLASHCARD_DEMO_CARDS.length >= 2, "Expected >= 2 demo flashcards");
  for (const card of FLASHCARD_DEMO_CARDS) {
    assert.ok(card.prompt.trim() && card.answer.trim(), `Flashcard ${card.id} must have prompt and answer`);
  }

  assert.ok(QUIZ_DEMO_QUESTIONS.length >= 1, "Expected >= 1 demo quiz question");
  for (const q of QUIZ_DEMO_QUESTIONS) {
    assert.ok(q.options.length >= 4, `Quiz ${q.id} should have >= 4 options`);
    assert.ok(
      q.correctIndex >= 0 && q.correctIndex < q.options.length,
      `Quiz ${q.id} correctIndex out of range`
    );
    assert.ok(q.explanation.trim().length > 0, `Quiz ${q.id} explanation required`);
  }

  assert.ok(PLANNER_DEMO_TASKS.length >= 3, "Expected >= 3 planner tasks");
  for (const task of PLANNER_DEMO_TASKS) {
    assert.ok(task.title.trim() && task.durationMinutes > 0, `Task ${task.id} invalid`);
  }

  assert.ok(SUBJECT_PROGRESS_DEMO.length >= 2, "Expected >= 2 subject progress demos");
  for (const sub of SUBJECT_PROGRESS_DEMO) {
    assert.ok(sub.totalTopics > 0 && sub.completedTopics <= sub.totalTopics, `Subject ${sub.id} topic counts invalid`);
    assert.ok(sub.topics.length >= 2, `Subject ${sub.id} must list topics`);
  }

  assert.equal(HOW_IT_WORKS_STEPS.length, 3, "Expected exactly 3 how-it-works steps");
  assert.ok(TUTOR_SOURCE_CHIPS.length >= 4, "Expected >= 4 tutor source chips");
  console.log("TEST [2. Bento micro-widget datasets well-formed] ... PASSED");

  // 3. Verify all internal links resolve to real existing app routes (zero dead links)
  const existingRoutes = collectAppRoutes(path.join(ROOT, "app"));
  assert.ok(existingRoutes.has("/"), "app/page.tsx must exist");
  assert.ok(existingRoutes.has("/login"), "/login route must exist");
  assert.ok(existingRoutes.has("/signup"), "/signup route must exist");
  assert.ok(existingRoutes.has("/pricing"), "/pricing route must exist");

  const internalHrefs = new Set<string>();
  const validAnchors = new Set(["#demo", "#features", "#pricing"]);

  for (const link of LANDING_NAV_LINKS) {
    if (link.href.startsWith("#")) {
      assert.ok(validAnchors.has(link.href), `Unknown navbar anchor ${link.href}`);
    } else if (link.href.startsWith("/")) {
      internalHrefs.add(link.href);
    }
  }
  for (const group of LANDING_FOOTER_GROUPS) {
    for (const link of group.links) {
      if (link.href.startsWith("#")) {
        assert.ok(validAnchors.has(link.href), `Unknown footer anchor ${link.href}`);
      } else if (link.href.startsWith("/")) {
        internalHrefs.add(link.href);
      }
    }
  }

  const landingFiles = [
    path.join(ROOT, "app/page.tsx"),
    ...collectFilesRecursively(path.join(ROOT, "components/landing")),
    ...collectFilesRecursively(path.join(ROOT, "lib/landing")),
  ];

  const hrefRx = /href\s*=\s*["'](\/[^"'?#]*)["']/g;
  for (const file of landingFiles) {
    const src = fs.readFileSync(file, "utf8");
    let match: RegExpExecArray | null;
    while ((match = hrefRx.exec(src)) !== null) {
      internalHrefs.add(match[1]);
    }
  }

  for (const route of internalHrefs) {
    assert.ok(
      existingRoutes.has(route),
      `Dead internal landing link detected: "${route}" does not map to any app/**/page.* route`
    );
  }
  assert.ok(!internalHrefs.has("/privacy"), "Must not link to non-existent /privacy route");
  assert.ok(!internalHrefs.has("/terms"), "Must not link to non-existent /terms route");
  console.log(
    `TEST [3. All ${internalHrefs.size} internal landing links resolve to real routes] ... PASSED`
  );

  // 4. Verify `/` is NOT redirected away for unauthenticated visitors
  {
    const req = new NextRequest("https://smartstudy.test/");
    const res = await updateSession(req);
    assert.equal(res.status, 200, `Expected 200 pass-through for unauthenticated '/', got ${res.status}`);
    assert.equal(res.headers.get("x-middleware-next"), "1");
    assert.equal(res.headers.get("location"), null, "'/' must not redirect in middleware");
  }

  const homeSrc = fs.readFileSync(path.join(ROOT, "app/page.tsx"), "utf8");
  assert.ok(homeSrc.includes("<LandingPage"), "app/page.tsx must render <LandingPage />");
  assert.ok(
    homeSrc.includes('redirect("/dashboard")') &&
      homeSrc.includes("bypassToLanding") &&
      homeSrc.includes('homeValue === "1"'),
    "app/page.tsx must redirect valid signed-in users to /dashboard unless ?home=1 bypass is set"
  );
  assert.ok(
    !homeSrc.includes("/login"),
    "app/page.tsx must NOT bounce unauthenticated or stale-cookie visitors to /login"
  );
  assert.ok(
    homeSrc.includes("isAuthenticated={isAuthenticated}") && homeSrc.includes("hasSessionCookie"),
    "app/page.tsx must pass server-verified isAuthenticated to <LandingPage />"
  );
  assert.ok(homeSrc.includes("openGraph") && homeSrc.includes("twitter"), "app/page.tsx must export OG & Twitter metadata");

  const manifestSrc = fs.readFileSync(path.join(ROOT, "app/manifest.ts"), "utf8");
  assert.ok(
    manifestSrc.includes('id: "/"') &&
      manifestSrc.includes('scope: "/"') &&
      manifestSrc.includes('start_url: "/dashboard"'),
    "app/manifest.ts must keep id/scope at '/' and set start_url to '/dashboard'"
  );

  for (const rel of [
    "components/landing/landing-navbar.tsx",
    "components/landing/hero-section.tsx",
    "components/landing/landing-footer.tsx",
  ]) {
    const src = fs.readFileSync(path.join(ROOT, rel), "utf8");
    assert.ok(
      src.includes("isAuthenticated") && src.includes("Open Dashboard"),
      `${rel} must show Open Dashboard CTA when isAuthenticated is true`
    );
  }
  console.log("TEST [4. '/' redirects signed-in users to /dashboard (bypass via ?home=1) & stays 200 otherwise] ... PASSED");

  // 5. Verify Service Worker does not precache '/' or HTML redirects
  const swSrc = fs.readFileSync(path.join(ROOT, "public/sw.js"), "utf8");
  const precacheMatch = swSrc.match(/const STATIC_PRECACHE_ASSETS = \[([\s\S]*?)\];/);
  assert.ok(precacheMatch, "public/sw.js must define STATIC_PRECACHE_ASSETS");
  assert.ok(!/"\/"/.test(precacheMatch[1]), "public/sw.js must not precache '/'");
  assert.ok(swSrc.includes('request.mode === "navigate"'), "public/sw.js must keep network-first navigation handling");
  console.log("TEST [5. Service worker keeps '/' uncached & network-first] ... PASSED");

  // 6. Verify forbidden unbuilt / internal AI provider strings do not appear
  const forbiddenPatterns: Array<{ label: string; regex: RegExp }> = [
    { label: "ElevenLabs", regex: /ElevenLabs/i },
    { label: "NVIDIA NIM", regex: /NVIDIA\s+NIM/i },
    { label: "gemini-", regex: /gemini-/i },
    { label: "fake Anthropic/Claude mention", regex: /\b(Claude|Anthropic)\b/i },
    { label: "OpenAI mention", regex: /\bOpenAI\b/i },
  ];

  for (const file of landingFiles) {
    const src = fs.readFileSync(file, "utf8");
    const rel = path.relative(ROOT, file);
    for (const rule of forbiddenPatterns) {
      assert.ok(
        !rule.regex.test(src),
        `Forbidden provider/unbuilt string (${rule.label}) found in ${rel}`
      );
    }
  }
  console.log("TEST [6. Zero unbuilt/internal provider strings in landing files] ... PASSED");

  // 7. Verify Pricing section reads canonical plan & pack constants
  const pricingSrc = fs.readFileSync(
    path.join(ROOT, "components/landing/pricing-section.tsx"),
    "utf8"
  );
  assert.ok(
    pricingSrc.includes("SUBSCRIPTION_ENTITLEMENTS") && pricingSrc.includes("CREDIT_PACKS"),
    "pricing-section.tsx must source plans and packs from @smartstudy/shared/types/ai-models"
  );
  assert.ok(
    pricingSrc.includes("@smartstudy/shared/types/ai-models"),
    "pricing-section.tsx must import from @smartstudy/shared/types/ai-models"
  );
  console.log("TEST [7. Pricing section wired to canonical entitlements & packs] ... PASSED");

  // 8. Regression checks for SSR visibility, true HTTP 307 redirects, and React 19 timer safety
  assert.equal(
    fs.existsSync(path.join(ROOT, "app/loading.tsx")),
    false,
    "Root app/loading.tsx must stay removed so '/' renders unhidden SSR HTML and auth redirects return HTTP 307"
  );
  assert.ok(
    fs.existsSync(path.join(ROOT, "app/(app)/loading.tsx")),
    "app/(app)/loading.tsx must remain intact for authenticated app routes"
  );

  const globalsCss = fs.readFileSync(path.join(ROOT, "app/globals.css"), "utf8");
  const revealBlockMatch = globalsCss.match(/\.landing-reveal\s*\{([^}]*)\}/);
  assert.ok(revealBlockMatch, "globals.css must define .landing-reveal");
  assert.ok(
    revealBlockMatch[1].includes("opacity: 1"),
    ".landing-reveal must default to opacity: 1 so SSR/no-JS visitors never see invisible sections"
  );
  assert.ok(
    globalsCss.includes('.landing-reveal[data-reveal="pending"]') &&
      globalsCss.includes('.landing-reveal[data-reveal="visible"]'),
    "globals.css must gate scroll-reveal hiding behind data-reveal='pending'"
  );
  assert.ok(
    globalsCss.includes('prefers-reduced-motion: reduce') &&
      globalsCss.includes('.landing-reveal[data-reveal="pending"]'),
    "prefers-reduced-motion must override data-reveal='pending' to remain visible"
  );

  const scrollRevealSrc = fs.readFileSync(
    path.join(ROOT, "components/landing/scroll-reveal.tsx"),
    "utf8"
  );
  assert.ok(
    scrollRevealSrc.includes("getBoundingClientRect().top < window.innerHeight"),
    "ScrollReveal must skip hiding elements already visible or scrolled past on mount"
  );

  const tutorDemoSrc = fs.readFileSync(
    path.join(ROOT, "components/landing/tutor-demo-section.tsx"),
    "utf8"
  );
  assert.ok(
    !/setElapsedSeconds\s*\(\s*(?:[a-zA-Z_$][\w$]*|\([^)]*\))\s*=>/.test(tutorDemoSrc),
    "TutorDemoSection must not nest side effects inside a setElapsedSeconds updater callback"
  );
  assert.ok(
    tutorDemoSrc.includes('role="tabpanel"') && tutorDemoSrc.includes("handleDepthKeyDown"),
    "TutorDemoSection must wire WAI-ARIA tabpanel and keyboard navigation"
  );
  assert.ok(
    tutorDemoSrc.includes("<audio") &&
      tutorDemoSrc.includes('preload="none"') &&
      tutorDemoSrc.includes("playbackRate") &&
      tutorDemoSrc.includes("speechSynthesis"),
    "TutorDemoSection must use on-demand HTMLAudioElement (preload='none'), real playbackRate, and speechSynthesis fallback"
  );
  assert.ok(
    !tutorDemoSrc.includes("Visual playback preview (silent"),
    "TutorDemoSection must remove the old silent-preview copy"
  );

  // Verify every #demo topic x depth maps to an existing valid mono 16 kHz WAV file
  for (const sample of TUTOR_DEMO_SAMPLES) {
    for (const depth of DEPTHS) {
      const clip = sample.audioClips[depth];
      assert.ok(clip, `Missing audioClip entry for ${sample.id}/${depth}`);
      assert.ok(
        clip.src.startsWith("/audio/landing/"),
        `audioClip src must live under /audio/landing/: ${clip.src}`
      );
      assert.ok(clip.durationSeconds > 0, `audioClip duration must be positive for ${sample.id}/${depth}`);
      const diskPath = path.join(ROOT, "public", clip.src.replace(/^\//, ""));
      assert.ok(fs.existsSync(diskPath), `Missing static audio file: ${diskPath}`);
      const buf = fs.readFileSync(diskPath);
      assert.ok(buf.length > 44, `Audio file too small / empty: ${diskPath}`);
      assert.equal(buf.subarray(0, 4).toString("ascii"), "RIFF", `${diskPath} missing RIFF header`);
      assert.equal(buf.subarray(8, 12).toString("ascii"), "WAVE", `${diskPath} missing WAVE header`);
      assert.equal(buf.readUInt16LE(22), 1, `${diskPath} must be mono`);
      assert.equal(buf.readUInt32LE(24), 16000, `${diskPath} must be 16 kHz`);
      assert.equal(buf.readUInt16LE(34), 16, `${diskPath} must be 16-bit PCM`);
    }
  }
  console.log("TEST [8b. All 9 static demo WAV clips exist and pass header checks] ... PASSED");

  const bentoSrc = fs.readFileSync(
    path.join(ROOT, "components/landing/bento-features-section.tsx"),
    "utf8"
  );
  assert.ok(
    !/setRemainingSeconds\s*\(\s*(?:[a-zA-Z_$][\w$]*|\([^)]*\))\s*=>/.test(bentoSrc),
    "BentoFeaturesSection must not nest side effects inside a setRemainingSeconds updater callback"
  );
  assert.ok(
    bentoSrc.includes("remainingRef.current <= 0") && bentoSrc.includes("setSyncedRemaining(activeTotalSeconds)"),
    "Focus timer Start must reset to full preset duration when starting from 00:00"
  );
  assert.ok(
    bentoSrc.includes('handleRateCard("Again", "in 1d")') && !bentoSrc.includes('handleRateCard("Again", "today")'),
    "Flashcard Again rating must match the app's 1-day reset interval"
  );

  const landingPageSrc = fs.readFileSync(
    path.join(ROOT, "components/landing/landing-page.tsx"),
    "utf8"
  );
  assert.ok(
    landingPageSrc.includes('colorScheme: "dark"') &&
      landingPageSrc.includes("landing-dark-root") &&
      landingPageSrc.includes("bg-[#0B0D12]"),
    "LandingPage wrapper must enforce dark root styling even when light theme was previously saved"
  );
  assert.ok(
    globalsCss.includes("html:has(.landing-dark-root)"),
    "globals.css must scope dark root background for overscroll when landing page is mounted"
  );
  console.log("TEST [8. SSR non-hidden HTML, ScrollReveal, React 19 timer safety & a11y] ... PASSED");

  console.log("\n=== ALL PUBLIC LANDING PAGE CONTRACT TESTS PASSED ===");
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Landing test failed.");
  process.exitCode = 1;
});
