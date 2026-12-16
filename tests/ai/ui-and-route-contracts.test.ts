/**
 * tests/ai/ui-and-route-contracts.test.ts
 *
 * Verifies UI selector cleanup, Pricing model naming, and API route validation contracts.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { DEFAULT_AI_MODELS, SUBSCRIPTION_ENTITLEMENTS } from "../../packages/shared/types/ai-models";
import { APP_NAME } from "../../packages/shared/constants";
import { SAFE_CHECKOUT_ERROR, sanitizeBillingClientMessage } from "../../lib/billing/client-error";

const ROOT = process.cwd();

let passed = 0;
let failed = 0;

function test(name: string, fn: () => void) {
  try {
    fn();
    console.log(`  PASS: ${name}`);
    passed++;
  } catch (err) {
    console.error(`  FAIL: ${name}`);
    console.error(err);
    failed++;
  }
}

console.log("==================================================");
console.log("RUNNING AI UI & ROUTE CONTRACT TESTS");
console.log("==================================================\n");

test("1. DEFAULT_AI_MODELS contains strictly 3 clean models (Fast, Advance, Thinking)", () => {
  assert.strictEqual(DEFAULT_AI_MODELS.length, 3);
  assert.deepStrictEqual(
    DEFAULT_AI_MODELS.map((m) => ({ id: m.id, displayName: m.displayName, requiredTier: m.requiredTier })),
    [
      { id: "fast", displayName: "Fast", requiredTier: "FREE" },
      { id: "advance", displayName: "Advance", requiredTier: "PRO" },
      { id: "thinking", displayName: "Thinking", requiredTier: "ULTRA" },
    ]
  );

  for (const m of DEFAULT_AI_MODELS) {
    assert.ok(!m.displayName.includes("SmartStudy"), `Unexpected SmartStudy prefix in ${m.displayName}`);
    assert.ok(!m.displayName.includes("OUT-STAND"), `Unexpected OUT-STAND prefix in ${m.displayName}`);
    assert.ok(!m.displayName.includes("Gemini"), `Unexpected provider label in ${m.displayName}`);
    assert.ok(!m.displayName.includes("Claude"), `Unexpected provider label in ${m.displayName}`);
    assert.ok(!/credit/i.test(m.displayName), `Unexpected credit count in ${m.displayName}`);
  }
});

test("2. SUBSCRIPTION_ENTITLEMENTS feature bullets name Fast, Advance, and Thinking models", () => {
  assert.ok(SUBSCRIPTION_ENTITLEMENTS.FREE.features.includes("Access to Fast model"));
  assert.ok(SUBSCRIPTION_ENTITLEMENTS.PRO.features.includes("Access to Advance model"));
  assert.ok(SUBSCRIPTION_ENTITLEMENTS.ULTRA.features.includes("Access to Thinking model"));
});

test("3. TutorClient keeps EXPLANATION DEPTH toggle, removes per-click credit badges, and supports locked upgrade prompt", () => {
  const content = fs.readFileSync(path.join(ROOT, "app/(app)/tutor/tutor-client.tsx"), "utf8");
  assert.ok(content.includes("EXPLANATION DEPTH"));
  assert.ok(content.includes('useState<string>("fast")'));
  assert.ok(content.includes("lockedModelPrompt"));
  assert.ok(!content.includes('currentModel.creditCost} {currentModel.creditCost === 1 ? "CREDIT" : "CREDITS"}'));
  assert.ok(!content.includes("m.creditCost"));
});

test("4. AIModelSelector and generation clients omit per-click credit labels and depth/effort toggles", () => {
  const selectorContent = fs.readFileSync(path.join(ROOT, "components/study/ai-model-selector.tsx"), "utf8");
  assert.ok(!selectorContent.includes("({m.creditCost} cr)"));
  assert.ok(!selectorContent.includes('{selectedModel.creditCost} {selectedModel.creditCost === 1 ? "Credit" : "Credits"}'));
  assert.ok(selectorContent.includes("lockedPromptModel"));

  const clientFiles = [
    "app/(app)/notes/notes-client.tsx",
    "app/(app)/quizzes/quizzes-client.tsx",
    "app/(app)/flashcards/flashcards-client.tsx",
    "app/(app)/plan/plan-client.tsx",
  ];

  for (const relPath of clientFiles) {
    const content = fs.readFileSync(path.join(ROOT, relPath), "utf8");
    assert.ok(content.includes('useState("fast")'), `${relPath} must default modelId to "fast"`);
    assert.ok(!content.includes("smartstudy-fast"), `${relPath} must not reference legacy smartstudy-fast`);
    assert.ok(!content.includes("EXPLANATION DEPTH"), `${relPath} must not render EXPLANATION DEPTH`);
  }
});

test("5. All 5 AI API routes validate canonical/legacy model IDs and settle exact deterministic credits", () => {
  const routes = [
    "app/api/ai/tutor/route.ts",
    "app/api/ai/summarize-note/route.ts",
    "app/api/quizzes/generate/route.ts",
    "app/api/flashcards/generate/route.ts",
    "app/api/ai/generate-plan/route.ts",
  ];

  for (const relPath of routes) {
    const content = fs.readFileSync(path.join(ROOT, relPath), "utf8");
    assert.ok(content.includes("isKnownOrLegacyModelId"), `${relPath} must validate incoming modelId`);
    assert.ok(content.includes("resolveCanonicalModelId"), `${relPath} must resolve legacy model IDs`);
    assert.ok(content.includes("creditCheck.creditsRequired"), `${relPath} must settle deterministic creditsRequired`);
    assert.ok(!content.includes("smartstudy-fast"), `${relPath} must not hardcode legacy smartstudy-fast`);
  }

  const tutorRoute = fs.readFileSync(path.join(ROOT, "app/api/ai/tutor/route.ts"), "utf8");
  assert.ok(tutorRoute.includes("computeTutorContextLength"), "Tutor route must compute context length");
  assert.ok(tutorRoute.includes("explanationDepth"), "Tutor route must pass explanationDepth to credit reservation");
});

test("6. Plan, Settings, Rate Limiter, Billing & API routes omit version tags, milestone cards, and internal leaks", () => {
  const planClient = fs.readFileSync(path.join(ROOT, "app/(app)/plan/plan-client.tsx"), "utf8");
  assert.ok(planClient.includes('<PageHeader title="Weekly Study Plan">'));
  assert.ok(planClient.includes("AI Strategy Summary:"));
  assert.ok(!planClient.includes("(v${"), "Plan UI must not render internal version tags");

  const settingsPage = fs.readFileSync(path.join(ROOT, "app/(app)/settings/page.tsx"), "utf8");
  assert.ok(!settingsPage.includes("About SmartStudy AI"));
  assert.ok(!settingsPage.includes("v0.2.1"));
  assert.ok(!settingsPage.includes("Phase 1"));
  assert.ok(!settingsPage.includes("Phase 2"));
  assert.ok(!settingsPage.includes("SaaS Hardened"));
  assert.ok(!/token consumption/i.test(settingsPage));
  assert.ok(settingsPage.includes("view AI credit usage."));

  const rateLimiter = fs.readFileSync(path.join(ROOT, "lib/rate-limiter.ts"), "utf8");
  assert.ok(!rateLimiter.includes("Rate limit service temporarily unavailable."));
  assert.ok(rateLimiter.includes("Service is temporarily unavailable. Please try again in a moment."));

  assert.strictEqual(sanitizeBillingClientMessage("Database error: prisma", 500), SAFE_CHECKOUT_ERROR);
  assert.strictEqual(sanitizeBillingClientMessage("Razorpay secret not configured", 400), SAFE_CHECKOUT_ERROR);
  assert.strictEqual(
    sanitizeBillingClientMessage("You currently have an active PRO subscription.", 400),
    "You currently have an active PRO subscription."
  );

  for (const relPath of [
    "app/api/ai/tutor/route.ts",
    "app/api/ai/summarize-note/route.ts",
    "app/api/quizzes/generate/route.ts",
    "app/api/flashcards/generate/route.ts",
    "app/api/ai/generate-plan/route.ts",
  ]) {
    const content = fs.readFileSync(path.join(ROOT, relPath), "utf8");
    assert.ok(
      content.includes("Something went wrong while processing your request. Please try again."),
      `${relPath} must use sanitized 500/503 error message`
    );
  }
});

test("7. Rebrand to OUT-STAND updates shared branding, metadata, manifest, and Tutor persona cleanly", () => {
  assert.strictEqual(APP_NAME, "OUT-STAND");

  const layout = fs.readFileSync(path.join(ROOT, "app/layout.tsx"), "utf8");
  const manifest = fs.readFileSync(path.join(ROOT, "app/manifest.ts"), "utf8");
  const tutorClient = fs.readFileSync(path.join(ROOT, "app/(app)/tutor/tutor-client.tsx"), "utf8");
  const guardrails = fs.readFileSync(path.join(ROOT, "lib/ai/tutor-guardrails.ts"), "utf8");

  assert.ok(layout.includes('template: "%s | OUT-STAND"'));
  assert.ok(layout.includes('applicationName: "OUT-STAND"'));
  assert.ok(manifest.includes('name: "OUT-STAND"'));
  assert.ok(manifest.includes('short_name: "OUT-STAND"'));
  assert.ok(tutorClient.includes("OUT-STAND AI Tutor"));
  assert.ok(guardrails.includes("I'm the OUT-STAND AI Tutor"));
  assert.ok(!/SmartStudy/i.test(layout));
  assert.ok(!/SmartStudy/i.test(manifest));
});

console.log("\n==================================================");
console.log(`UI & ROUTE CONTRACT SUMMARY: ${passed} PASSED, ${failed} FAILED`);
console.log("==================================================");

if (failed > 0) {
  process.exit(1);
}
