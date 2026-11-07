/**
 * tests/security/export-path-confinement.test.ts
 *
 * Focused unit tests for Supabase data export path-confinement security.
 * Verifies that the export destination guards prevent writing sensitive
 * user data exports inside the repository boundary across all platforms.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  isInsideDirectory,
  resolveSafeOutputPath,
  SafeExportError,
} from "../../scripts/export-supabase-data";

let totalTests = 0;
let passedTests = 0;

async function test(name: string, fn: () => void | Promise<void>): Promise<void> {
  totalTests++;
  try {
    await fn();
    passedTests++;
    console.log(`  ✓ PASS: ${name}`);
  } catch (err) {
    console.error(`  ✗ FAIL: ${name}`);
    console.error(err);
    throw err;
  }
}

async function runAllTests(): Promise<void> {
  console.log("\n=== EXPORT PATH CONFINEMENT SECURITY TESTS ===");

  // Create isolated temp directories for testing resolveSafeOutputPath
  const tempBase = fs.mkdtempSync(path.join(os.tmpdir(), "smartstudy-export-test-"));
  const mockRepo = path.join(tempBase, "mock-repo");
  const mockOutside = path.join(tempBase, "mock-outside");
  fs.mkdirSync(mockRepo, { recursive: true });
  fs.mkdirSync(mockOutside, { recursive: true });

  try {
    // -------------------------------------------------------------------------
    // GROUP 1: isInsideDirectory pure logic tests
    // -------------------------------------------------------------------------
    console.log("\n[Group 1] isInsideDirectory Boundary Checks:");

    await test("1.1 Directory equals candidate (exact match is inside)", () => {
      assert.strictEqual(isInsideDirectory(mockRepo, mockRepo), true);
    });

    await test("1.2 Child file directly inside directory", () => {
      const child = path.join(mockRepo, "export.json");
      assert.strictEqual(isInsideDirectory(mockRepo, child), true);
    });

    await test("1.3 Deep nested child inside directory", () => {
      const deepChild = path.join(mockRepo, "sub", "dir", "export.json");
      assert.strictEqual(isInsideDirectory(mockRepo, deepChild), true);
    });

    await test("1.4 Sibling directory with shared prefix is NOT inside", () => {
      // Prefix collision: e.g. mock-repo-backup is NOT inside mock-repo
      const prefixColliding = path.join(tempBase, "mock-repo-backup", "export.json");
      assert.strictEqual(isInsideDirectory(mockRepo, prefixColliding), false);
    });

    await test("1.5 Outside path in sibling folder is NOT inside", () => {
      const outside = path.join(mockOutside, "export.json");
      assert.strictEqual(isInsideDirectory(mockRepo, outside), false);
    });

    await test("1.6 Parent directory traversal leaving directory is NOT inside", () => {
      const traversalOutside = path.join(mockRepo, "..", "mock-outside", "export.json");
      assert.strictEqual(isInsideDirectory(mockRepo, traversalOutside), false);
    });

    await test("1.7 Traversal staying inside directory IS inside", () => {
      const traversalInside = path.join(mockRepo, "sub", "..", "export.json");
      assert.strictEqual(isInsideDirectory(mockRepo, traversalInside), true);
    });

    await test("1.8 Windows backslash separators handled correctly", () => {
      const winInside = mockRepo.replace(/\//g, "\\") + "\\data.json";
      assert.strictEqual(isInsideDirectory(mockRepo, winInside), true);
    });

    await test("1.9 Forward slash separators handled correctly", () => {
      const fwdInside = mockRepo.replace(/\\/g, "/") + "/data.json";
      assert.strictEqual(isInsideDirectory(mockRepo, fwdInside), true);
    });

    // -------------------------------------------------------------------------
    // GROUP 2: resolveSafeOutputPath validation and error handling
    // -------------------------------------------------------------------------
    console.log("\n[Group 2] resolveSafeOutputPath Enforcement:");

    await test("2.1 Rejects relative path", async () => {
      await assert.rejects(
        async () => {
          await resolveSafeOutputPath("relative/path/export.json", mockRepo);
        },
        (err: unknown) => {
          assert.ok(err instanceof SafeExportError);
          assert.strictEqual(
            err.message,
            "Provide --output as an absolute path outside the repository."
          );
          return true;
        }
      );
    });

    await test("2.2 Rejects empty path", async () => {
      await assert.rejects(
        async () => {
          await resolveSafeOutputPath("", mockRepo);
        },
        (err: unknown) => {
          assert.ok(err instanceof SafeExportError);
          assert.strictEqual(
            err.message,
            "Provide --output as an absolute path outside the repository."
          );
          return true;
        }
      );
    });

    await test("2.3 Blocks export path located inside the repository", async () => {
      const insidePath = path.join(mockRepo, "data-export.json");
      await assert.rejects(
        async () => {
          await resolveSafeOutputPath(insidePath, mockRepo);
        },
        (err: unknown) => {
          assert.ok(err instanceof SafeExportError);
          assert.strictEqual(
            err.message,
            "The data export must be written outside the repository."
          );
          return true;
        }
      );
    });

    await test("2.4 Blocks path traversing into repository from outside directory", async () => {
      const sneakyPath = path.join(mockOutside, "..", "mock-repo", "export.json");
      await assert.rejects(
        async () => {
          await resolveSafeOutputPath(sneakyPath, mockRepo);
        },
        (err: unknown) => {
          assert.ok(err instanceof SafeExportError);
          assert.strictEqual(
            err.message,
            "The data export must be written outside the repository."
          );
          return true;
        }
      );
    });

    await test("2.5 Rejects path when parent destination directory does not exist", async () => {
      const nonExistentDir = path.join(tempBase, "does-not-exist-dir", "export.json");
      await assert.rejects(
        async () => {
          await resolveSafeOutputPath(nonExistentDir, mockRepo);
        },
        (err: unknown) => {
          assert.ok(err instanceof SafeExportError);
          assert.strictEqual(
            err.message,
            "The export destination directory must already exist."
          );
          return true;
        }
      );
    });

    await test("2.6 Allows legitimate absolute path outside the repository", async () => {
      const legitimateOutside = path.join(mockOutside, "valid-user-export.json");
      const resolved = await resolveSafeOutputPath(legitimateOutside, mockRepo);
      assert.strictEqual(resolved, path.resolve(legitimateOutside));
      assert.strictEqual(isInsideDirectory(mockRepo, resolved), false);
    });

    await test("2.7 Allows legitimate path with resolving .. components outside repo", async () => {
      const subDir = path.join(mockOutside, "nested");
      fs.mkdirSync(subDir, { recursive: true });
      const traversedOutside = path.join(subDir, "..", "valid-user-export-2.json");
      const resolved = await resolveSafeOutputPath(traversedOutside, mockRepo);
      assert.strictEqual(
        resolved,
        path.resolve(path.join(mockOutside, "valid-user-export-2.json"))
      );
      assert.strictEqual(isInsideDirectory(mockRepo, resolved), false);
    });

    console.log(`\n==================================================`);
    console.log(`ALL PATH CONFINEMENT TESTS PASSED: ${passedTests}/${totalTests}`);
    console.log(`==================================================\n`);
  } finally {
    // Cleanup temporary mock directories
    fs.rmSync(tempBase, { recursive: true, force: true });
  }
}

runAllTests().catch((err) => {
  console.error("Test execution failed:", err);
  process.exit(1);
});
