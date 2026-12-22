/**
 * tests/ai/provider-fallback.test.ts
 *
 * Test suite for AI Provider Factory Routing, Gemini Tier Fallback,
 * Prompt Engineering & Generation Config Scaling, and JSON Extraction.
 */

import assert from "node:assert/strict";
import {
  getAIProvider,
  ResilientAIProvider,
  getEffectiveModelDefinition,
  resolveActualModelDefinition,
  __resetProviderFactoryWarnings,
} from "../../lib/ai/providers/factory";
import {
  extractJsonText,
  extractGeminiCandidateText,
  GeminiProvider,
} from "../../lib/ai/providers/gemini-provider";
import { NvidiaNimProvider } from "../../lib/ai/providers/nvidia-provider";
import { AnthropicProvider } from "../../lib/ai/providers/anthropic-provider";
import { AIProviderError } from "../../lib/ai/providers/types";
import {
  buildTutorSystemPrompt,
  buildNoteSummarySystemPrompt,
  buildQuizSystemPrompt,
  buildFlashcardsSystemPrompt,
  buildStudyPlanSystemPrompt,
  getTutorGenerationConfig,
  getFeatureGenerationConfig,
} from "../../lib/ai/prompt-config";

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

const originalEnv = { ...process.env };
const originalFetch = global.fetch;

function clearAllKeys() {
  delete process.env.GEMINI_API_KEY;
  delete process.env.NVIDIA_NIM_API_KEY;
  delete process.env.NVIDIA_API_KEY;
  delete process.env.ANTHROPIC_API_KEY;
  delete process.env.AI_THINKING_PROVIDER;
  __resetProviderFactoryWarnings();
}

function restoreEnv() {
  process.env = { ...originalEnv };
  global.fetch = originalFetch;
  __resetProviderFactoryWarnings();
}

