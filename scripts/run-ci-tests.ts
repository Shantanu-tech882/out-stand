import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";

interface DiscoveredTest {
  relativePath: string;
  skipReason: string | null;
}

const DB_GUARD_PATTERNS = [
  "enforceSafeTestDatabase",
  "getSafeTestDbUrlOrSkip",
];

const EMULATOR_PATTERNS = [
  "FIREBASE_AUTH_EMULATOR_HOST",
  "DATA_CONNECT_EMULATOR_HOST",
];

function collectTestFiles(dir: string, rootDir: string, out: string[] = []): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectTestFiles(fullPath, rootDir, out);
    } else if (entry.isFile() && entry.name.endsWith(".test.ts")) {
      out.push(path.relative(rootDir, fullPath));
    }
  }
  return out;
}

function classifyTestSuite(rootDir: string, relativePath: string): DiscoveredTest {
  const normalized = relativePath.replace(/\\/g, "/");
  if (normalized.endsWith("-emulator.test.ts")) {
    return { relativePath: normalized, skipReason: "requires Firebase emulator" };
  }

  const content = fs.readFileSync(path.join(rootDir, relativePath), "utf8");
  if (DB_GUARD_PATTERNS.some((pattern) => content.includes(pattern))) {
    return { relativePath: normalized, skipReason: "requires local test PostgreSQL database" };
  }

  if (EMULATOR_PATTERNS.some((pattern) => content.includes(pattern))) {
    return { relativePath: normalized, skipReason: "requires Firebase emulator" };
  }

  return { relativePath: normalized, skipReason: null };
}

function main(): void {
  const rootDir = process.cwd();
  const testsRoot = path.join(rootDir, "tests");
  if (!fs.existsSync(testsRoot)) {
    console.error("ERROR: tests directory not found.");
    process.exit(1);
  }

  const require = createRequire(import.meta.url);
  const tsxCliPath = require.resolve("tsx/cli");

  const discovered = collectTestFiles(testsRoot, rootDir)
    .sort((a, b) => a.localeCompare(b))
    .map((rel) => classifyTestSuite(rootDir, rel));

  const runnable = discovered.filter((t) => !t.skipReason);
  const skipped = discovered.filter((t) => Boolean(t.skipReason));

  console.log(`Discovered ${discovered.length} test suites (${runnable.length} standalone CI, ${skipped.length} skipped DB/emulator).`);
  for (const item of skipped) {
    console.log(`  SKIP: ${item.relativePath} (${item.skipReason})`);
  }
  console.log("");

  const failedSuites: Array<{ path: string; status: number | null }> = [];
  let passedCount = 0;
  const startedAt = Date.now();

  for (const suite of runnable) {
    const suiteStart = Date.now();
    const result = spawnSync(process.execPath, [tsxCliPath, suite.relativePath], {
      cwd: rootDir,
      stdio: ["ignore", "pipe", "pipe"],
      encoding: "utf8",
      env: {
        ...process.env,
        NODE_ENV: process.env.NODE_ENV || "test",
      },
    });

    const elapsedSec = ((Date.now() - suiteStart) / 1000).toFixed(2);
    if (result.status === 0) {
      passedCount++;
      console.log(`  PASS (${elapsedSec}s): ${suite.relativePath}`);
    } else {
      failedSuites.push({ path: suite.relativePath, status: result.status });
      console.error(`  FAIL (${elapsedSec}s, exit=${result.status ?? "signal"}): ${suite.relativePath}`);
      if (result.error) {
        console.error(`  --- spawn error (${suite.relativePath}) ---`);
        console.error(result.error);
      }
      if (result.stdout && result.stdout.trim()) {
        console.error(`  --- stdout (${suite.relativePath}) ---`);
        console.error(result.stdout.trimEnd());
      }
      if (result.stderr && result.stderr.trim()) {
        console.error(`  --- stderr (${suite.relativePath}) ---`);
        console.error(result.stderr.trimEnd());
      }
    }
  }

  const totalSec = ((Date.now() - startedAt) / 1000).toFixed(2);
  console.log(`\nCI Test Summary: total=${runnable.length} passed=${passedCount} failed=${failedSuites.length} skipped=${skipped.length} duration=${totalSec}s`);

  if (runnable.length === 0 || failedSuites.length > 0) {
    process.exit(1);
  }
}

main();
