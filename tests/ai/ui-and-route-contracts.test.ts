/**
 * tests/ai/ui-and-route-contracts.test.ts
 *
 * Verifies UI selector cleanup, Pricing model naming, and API route validation contracts.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { DEFAULT_AI_MODELS, SUBSCRIPTION_ENTITLEMENTS } from "../../packages/shared/types/ai-models";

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

console.log("\n==================================================");
console.log(`UI & ROUTE CONTRACT SUMMARY: ${passed} PASSED, ${failed} FAILED`);
console.log("==================================================");

if (failed > 0) {
  process.exit(1);
}
