import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const BROKEN_O_PATH = "M 380 231 A 128 128 0 1 1 282 133";

function readPngMeta(filePath: string) {
  const buf = fs.readFileSync(filePath);
  const sig = buf.subarray(0, 8).toString("hex");
  assert.equal(sig, "89504e470d0a1a0a", `${filePath} must be a valid PNG`);
  return {
    bytes: buf.length,
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
    colorType: buf[25],
  };
}

function run() {
  console.log("==================================================");
  console.log("RUNNING BRAND LOGO & PWA ICON CONTRACT TESTS");
  console.log("==================================================\n");

  const masterSvg = fs.readFileSync(path.resolve("public/logo.svg"), "utf8");
  const faviconSvg = fs.readFileSync(path.resolve("app/icon.svg"), "utf8");
  const brandLogo = fs.readFileSync(path.resolve("components/ui/brand-logo.tsx"), "utf8");
  const ogImage = fs.readFileSync(path.resolve("app/opengraph-image.tsx"), "utf8");
  const globalsCss = fs.readFileSync(path.resolve("app/globals.css"), "utf8");
  const layoutTsx = fs.readFileSync(path.resolve("app/layout.tsx"), "utf8");
  const manifestTs = fs.readFileSync(path.resolve("app/manifest.ts"), "utf8");
  const swJs = fs.readFileSync(path.resolve("public/sw.js"), "utf8");

  // 1. Master SVG, favicon, BrandLogo & OpenGraph carry exact broken-O monogram
  for (const [label, content] of [
    ["public/logo.svg", masterSvg],
    ["app/icon.svg", faviconSvg],
    ["components/ui/brand-logo.tsx", brandLogo],
    ["app/opengraph-image.tsx", ogImage],
  ] as const) {
    assert.ok(content.includes("0 0 512 512"), `${label} must use viewBox 0 0 512 512`);
    assert.ok(content.includes(BROKEN_O_PATH), `${label} must contain exact broken-O path`);
    assert.ok(content.includes("#4F6BFF"), `${label} must include #4F6BFF stop`);
    assert.ok(content.includes("#3898FF"), `${label} must include #3898FF stop`);
    assert.ok(content.includes("#22D3EE"), `${label} must include #22D3EE stop`);
    assert.ok(content.includes("#161B2A"), `${label} must include #161B2A center glow`);
    assert.ok(content.includes("#0B0D12"), `${label} must include #0B0D12 obsidian edge`);
    assert.ok(!content.includes("BRAIN_PATHS") && !content.includes("M 50 15 L 50 82"), `${label} must not contain old brain paths`);
  }
  assert.ok(masterSvg.includes('viewBox="0 0 512 512"'), "public/logo.svg must declare viewBox=\"0 0 512 512\"");
  assert.ok(faviconSvg.includes('viewBox="0 0 512 512"'), "app/icon.svg must declare viewBox=\"0 0 512 512\"");
  assert.ok(masterSvg.includes("feGaussianBlur") && masterSvg.includes('stdDeviation="14"'), "public/logo.svg must include stdDeviation=14 glow filter");
  assert.ok(!faviconSvg.includes("feGaussianBlur"), "app/icon.svg must omit blur filter for crisp small favicons");
  assert.ok(!globalsCss.includes("outstand-brain"), "globals.css must replace old outstand-brain animation names");
  assert.ok(globalsCss.includes(".outstand-mark-ring") && globalsCss.includes(".outstand-mark-bar"), "globals.css must define monogram loader animations");
  console.log("TEST [1. Master SVG, favicon, BrandLogo & OG monogram contract] ... PASSED");

  // 2. Generated PWA & Apple Touch PNG dimensions and opaque RGB colorType
  const expectedIcons: Array<{ file: string; width: number; height: number }> = [
    { file: "public/icon-192.png", width: 192, height: 192 },
    { file: "public/icon-512.png", width: 512, height: 512 },
    { file: "public/icon-maskable-512.png", width: 512, height: 512 },
    { file: "public/apple-touch-icon.png", width: 180, height: 180 },
  ];
  for (const icon of expectedIcons) {
    const meta = readPngMeta(path.resolve(icon.file));
    assert.ok(meta.bytes > 1000, `${icon.file} must be non-empty (${meta.bytes} bytes)`);
    assert.equal(meta.width, icon.width, `${icon.file} width mismatch`);
    assert.equal(meta.height, icon.height, `${icon.file} height mismatch`);
    assert.equal(meta.colorType, 2, `${icon.file} must be opaque RGB (no alpha transparency)`);
  }
  console.log("TEST [2. PWA & Apple Touch PNG dimensions & opacity] ... PASSED");

  // 3. Service Worker cache bumped, precache aligned, and layout/manifest icon cache-busters updated
  const cacheMatch = swJs.match(/const CACHE_NAME = "outstand-v(\d+)";/);
  assert.ok(cacheMatch, "public/sw.js must define CACHE_NAME");
  assert.ok(Number(cacheMatch[1]) >= 7, `CACHE_NAME must be bumped to >= v7 (found v${cacheMatch[1]})`);
  const precacheBlock = swJs.match(/const STATIC_PRECACHE_ASSETS = \[([\s\S]*?)\];/);
  assert.ok(precacheBlock, "public/sw.js must declare STATIC_PRECACHE_ASSETS");
  for (const iconPath of [
    "/icon.svg?v=4",
    "/apple-touch-icon.png?v=4",
    "/icon-192.png?v=4",
    "/icon-512.png?v=4",
    "/icon-maskable-512.png?v=4",
  ]) {
    assert.ok(
      precacheBlock[1].includes(`"${iconPath}"`),
      `public/sw.js STATIC_PRECACHE_ASSETS must precache ${iconPath}`
    );
  }
  assert.ok(
    layoutTsx.includes("/icon.svg?v=4") &&
      layoutTsx.includes("/icon-192.png?v=4") &&
      layoutTsx.includes("/apple-touch-icon.png?v=4"),
    "app/layout.tsx must bump icon cache-bust query strings to ?v=4"
  );
  const manifestIconSrcs = [...manifestTs.matchAll(/src:\s*"(\/icon[^"]*)"/g)].map(
    (m) => m[1]
  );
  assert.equal(
    manifestIconSrcs.length,
    7,
    `Expected 7 icon src entries (3 shortcuts + 4 icons) in app/manifest.ts, found ${manifestIconSrcs.length}`
  );
  for (const src of manifestIconSrcs) {
    assert.ok(
      src.endsWith("?v=4"),
      `app/manifest.ts icon src must include ?v=4 cache-buster, got ${src}`
    );
  }
  assert.ok(
    manifestTs.includes('id: "/"') &&
      manifestTs.includes('start_url: "/dashboard"') &&
      manifestTs.includes('scope: "/"'),
    "app/manifest.ts must keep id and scope at '/' with start_url at '/dashboard'"
  );
  console.log("TEST [3. SW cache bump/precache & layout/manifest ?v=4 icon URLs] ... PASSED");

  console.log("\n=== ALL BRAND LOGO & PWA ICON CONTRACT TESTS PASSED ===");
}

run();
