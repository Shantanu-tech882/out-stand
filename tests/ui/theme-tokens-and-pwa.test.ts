import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

function hexToRgbTriplet(hex: string): string {
  const clean = hex.replace("#", "").trim();
  assert.equal(clean.length, 6, `Expected 6-digit hex color, got ${hex}`);
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  return `${r} ${g} ${b}`;
}

function parseThemeBlock(css: string, selector: ":root" | ".dark"): Map<string, string> {
  const startToken = selector === ":root" ? ":root {" : ".dark {";
  const startIdx = css.indexOf(startToken);
  assert.ok(startIdx !== -1, `Could not find ${selector} block in app/globals.css`);
  const endIdx = css.indexOf("}", startIdx);
  assert.ok(endIdx !== -1, `Could not find closing brace for ${selector} block`);
  const body = css.slice(startIdx + startToken.length, endIdx);

  const vars = new Map<string, string>();
  const varRx = /--([a-z0-9-]+)\s*:\s*([^;]+);/gi;
  let match: RegExpExecArray | null;
  while ((match = varRx.exec(body)) !== null) {
    vars.set(match[1], match[2].trim());
  }
  return vars;
}

function readPngDimensions(filePath: string) {
  const buf = fs.readFileSync(filePath);
  assert.equal(
    buf.subarray(0, 8).toString("hex"),
    "89504e470d0a1a0a",
    `${filePath} must be a valid PNG`
  );
  return {
    bytes: buf.length,
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

function run() {
  console.log("==================================================");
  console.log("RUNNING THEME RGB TOKEN & PWA SCREENSHOT TESTS");
  console.log("==================================================\n");

  const globalsCss = fs.readFileSync(path.resolve("app/globals.css"), "utf8");
  const tailwindCfg = fs.readFileSync(path.resolve("tailwind.config.ts"), "utf8");
  const manifestTs = fs.readFileSync(path.resolve("app/manifest.ts"), "utf8");
  const planClient = fs.readFileSync(
    path.resolve("app/(app)/plan/plan-client.tsx"),
    "utf8"
  );

  // 1. Every semantic hex variable in :root and .dark has an exact -rgb triplet companion
  const lightVars = parseThemeBlock(globalsCss, ":root");
  const darkVars = parseThemeBlock(globalsCss, ".dark");

  const hexTokenNames: string[] = [];
  for (const [name, value] of lightVars.entries()) {
    if (name.endsWith("-rgb")) continue;
    if (/^#[0-9a-fA-F]{6}$/.test(value)) {
      hexTokenNames.push(name);
      const expectedLightRgb = hexToRgbTriplet(value);
      assert.equal(
        lightVars.get(`${name}-rgb`),
        expectedLightRgb,
        `:root --${name}-rgb must equal ${expectedLightRgb} for ${value}`
      );

      const darkVal = darkVars.get(name);
      assert.ok(darkVal && /^#[0-9a-fA-F]{6}$/.test(darkVal), `.dark must define hex --${name}`);
      const expectedDarkRgb = hexToRgbTriplet(darkVal);
      assert.equal(
        darkVars.get(`${name}-rgb`),
        expectedDarkRgb,
        `.dark --${name}-rgb must equal ${expectedDarkRgb} for ${darkVal}`
      );
    }
  }
  assert.ok(
    hexTokenNames.length >= 30,
    `Expected >= 30 semantic hex color tokens, found ${hexTokenNames.length}`
  );
  console.log(
    `TEST [1. ${hexTokenNames.length} hex tokens have exact -rgb triplets in :root & .dark] ... PASSED`
  );

  // 2. tailwind.config.ts wires every hex token to rgb(var(--*-rgb) / <alpha-value>)
  for (const name of hexTokenNames) {
    const expectedExpr = `rgb(var(--${name}-rgb) / <alpha-value>)`;
    assert.ok(
      tailwindCfg.includes(expectedExpr),
      `tailwind.config.ts must reference ${expectedExpr}`
    );
    assert.ok(
      !tailwindCfg.includes(`"var(--${name})"`),
      `tailwind.config.ts must not leave legacy "var(--${name})" without alpha support`
    );
  }
  // Alpha-baked rgba token stays untouched so bare bg-primary-muted retains translucency
  assert.ok(
    tailwindCfg.includes('muted: "var(--primary-muted)"'),
    "tailwind.config.ts must preserve alpha-baked primary.muted var(--primary-muted)"
  );
  assert.ok(
    !planClient.includes("bg-primary-muted/"),
    "plan-client.tsx must not apply an opacity modifier to alpha-baked primary-muted"
  );
  // Hardened mobile glass rules remain intact
  assert.ok(
    globalsCss.includes(".glass-bar {") && globalsCss.includes(".glass-bar-top {"),
    "globals.css must preserve hardened .glass-bar and .glass-bar-top rules"
  );
  console.log(
    "TEST [2. Tailwind v3 alpha-value wiring, primary-muted safety & .glass-bar intact] ... PASSED"
  );

  // 3. PWA install-sheet screenshots exist with exact dimensions and manifest cache-busters
  const mobile = readPngDimensions(path.resolve("public/pwa/screenshot-mobile.png"));
  assert.equal(mobile.width, 750, "screenshot-mobile.png width must be 750");
  assert.equal(mobile.height, 1334, "screenshot-mobile.png height must be 1334");
  assert.ok(mobile.bytes > 20000, "screenshot-mobile.png must be non-trivial");

  const desktop = readPngDimensions(path.resolve("public/pwa/screenshot-desktop.png"));
  assert.equal(desktop.width, 1280, "screenshot-desktop.png width must be 1280");
  assert.equal(desktop.height, 720, "screenshot-desktop.png height must be 720");
  assert.ok(desktop.bytes > 20000, "screenshot-desktop.png must be non-trivial");

  assert.ok(
    manifestTs.includes("/pwa/screenshot-mobile.png?v=2") &&
      manifestTs.includes("/pwa/screenshot-desktop.png?v=2"),
    "app/manifest.ts must reference cache-busted ?v=2 PWA screenshots"
  );
  console.log("TEST [3. PWA screenshots exact dimensions & manifest ?v=2] ... PASSED");

  console.log("\n=== ALL THEME RGB TOKEN & PWA SCREENSHOT TESTS PASSED ===");
}

run();
