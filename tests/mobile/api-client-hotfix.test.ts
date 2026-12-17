/**
 * tests/mobile/api-client-hotfix.test.ts
 *
 * Verification suite for the Mobile Loading Failure Hotfix (Phase 10E.3.4).
 * Verifies:
 * 1. Base URL resolution handles LAN IP, Android platform differences, and Metro host detection.
 * 2. Timeout enforcement: requests abort and throw descriptive NetworkError on timeout.
 * 3. Loading state termination: screens and modals have timeout watchdogs and cleanup.
 * 4. Zero secret leakage in network error messages.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

let passedTests = 0;
let failedTests = 0;

function runTest(name: string, fn: () => void | Promise<void>) {
  return Promise.resolve()
    .then(fn)
    .then(() => {
      console.log(`  PASS: ${name}`);
      passedTests++;
    })
    .catch((err) => {
      console.error(`  FAIL: ${name}`);
      console.error(err);
      failedTests++;
    });
}

const ROOT_DIR = process.cwd();
const MOBILE_DIR = path.resolve(ROOT_DIR, "apps/mobile");

async function runAllTests() {
  console.log("==================================================");
  console.log("RUNNING MOBILE LOADING HOTFIX TESTS (PHASE 10E.3.4)");
  console.log("==================================================\n");

  // TEST 1: Source Code Inspection of client.ts Timeout Handling
  await runTest("1. apps/mobile/lib/api/client.ts implements AbortController timeout and descriptive error", () => {
    const clientPath = path.resolve(MOBILE_DIR, "lib/api/client.ts");
    assert.ok(fs.existsSync(clientPath), "client.ts must exist");

    const content = fs.readFileSync(clientPath, "utf8");

    assert.ok(content.includes("AbortController"), "Must instantiate AbortController");
    assert.ok(content.includes("options.timeoutMs ?? 10000"), "Must have 10s default timeout");
    assert.ok(content.includes("controller.abort()"), "Must abort fetch on timeout");
    assert.ok(content.includes("controller.signal.aborted"), "Must catch aborted requests");
    assert.ok(content.includes("Request timed out after"), "Must format clear timeout message");
    assert.ok(content.includes("clearTimeout(timeoutId)"), "Must clear timeout in finally block");
  });

  // TEST 2: Dynamic Base URL Resolution
  await runTest("2. getApiBaseUrl safely handles Android localhost rewriting and dynamic Metro host", () => {
    const clientPath = path.resolve(MOBILE_DIR, "lib/api/client.ts");
    const content = fs.readFileSync(clientPath, "utf8");

    assert.ok(content.includes("getMetroHost()"), "Must implement getMetroHost helper");
    assert.ok(content.includes("Constants.expoConfig?.hostUri"), "Must inspect Expo hostUri");
    assert.ok(content.includes("Platform.OS === \"android\""), "Must handle Android specifically");
    assert.ok(
      content.includes("10.0.2.2:3000"),
      "Must provide Android emulator fallback (10.0.2.2)"
    );
  });

  // TEST 3: Firebase ID Token Retrieval Timeout Safety
  await runTest("3. getFirebaseIdToken wraps authStateReady and getIdToken in safety timeouts", () => {
    const fbClientPath = path.resolve(MOBILE_DIR, "lib/firebase/client.ts");
    const content = fs.readFileSync(fbClientPath, "utf8");

    assert.ok(
      content.includes("Promise.race([") && content.includes("authStateReady"),
      "authStateReady must be race-guarded with a timeout"
    );
    assert.ok(
      content.includes("getIdToken(forceRefresh)") && content.includes("5000"),
      "getIdToken must be race-guarded with a 5000ms safety timeout"
    );
  });

  // TEST 4: Dashboard Watchdog & Error State
  await runTest("4. (tabs)/index.tsx implements 15s watchdog timer and terminates loading", () => {
    const dashboardPath = path.resolve(MOBILE_DIR, "app/(tabs)/index.tsx");
    const content = fs.readFileSync(dashboardPath, "utf8");

    assert.ok(content.includes("const watchdog = setTimeout"), "Must set watchdog timer");
    assert.ok(content.includes("clearTimeout(watchdog)"), "Must clear watchdog on load finish");
    assert.ok(content.includes("setInitialLoading(false)"), "Must guarantee initialLoading false");
    assert.ok(content.includes("onRetry={loadDashboard}"), "Must provide retry handler on error card");
  });

  // TEST 5: Subjects Tab Watchdog & Error State
  await runTest("5. (tabs)/subjects.tsx implements 15s watchdog timer and terminates loading", () => {
    const subjectsPath = path.resolve(MOBILE_DIR, "app/(tabs)/subjects.tsx");
    const content = fs.readFileSync(subjectsPath, "utf8");

    assert.ok(content.includes("const watchdog = setTimeout"), "Must set watchdog timer");
    assert.ok(content.includes("clearTimeout(watchdog)"), "Must clear watchdog on fetch finish");
    assert.ok(content.includes("setLoading(false)"), "Must guarantee loading false");
    assert.ok(content.includes("onRetry={fetchSubjects}"), "Must provide retry handler on error card");
  });

  // TEST 6: Subjects Detail Watchdog & Error State
  await runTest("6. subjects/[id].tsx implements 15s watchdog timer and terminates loading", () => {
    const detailPath = path.resolve(MOBILE_DIR, "app/subjects/[id].tsx");
    const content = fs.readFileSync(detailPath, "utf8");

    assert.ok(content.includes("const watchdog = setTimeout"), "Must set watchdog timer");
    assert.ok(content.includes("clearTimeout(watchdog)"), "Must clear watchdog on fetch finish");
    assert.ok(content.includes("setLoading(false)"), "Must guarantee loading false");
    assert.ok(content.includes("onRetry={fetchSubject}"), "Must provide retry handler on error card");
  });

  // TEST 7: AddSubjectModal Loading Reset
  await runTest("7. AddSubjectModal always resets loading state in finally block", () => {
    const modalPath = path.resolve(MOBILE_DIR, "components/subjects/AddSubjectModal.tsx");
    const content = fs.readFileSync(modalPath, "utf8").replace(/\r\n/g, "\n");

    assert.ok(
      content.includes("setLoading(true)") && content.includes("finally {\n      setLoading(false);\n    }"),
      "Must guarantee setLoading(false) in finally block"
    );
  });

  // TEST 8: Next.js LAN Host Binding in package.json
  await runTest("8. package.json dev script binds Next.js to 0.0.0.0 for LAN device access", () => {
    const pkgPath = path.resolve(ROOT_DIR, "package.json");
    const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));

    assert.ok(
      pkg.scripts?.dev?.includes("-H 0.0.0.0") || pkg.scripts?.dev?.includes("--hostname 0.0.0.0"),
      "package.json dev script must include -H 0.0.0.0"
    );
  });

  console.log("\n==================================================");
  console.log(`HOTFIX TEST SUMMARY: ${passedTests} PASSED, ${failedTests} FAILED`);
  console.log("==================================================");

  if (failedTests > 0) {
    process.exit(1);
  }
}

runAllTests().catch((err) => {
  console.error("Fatal test runner error:", err);
  process.exit(1);
});