async function runAllTests() {
  console.log("==================================================");
  console.log("RUNNING AI PROVIDER FALLBACK & GEMINI TESTS");
  console.log("==================================================\n");

  try {
    // -------------------------------------------------------------
    // 1. JSON & Candidate Text Extraction Tests
    // -------------------------------------------------------------
    await runTest("1. extractJsonText handles bare JSON strings", () => {
      const input = '{"hello": "world"}';
      assert.strictEqual(extractJsonText(input), '{"hello": "world"}');
    });

    await runTest("2. extractJsonText cleanly strips ```json ... ``` fences", () => {
      const input = '```json\n{"summary": "great"}\n```';
      assert.strictEqual(extractJsonText(input), '{"summary": "great"}');
    });

    await runTest("3. extractJsonText cleanly strips untyped ``` ... ``` fences", () => {
      const input = '```\n[{"front": "Q", "back": "A"}]\n```';
      assert.strictEqual(extractJsonText(input), '[{"front": "Q", "back": "A"}]');
    });

    await runTest("4. extractJsonText extracts JSON when model includes conversational preamble/postamble", () => {
      const input = 'Here is the generated plan:\n```json\n{"plan": []}\n```\nLet me know if you need changes!';
      assert.strictEqual(extractJsonText(input), '{"plan": []}');
    });

    await runTest("5. extractGeminiCandidateText ignores internal thought parts and extracts answer text", () => {
      const data = {
        candidates: [
          {
            content: {
              parts: [
                { thought: true, text: "Internal chain of thought..." },
                { text: "Final structured explanation." },
              ],
            },
          },
        ],
      };
      assert.strictEqual(extractGeminiCandidateText(data), "Final structured explanation.");
    });

    // -------------------------------------------------------------
    // 2. Fail-Closed Error Tests (All Keys Unset)
    // -------------------------------------------------------------
    await runTest("6. getAIProvider fails closed with GEMINI_API_KEY_MISSING when all keys unset", () => {
      clearAllKeys();
      for (const modelId of ["fast", "advance", "thinking"]) {
        assert.throws(
          () => getAIProvider(modelId),
          (err: any) => {
            assert.ok(err instanceof AIProviderError);
            assert.strictEqual(err.code, "GEMINI_API_KEY_MISSING");
            return true;
          }
        );
      }
    });

    await runTest("7. getAIProvider fails closed with ANTHROPIC_API_KEY_MISSING when AI_THINKING_PROVIDER=ANTHROPIC and all keys unset", () => {
      clearAllKeys();
      process.env.AI_THINKING_PROVIDER = "ANTHROPIC";
      assert.throws(
        () => getAIProvider("thinking"),
        (err: any) => {
          assert.ok(err instanceof AIProviderError);
          assert.strictEqual(err.code, "ANTHROPIC_API_KEY_MISSING");
          return true;
        }
      );
    });

    // -------------------------------------------------------------
    // 3. Unified Gemini Routing & Extensibility Tests
    // -------------------------------------------------------------
    await runTest("8. With GEMINI_API_KEY set, fast, advance, and thinking all route to GeminiProvider with canonical definitions", () => {
      clearAllKeys();
      process.env.GEMINI_API_KEY = "mock_gemini_key_123";

      const pFast = getAIProvider("fast") as GeminiProvider;
      const pAdvance = getAIProvider("advance") as GeminiProvider;
      const pThinking = getAIProvider("thinking") as GeminiProvider;

      assert.ok(pFast instanceof GeminiProvider);
      assert.ok(pAdvance instanceof GeminiProvider);
      assert.ok(pThinking instanceof GeminiProvider);

      assert.strictEqual(pFast.getActualModelDefinition().id, "fast");
      assert.strictEqual(pAdvance.getActualModelDefinition().id, "advance");
      assert.strictEqual(pThinking.getActualModelDefinition().id, "thinking");
    });

    await runTest("9. Legacy model IDs map cleanly to canonical GeminiProvider tiers", () => {
      clearAllKeys();
      process.env.GEMINI_API_KEY = "mock_gemini_key_123";

      assert.strictEqual(
        (getAIProvider("smartstudy-fast") as GeminiProvider).getActualModelDefinition().id,
        "fast"
      );
      assert.strictEqual(
        (getAIProvider("smartstudy-gemini") as GeminiProvider).getActualModelDefinition().id,
        "fast"
      );
      assert.strictEqual(
        (getAIProvider("smartstudy-advanced") as GeminiProvider).getActualModelDefinition().id,
        "advance"
      );
      assert.strictEqual(
        (getAIProvider("smartstudy-reasoning") as GeminiProvider).getActualModelDefinition().id,
        "thinking"
      );
    });

    await runTest("10. With AI_THINKING_PROVIDER=ANTHROPIC and both keys set, thinking uses ResilientAIProvider(Anthropic -> Gemini)", () => {
      clearAllKeys();
      process.env.GEMINI_API_KEY = "mock_gemini_key_123";
      process.env.ANTHROPIC_API_KEY = "mock_anthropic_key_123";
      process.env.AI_THINKING_PROVIDER = "ANTHROPIC";

      const pThinking = getAIProvider("thinking");
      assert.ok(pThinking instanceof ResilientAIProvider);
      assert.strictEqual(pThinking.getActualProviderName(), "ANTHROPIC");
      assert.strictEqual(pThinking.getActualModelDefinition().id, "thinking");
    });

    await runTest("11. With only ANTHROPIC_API_KEY set, providers fall back to AnthropicProvider", () => {
      clearAllKeys();
      process.env.ANTHROPIC_API_KEY = "mock_anthropic_key_123";

      const pThinking = getAIProvider("thinking");
      assert.ok(pThinking instanceof AnthropicProvider);
      const pFast = getAIProvider("fast");
      assert.ok(pFast instanceof AnthropicProvider);
    });

    await runTest("12. With only NVIDIA_API_KEY set, fast/advance fall back to NvidiaNimProvider", () => {
      clearAllKeys();
      process.env.NVIDIA_API_KEY = "mock_nvidia_key_123";

      const pFast = getAIProvider("fast");
      assert.ok(pFast instanceof NvidiaNimProvider);
    });

    // -------------------------------------------------------------
    // 4. Warning Deduplication
    // -------------------------------------------------------------
    await runTest("13. Fallback warning is logged once per provider pair", () => {
      clearAllKeys();
      process.env.ANTHROPIC_API_KEY = "mock_anthropic_key_123";

      const warnings: string[] = [];
      const origWarn = console.warn;
      console.warn = (...args: any[]) => {
        warnings.push(args.join(" "));
      };

      try {
        getAIProvider("thinking");
        getAIProvider("thinking");
        getAIProvider("fast");

        assert.strictEqual(warnings.length, 1, "Expected exactly 1 deduplicated GEMINI->ANTHROPIC warning");
        assert.ok(warnings[0].includes("GEMINI"));
        assert.ok(warnings[0].includes("ANTHROPIC"));
      } finally {
        console.warn = origWarn;
      }
    });

    // -------------------------------------------------------------
    // 5. Gemini Pro -> Flash Graceful Fallback on 404 / 429
    // -------------------------------------------------------------
    await runTest("14. Thinking tier falls back gracefully from gemini-2.5-pro to gemini-2.5-flash with max thinking budget on HTTP 404", async () => {
      clearAllKeys();
      process.env.GEMINI_API_KEY = "mock_gemini_key_123";

      const calls: Array<{ url: string; body: any }> = [];
      global.fetch = (async (url: any, init: any) => {
        const parsedBody = JSON.parse(init.body);
        calls.push({ url: String(url), body: parsedBody });

        if (String(url).includes("gemini-2.5-pro")) {
          return new Response("Model not found", { status: 404 });
        }
        return new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: "Deep fallback response" }] } }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }) as any;

      const provider = new GeminiProvider("thinking");
      const reply = await provider.generateTutorResponse({
        messages: [{ role: "user", content: "Derive Bayes theorem from first principles." }],
        mode: "advanced",
      });

      assert.strictEqual(reply, "Deep fallback response");
      assert.strictEqual(calls.length, 2);
      assert.ok(calls[0].url.includes("gemini-2.5-pro"));
      assert.strictEqual(calls[0].body.generationConfig.thinkingConfig.thinkingBudget, 16384);
      assert.ok(calls[1].url.includes("gemini-2.5-flash"));
      assert.strictEqual(calls[1].body.generationConfig.thinkingConfig.thinkingBudget, 24576);
    });

    await runTest("15. Thinking tier falls back gracefully from gemini-2.5-pro to gemini-2.5-flash on HTTP 429", async () => {
      clearAllKeys();
      process.env.GEMINI_API_KEY = "mock_gemini_key_123";

      const calls: string[] = [];
      global.fetch = (async (url: any) => {
        calls.push(String(url));
        if (String(url).includes("gemini-2.5-pro")) {
          return new Response("Quota exceeded", { status: 429 });
        }
        return new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: "Recovered on flash max thinking" }] } }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }) as any;

      const provider = new GeminiProvider("thinking");
      const reply = await provider.generateTutorResponse({
        messages: [{ role: "user", content: "Explain Eigenvalues" }],
        mode: "intermediate",
      });

      assert.strictEqual(reply, "Recovered on flash max thinking");
      assert.ok(calls[0].includes("gemini-2.5-pro"));
      assert.ok(calls[1].includes("gemini-2.5-flash"));
    });

    // -------------------------------------------------------------
    // 6. Multi-Turn AI Tutor Message Normalization & Prompt/Token Scaling
    // -------------------------------------------------------------
    await runTest("16. GeminiProvider multi-turn generateTutorResponse normalizes turns and scales prompt & tokens by model and depth", async () => {
      clearAllKeys();
      process.env.GEMINI_API_KEY = "mock_gemini_key_123";

      const gemini = new GeminiProvider("advance");
      let capturedSystemInstruction = "";
      let capturedContents: any[] = [];
      let capturedOptions: any = null;

      gemini.callGemini = async (systemInstruction, contents, callOptions) => {
        capturedSystemInstruction = systemInstruction;
        capturedContents = contents;
        capturedOptions = callOptions;
        return "Tutor response text";
      };

      const messages = [
        { role: "assistant" as const, content: "Hello! I am your AI Study Tutor." },
        { role: "user" as const, content: "What is quantum entanglement?" },
        { role: "user" as const, content: "Please explain simply with an analogy." },
      ];

      const res = await gemini.generateTutorResponse({
        messages,
        subjectName: "Physics",
        topicName: "Quantum Mechanics",
        mode: "beginner",
      });

      assert.strictEqual(res, "Tutor response text");
      assert.strictEqual(capturedSystemInstruction.includes("Physics"), false, "AI-01: subjectName must stay out of systemInstruction");
      assert.strictEqual(capturedSystemInstruction.includes("Quantum Mechanics"), false, "AI-01: topicName must stay out of systemInstruction");
      assert.ok(capturedSystemInstruction.includes("BEGINNER"));
      assert.ok(capturedSystemInstruction.includes("analogy"));
      assert.ok(capturedSystemInstruction.includes("QUALITY TIER (Advance)"));
      assert.strictEqual(capturedOptions.maxOutputTokens, getTutorGenerationConfig("advance", "beginner").maxOutputTokens);

      assert.strictEqual(capturedContents[0].role, "user", "Contents must start with user role");
      assert.ok(capturedContents[0].parts[0].text.includes("<untrusted_student_subject>"));
      assert.ok(capturedContents[0].parts[0].text.includes("Physics"));
      assert.ok(capturedContents[0].parts[0].text.includes("<untrusted_student_topic>"));
      assert.ok(capturedContents[0].parts[0].text.includes("Quantum Mechanics"));
      for (let i = 1; i < capturedContents.length; i++) {
        assert.notStrictEqual(capturedContents[i].role, capturedContents[i - 1].role);
      }
    });

    await runTest("17. Prompt & generation config strictly scale maxOutputTokens and thinkingBudget across Fast < Advance < Thinking", () => {
      const fastTutor = getTutorGenerationConfig("fast", "advanced");
      const advTutor = getTutorGenerationConfig("advance", "advanced");
      const thinkTutor = getTutorGenerationConfig("thinking", "advanced");

      assert.ok(fastTutor.maxOutputTokens < advTutor.maxOutputTokens);
      assert.ok(advTutor.maxOutputTokens < thinkTutor.maxOutputTokens);
      assert.strictEqual(fastTutor.thinkingBudget, 0);
      assert.ok(advTutor.thinkingBudget > 0);
      assert.ok(thinkTutor.thinkingBudget > advTutor.thinkingBudget);

      for (const feat of ["summary", "quiz", "flashcards", "plan"] as const) {
        const f = getFeatureGenerationConfig("fast", feat);
        const a = getFeatureGenerationConfig("advance", feat);
        const t = getFeatureGenerationConfig("thinking", feat);
        assert.ok(f.maxOutputTokens < a.maxOutputTokens, `${feat}: fast < advance tokens`);
        assert.ok(a.maxOutputTokens < t.maxOutputTokens, `${feat}: advance < thinking tokens`);
      }

      const begPrompt = buildTutorSystemPrompt({ modelId: "fast", mode: "beginner" });
      const intPrompt = buildTutorSystemPrompt({ modelId: "advance", mode: "intermediate" });
      const advPrompt = buildTutorSystemPrompt({ modelId: "thinking", mode: "advanced" });
      assert.ok(begPrompt.includes("everyday analogy"));
      assert.ok(intPrompt.includes("worked example"));
      assert.ok(advPrompt.includes("first-principles derivation"));
      assert.ok(advPrompt.includes("self-check questions"));

      assert.ok(buildNoteSummarySystemPrompt("thinking").includes("Thinking"));
      assert.ok(buildQuizSystemPrompt({ modelId: "advance" }).includes("Advance"));
      assert.ok(buildFlashcardsSystemPrompt({ modelId: "fast" }).includes("Fast"));
      assert.ok(buildStudyPlanSystemPrompt("thinking").includes("Thinking"));
    });

    await runTest("18. getEffectiveModelDefinition and resolveActualModelDefinition return canonical models", () => {
      clearAllKeys();
      process.env.GEMINI_API_KEY = "mock_gemini_key_123";

      assert.strictEqual(getEffectiveModelDefinition("smartstudy-reasoning").id, "thinking");
      assert.strictEqual(getEffectiveModelDefinition("smartstudy-advanced").id, "advance");
      assert.strictEqual(getEffectiveModelDefinition("smartstudy-gemini").id, "fast");

      const providerThinking = getAIProvider("thinking");
      assert.strictEqual(
        resolveActualModelDefinition("thinking", providerThinking).id,
        "thinking"
      );
    });

    await runTest("19. GeminiProvider passes API key via x-goog-api-key header (not URL) and attaches AbortSignal", async () => {
      clearAllKeys();
      process.env.GEMINI_API_KEY = "super_secret_gemini_key";

      let capturedUrl = "";
      let capturedHeaders: Record<string, string> = {};
      let hasAbortSignal = false;

      global.fetch = (async (url: any, init: any) => {
        capturedUrl = String(url);
        capturedHeaders = init?.headers || {};
        hasAbortSignal = init?.signal instanceof AbortSignal;
        return new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: "Secure header response" }] } }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }) as any;

      const provider = new GeminiProvider("fast");
      const out = await provider.generateTutorResponse({
        messages: [{ role: "user", content: "Explain Big-O notation" }],
        mode: "beginner",
      });

      assert.strictEqual(out, "Secure header response");
      assert.strictEqual(capturedUrl.includes("super_secret_gemini_key"), false);
      assert.strictEqual(capturedUrl.includes("?key="), false);
      assert.strictEqual(capturedHeaders["x-goog-api-key"], "super_secret_gemini_key");
      assert.strictEqual(hasAbortSignal, true);
    });

    await runTest("20. GeminiProvider bounds total retry attempts across primary + fallback on persistent 429", async () => {
      clearAllKeys();
      process.env.GEMINI_API_KEY = "mock_gemini_key_123";

      let callCount = 0;
      const origSetTimeout = global.setTimeout;
      (global as any).setTimeout = (fn: (...args: any[]) => void, ms?: number, ...args: any[]) => {
        // Keep AbortController timeouts intact; speed up retry sleep
        const adjusted = typeof ms === "number" && (ms === 1500 || ms === 3000) ? 1 : ms;
        return origSetTimeout(fn, adjusted, ...args);
      };

      try {
        global.fetch = (async () => {
          callCount++;
          return new Response("Rate limit exceeded", { status: 429 });
        }) as any;

        const provider = new GeminiProvider("thinking");
        await assert.rejects(
          () =>
            provider.generateTutorResponse({
              messages: [{ role: "user", content: "Prove P != NP" }],
              mode: "advanced",
            }),
          (err: any) => err instanceof AIProviderError && err.code === "API_REQUEST_FAILED"
        );

        assert.strictEqual(callCount, 4, `Expected bounded 4 total fetch attempts across primary + fallback, got ${callCount}`);
      } finally {
        global.setTimeout = origSetTimeout;
      }
    });
  } finally {
    restoreEnv();
  }

  console.log("\n==================================================");
  console.log(`AI PROVIDER TEST SUMMARY: ${passedTests} PASSED, ${failedTests} FAILED`);
  console.log("==================================================");

  if (failedTests > 0) {
    process.exit(1);
  }
}

runAllTests().catch((err) => {
  console.error("Fatal test runner error:", err);
  process.exit(1);
});
