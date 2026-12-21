import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

function run() {
  console.log("==================================================");
  console.log("RUNNING GLASS BAR & MOBILE BLUR CONTRACT TESTS");
  console.log("==================================================\n");

  const css = fs.readFileSync(path.resolve("app/globals.css"), "utf8");
  const topBar = fs.readFileSync(path.resolve("components/layout/top-bar.tsx"), "utf8");
  const mobileNav = fs.readFileSync(path.resolve("components/layout/mobile-nav.tsx"), "utf8");
  const appShell = fs.readFileSync(path.resolve("components/layout/app-shell.tsx"), "utf8");

  // 1. Hardened .glass-bar fallback and compositor layer
  assert.ok(css.includes(".glass-bar {"), "globals.css must define .glass-bar");
  assert.ok(
    css.includes("isolation: isolate;"),
    ".glass-bar must establish isolation: isolate"
  );
  assert.ok(
    css.includes(".glass-bar::before") &&
      css.includes("transform: translate3d(0, 0, 0);") &&
      css.includes("z-index: -1;") &&
      css.includes("pointer-events: none;"),
    ".glass-bar::before must force compositor layer behind content"
  );
  assert.ok(
    css.includes("background-color: rgba(11, 13, 18, 0.92);"),
    ".glass-bar::before must define explicit dark rgba fallback"
  );
  assert.ok(
    css.includes("padding-top: env(safe-area-inset-top, 0px);"),
    ".glass-bar-top must cover safe-area-inset-top"
  );
  console.log("TEST [1. .glass-bar fallback, safe-area & compositor layer] ... PASSED");

  // 2. @supports + both prefixed & standard backdrop-filter + desktop/mobile opacity
  assert.ok(
    css.includes("@supports ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px)))"),
    ".glass-bar must gate backdrop-filter via @supports"
  );
  assert.ok(
    css.includes("-webkit-backdrop-filter: blur(16px) saturate(160%);") &&
      css.includes("backdrop-filter: blur(16px) saturate(160%);"),
    ".glass-bar must declare both -webkit-backdrop-filter and backdrop-filter"
  );
  assert.ok(
    css.includes("background-color: rgba(11, 13, 18, 0.88);") &&
      css.includes("background-color: rgba(11, 13, 18, 0.82);"),
    ".glass-bar must use 0.88 mobile and 0.82 desktop translucent dark backgrounds"
  );
  console.log("TEST [2. @supports blur + prefixed backdrop-filter + opacity tiers] ... PASSED");

  // 3. Ancestors must use overflow-x: clip (not overflow-x: hidden)
  assert.ok(
    !css.includes("overflow-x: hidden") && !appShell.includes("overflow-x-hidden"),
    "html/body/AppShell must not use overflow-x: hidden above sticky TopBar"
  );
  assert.ok(
    css.includes("overflow-x: clip") && appShell.includes("overflow-x-clip"),
    "html/body/AppShell must preserve overflow-x: clip"
  );
  console.log("TEST [3. Sticky-safe overflow-x: clip on ancestors] ... PASSED");

  // 4. TopBar and MobileNav wiring (and zero broken Tailwind v3 var(--bg) opacity modifiers)
  assert.ok(
    topBar.includes("glass-bar glass-bar-top sticky top-0 z-30"),
    "TopBar header must use hardened glass-bar glass-bar-top sticky top-0 z-30"
  );
  assert.ok(
    !topBar.includes("bg-background/95") &&
      !topBar.includes("bg-background/90") &&
      !topBar.includes("bg-card/60"),
    "TopBar must not use Tailwind v3 opacity modifiers on raw hex CSS variables"
  );
  assert.ok(
    mobileNav.includes("glass-bar md:hidden fixed bottom-0 left-0 w-full z-50"),
    "MobileNav bottom bar must use hardened glass-bar"
  );
  console.log("TEST [4. TopBar & MobileNav .glass-bar wiring] ... PASSED");

  console.log("\n=== ALL GLASS BAR CONTRACT TESTS PASSED ===");
}

run();
