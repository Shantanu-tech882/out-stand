import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(__dirname, "..", "..");

async function run() {
  console.log("==================================================");
  console.log("RUNNING WAVE 3 HARDENING SUITE");
  console.log("==================================================");

  // 1. Single-hop root redirect, error boundary, and loading skeletons (AUD-21)
  {
    const rootPage = fs.readFileSync(path.join(ROOT, "app/page.tsx"), "utf8");
    assert.ok(rootPage.includes("FIREBASE_SESSION_COOKIE_NAME"), "app/page.tsx must inspect session cookie");
    assert.ok(rootPage.includes("getAuthenticatedUser"), "app/page.tsx must verify session cookie server-side");
    assert.ok(
      rootPage.includes('redirect("/dashboard")') &&
        rootPage.includes("bypassToLanding") &&
        !rootPage.includes("/login"),
      "app/page.tsx must redirect verified users to /dashboard (unless ?home=1) and never bounce stale cookies to /login"
    );
    assert.ok(rootPage.includes("isAuthenticated = false") && rootPage.includes("isAuthenticated={isAuthenticated}"), "app/page.tsx must fail closed to isAuthenticated = false on stale/invalid cookies");

    const globalError = fs.readFileSync(path.join(ROOT, "app/global-error.tsx"), "utf8");
    assert.ok(globalError.includes("#0d1117"), "app/global-error.tsx must match dark theme");
    assert.ok(globalError.includes("Try Again"), "app/global-error.tsx must expose Try Again action");
    assert.ok(!globalError.includes("error.message") && !globalError.includes("error.stack"), "global-error must not leak raw errors");

    const loadingFiles = [
      "app/(app)/focus/loading.tsx",
      "app/(app)/pricing/loading.tsx",
      "app/(app)/settings/loading.tsx",
      "app/(app)/subjects/[id]/loading.tsx",
    ];
    for (const rel of loadingFiles) {
      assert.ok(fs.existsSync(path.join(ROOT, rel)), `Missing loading boundary ${rel}`);
      const content = fs.readFileSync(path.join(ROOT, rel), "utf8");
      assert.ok(content.includes("animate-pulse"), `${rel} must render skeleton animation`);
    }
    console.log("  PASS: 1. AUD-21 Single-hop root redirect, global-error boundary, and 4 loading skeletons verified");
  }

  // 2. Dead code, stale comment cleanup, Data Connect/gamification removal & root artifact hygiene
  {
    assert.equal(fs.existsSync(path.join(ROOT, "lib/ai/claude-service.ts")), false);
    assert.equal(fs.existsSync(path.join(ROOT, "components/study/phase3-modal.tsx")), false);
    assert.equal(fs.existsSync(path.join(ROOT, "dataconnect")), false);
    assert.equal(fs.existsSync(path.join(ROOT, "dataconnect-generated")), false);
    assert.equal(fs.existsSync(path.join(ROOT, "app/api/gamification/route.ts")), false);
    assert.equal(fs.existsSync(path.join(ROOT, "dataconnect-debug.log")), false);
    assert.equal(fs.existsSync(path.join(ROOT, "pglite-debug.log")), false);

    const strayDirs = fs
      .readdirSync(ROOT)
      .filter((entry) => entry.startsWith("D") && entry.includes("SmartStudy-AI"));
    assert.equal(strayDirs.length, 0, `Stray root directory remains: ${strayDirs.join(", ")}`);

    const gitignore = fs.readFileSync(path.join(ROOT, ".gitignore"), "utf8");
    assert.ok(gitignore.includes("dataconnect-debug.log"));
    assert.ok(gitignore.includes("pglite-debug.log"));
    assert.ok(gitignore.includes("*-debug.log"));

    const aiRouteFiles = [
      "app/api/ai/generate-plan/route.ts",
      "app/api/ai/summarize-note/route.ts",
      "app/api/quizzes/generate/route.ts",
      "app/api/flashcards/generate/route.ts",
    ];
    for (const rel of aiRouteFiles) {
      const content = fs.readFileSync(path.join(ROOT, rel), "utf8");
      assert.ok(!content.includes("create linked AIUsageLog"), `Stale AIUsageLog comment still in ${rel}`);
    }

    const prismaSchema = fs.readFileSync(path.join(ROOT, "prisma/schema.prisma"), "utf8");
    assert.ok(!prismaSchema.includes("model GamificationProfile"));
    assert.ok(!prismaSchema.includes("model UserAchievement"));
    assert.ok(prismaSchema.includes("model AIUsageSummary"));
    assert.ok(prismaSchema.includes("model TutorSession"));
    assert.ok(prismaSchema.includes("model TutorMessage"));
    assert.ok(prismaSchema.includes("activePaymentId"));
    console.log("  PASS: 2. Dead files, removed Data Connect/gamification, root artifacts, and schema verified cleanly");
  }

  console.log("\n=== ALL WAVE 3 HARDENING TESTS PASSED ===");
}

run().catch((err) => {
  console.error("Wave 3 hardening test failed:", err);
  process.exit(1);
});
