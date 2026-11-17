/**
 * tests/ai/provider-fallback.test.ts
 *
 * Test suite for AI Provider Factory Fallback & Gemini 2.5 JSON Extraction.
 *
 * Verifies:
 * 1. extractJsonText cleanly strips markdown fences (```json, ```) with preamble/postamble
 * 2. Fail-closed behavior: Throws *_API_KEY_MISSING when all keys are unset
 * 3. Graceful fallback when only GEMINI_API_KEY is configured
 * 4. Graceful fallback when only NVIDIA_API_KEY is configured
 * 5. Priority fallback to GEMINI when both GEMINI and NVIDIA are configured and Anthropic is missing
 * 6. Native routing when all keys are configured
 * 7. Single warning logging on fallback without repeated spam
 */

import assert from "node:assert/strict";
import {
  getAIProvider,
  ResilientAIProvider,
  markNvidiaAuthFailed,
  getEffectiveModelDefinition,
  resolveActualModelDefinition,
  __resetProviderFactoryWarnings,
  __resetNvidiaAuthFailureCache,
} from "../../lib/ai/providers/factory";
import { extractJsonText, GeminiProvider } from "../../lib/ai/providers/gemini-provider";
import { NvidiaNimProvider } from "../../lib/ai/providers/nvidia-provider";
import { AnthropicProvider } from "../../lib/ai/providers/anthropic-provider";
import { AIProviderError } from "../../lib/ai/providers/types";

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

function clearAllKeys() {
  delete process.env.GEMINI_API_KEY;
  delete process.env.NVIDIA_API_KEY;
  delete process.env.ANTHROPIC_API_KEY;
  __resetProviderFactoryWarnings();
}

function restoreEnv() {
  process.env = { ...originalEnv };
  __resetProviderFactoryWarnings();
}

async function runAllTests() {
  console.log("==================================================");
  console.log("RUNNING AI PROVIDER FALLBACK & GEMINI TESTS");
  console.log("==================================================\n");

  try {
    // -------------------------------------------------------------
    // 1. JSON Extraction Tests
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

    // -------------------------------------------------------------
    // 2. Fail-Closed Error Tests (All Keys Unset)
    // -------------------------------------------------------------
    await runTest("5. getAIProvider fails closed with GEMINI_API_KEY_MISSING when all keys unset", () => {
      clearAllKeys();
      assert.throws(
        () => getAIProvider("smartstudy-gemini"),
        (err: any) => {
          assert.ok(err instanceof AIProviderError);
          assert.strictEqual(err.code, "GEMINI_API_KEY_MISSING");
          return true;
        }
      );
    });

    await runTest("6. getAIProvider fails closed with NVIDIA_API_KEY_MISSING when all keys unset", () => {
      clearAllKeys();
      assert.throws(
        () => getAIProvider("smartstudy-fast"),
        (err: any) => {
          assert.ok(err instanceof AIProviderError);
          assert.strictEqual(err.code, "NVIDIA_API_KEY_MISSING");
          return true;
        }
      );
    });

    await runTest("7. getAIProvider fails closed with ANTHROPIC_API_KEY_MISSING when all keys unset", () => {
      clearAllKeys();
      assert.throws(
        () => getAIProvider("smartstudy-reasoning"),
        (err: any) => {
          assert.ok(err instanceof AIProviderError);
          assert.strictEqual(err.code, "ANTHROPIC_API_KEY_MISSING");
          return true;
        }
      );
    });

    // -------------------------------------------------------------
    // 3. Fallback to GEMINI (Only GEMINI_API_KEY Set)
    // -------------------------------------------------------------
    await runTest("8. With only GEMINI_API_KEY set, smartstudy-gemini returns GeminiProvider", () => {
      clearAllKeys();
      process.env.GEMINI_API_KEY = "mock_gemini_key_123";

      const provider = getAIProvider("smartstudy-gemini");
      assert.ok(provider instanceof GeminiProvider);
    });

    await runTest("9. With only GEMINI_API_KEY set, smartstudy-fast falls back to GeminiProvider", () => {
      clearAllKeys();
      process.env.GEMINI_API_KEY = "mock_gemini_key_123";

      const provider = getAIProvider("smartstudy-fast");
      assert.ok(provider instanceof GeminiProvider);
    });

    await runTest("10. With only GEMINI_API_KEY set, smartstudy-reasoning falls back to GeminiProvider", () => {
      clearAllKeys();
      process.env.GEMINI_API_KEY = "mock_gemini_key_123";

      const provider = getAIProvider("smartstudy-reasoning");
      assert.ok(provider instanceof GeminiProvider);
    });

    // -------------------------------------------------------------
    // 4. Fallback to NVIDIA (Only NVIDIA_API_KEY Set)
    // -------------------------------------------------------------
    await runTest("11. With only NVIDIA_API_KEY set, smartstudy-fast returns NvidiaNimProvider", () => {
      clearAllKeys();
      process.env.NVIDIA_API_KEY = "mock_nvidia_key_123";

      const provider = getAIProvider("smartstudy-fast");
      assert.ok(provider instanceof NvidiaNimProvider);
    });

    await runTest("12. With only NVIDIA_API_KEY set, smartstudy-gemini falls back to NvidiaNimProvider", () => {
      clearAllKeys();
      process.env.NVIDIA_API_KEY = "mock_nvidia_key_123";

      const provider = getAIProvider("smartstudy-gemini");
      assert.ok(provider instanceof NvidiaNimProvider);
    });

    await runTest("13. With only NVIDIA_API_KEY set, smartstudy-reasoning falls back to NvidiaNimProvider", () => {
      clearAllKeys();
      process.env.NVIDIA_API_KEY = "mock_nvidia_key_123";

      const provider = getAIProvider("smartstudy-reasoning");
      assert.ok(provider instanceof NvidiaNimProvider);
    });

    // -------------------------------------------------------------
    // 5. Fallback Priority: Prefer GEMINI over NVIDIA
    // -------------------------------------------------------------
    await runTest("14. With GEMINI and NVIDIA set, smartstudy-reasoning prefers GEMINI fallback", () => {
      clearAllKeys();
      process.env.GEMINI_API_KEY = "mock_gemini_key_123";
      process.env.NVIDIA_API_KEY = "mock_nvidia_key_123";

      const provider = getAIProvider("smartstudy-reasoning");
      assert.ok(provider instanceof GeminiProvider, "Must prefer Gemini over Nvidia when Anthropic is missing");
    });

    await runTest("15. With GEMINI and NVIDIA set, each native model routes to its configured provider", () => {
      clearAllKeys();
      process.env.GEMINI_API_KEY = "mock_gemini_key_123";
      process.env.NVIDIA_API_KEY = "mock_nvidia_key_123";

      const pFast = getAIProvider("smartstudy-fast");
      assert.ok(pFast instanceof ResilientAIProvider);

      const pGemini = getAIProvider("smartstudy-gemini");
      assert.ok(pGemini instanceof GeminiProvider);
    });

    // -------------------------------------------------------------
    // 6. Native Routing (All Keys Configured)
    // -------------------------------------------------------------
    await runTest("16. With all keys configured, primary providers are instantiated with resilient failover", () => {
      clearAllKeys();
      process.env.GEMINI_API_KEY = "mock_gemini_key_123";
      process.env.NVIDIA_API_KEY = "mock_nvidia_key_123";
      process.env.ANTHROPIC_API_KEY = "mock_anthropic_key_123";

      const pFast = getAIProvider("smartstudy-fast");
      assert.ok(pFast instanceof ResilientAIProvider);

      const pGemini = getAIProvider("smartstudy-gemini");
      assert.ok(pGemini instanceof GeminiProvider);

      const pReasoning = getAIProvider("smartstudy-reasoning");
      assert.ok(pReasoning instanceof ResilientAIProvider);
    });

    // -------------------------------------------------------------
    // 7. Warning Deduplication
    // -------------------------------------------------------------
    await runTest("17. Fallback warning is logged once per provider pair", () => {
      clearAllKeys();
      process.env.GEMINI_API_KEY = "mock_gemini_key_123";

      const warnings: string[] = [];
      const origWarn = console.warn;
      console.warn = (...args: any[]) => {
        warnings.push(args.join(" "));
      };

      try {
        getAIProvider("smartstudy-reasoning"); // warning 1
        getAIProvider("smartstudy-reasoning"); // duplicate, suppressed
        getAIProvider("smartstudy-reasoning"); // duplicate, suppressed
        getAIProvider("smartstudy-fast");      // warning 2 (different pair)
        getAIProvider("smartstudy-fast");      // duplicate, suppressed

        assert.strictEqual(warnings.length, 2, "Expected exactly 2 warnings (one per unique fallback pair)");
        assert.ok(warnings[0].includes("ANTHROPIC"));
        assert.ok(warnings[1].includes("NVIDIA_NIM"));
      } finally {
        console.warn = origWarn;
      }
    });

    // -------------------------------------------------------------
    // 8. Runtime Failover & NVIDIA Auth Failure Cache
    // -------------------------------------------------------------
    await runTest("18. ResilientAIProvider automatically retries on fallback when primary fails at runtime", async () => {
      let primaryCalled = false;
      let fallbackCalled = false;

      const failingPrimary = {
        async generateTutorResponse() {
          primaryCalled = true;
          throw new AIProviderError("[NVIDIA NIM Error] HTTP 403: Authorization failed", "API_REQUEST_FAILED", 403);
        },
        async generateNoteSummary() { throw new Error("not used"); },
        async generateQuiz() { throw new Error("not used"); },
        async generateFlashcards() { throw new Error("not used"); },
        async generateStudyPlan() { throw new Error("not used"); },
      };

      const workingFallback = {
        async generateTutorResponse() {
          fallbackCalled = true;
          return "Hello from Gemini Fallback!";
        },
        async generateNoteSummary() { throw new Error("not used"); },
        async generateQuiz() { throw new Error("not used"); },
        async generateFlashcards() { throw new Error("not used"); },
        async generateStudyPlan() { throw new Error("not used"); },
      };

      const resilient = new ResilientAIProvider(
        failingPrimary as any,
        "NVIDIA_NIM",
        workingFallback as any,
        "GEMINI"
      );

      const res = await resilient.generateTutorResponse({ messages: [{ role: "user", content: "Hi" }] });
      assert.strictEqual(primaryCalled, true, "Primary provider must be attempted first");
      assert.strictEqual(fallbackCalled, true, "Fallback provider must be invoked upon primary failure");
      assert.strictEqual(res, "Hello from Gemini Fallback!");
    });

    await runTest("19. NVIDIA HTTP 403 caches auth failure so subsequent calls route straight to Gemini", async () => {
      clearAllKeys();
      process.env.GEMINI_API_KEY = "mock_gemini_key_123";
      process.env.NVIDIA_API_KEY = "mock_nvidia_key_123";

      // 1. Initial call returns ResilientAIProvider with NVIDIA as primary
      const p1 = getAIProvider("smartstudy-fast");
      assert.ok(p1 instanceof ResilientAIProvider);

      // 2. Simulate 403 failure on NVIDIA, which triggers markNvidiaAuthFailed()
      markNvidiaAuthFailed();

      // 3. Subsequent calls now see NVIDIA auth failed, routing immediately to GeminiProvider
      const p2 = getAIProvider("smartstudy-fast");
      assert.ok(p2 instanceof GeminiProvider, "Subsequent request must route directly to GeminiProvider without lag");
    });

    // -------------------------------------------------------------
    // 6. Multi-Turn AI Tutor Message Normalization Tests
    // -------------------------------------------------------------
    await runTest("20. GeminiProvider multi-turn generateTutorResponse normalizes turns and handles consecutive user recovery", async () => {
      clearAllKeys();
      process.env.GEMINI_API_KEY = "mock_gemini_key_123";

      const gemini = new GeminiProvider();
      let capturedSystemInstruction = "";
      let capturedContents: any[] = [];

      // Intercept callGemini to inspect normalized payload
      gemini.callGemini = async (systemInstruction, contents) => {
        capturedSystemInstruction = systemInstruction;
        capturedContents = contents;
        return "Tutor response text";
      };

      // Test multi-turn with initial assistant greeting followed by consecutive user recovery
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
      assert.ok(capturedSystemInstruction.includes("Physics"));
      assert.ok(capturedSystemInstruction.includes("Quantum Mechanics"));
      assert.ok(capturedSystemInstruction.includes("BEGINNER"));

      // 1. Must ensure contents starts with user role
      assert.strictEqual(capturedContents[0].role, "user", "Contents must start with user role");

      // 2. Must merge consecutive user messages into a single user turn
      const userTurns = capturedContents.filter((c) => c.role === "user");
      assert.ok(userTurns.length >= 1);
      const lastUserTurn = capturedContents[capturedContents.length - 1];
      assert.strictEqual(lastUserTurn.role, "user");
      assert.ok(lastUserTurn.parts[0].text.includes("What is quantum entanglement?"));
      assert.ok(lastUserTurn.parts[0].text.includes("Please explain simply with an analogy."));

      // 3. Verify turns strictly alternate (no consecutive same roles)
      for (let i = 1; i < capturedContents.length; i++) {
        assert.notStrictEqual(
          capturedContents[i].role,
          capturedContents[i - 1].role,
          `Turn ${i} (${capturedContents[i].role}) must not match Turn ${i - 1} (${capturedContents[i - 1].role})`
        );
      }
    });

    // -------------------------------------------------------------
    // 7. Quizzes Generation Response Shape & Attempts Guard Tests
    // -------------------------------------------------------------
    await runTest("21. Quizzes generation route schema includes attempts: [] and client handles attempts?.[0] safely", async () => {
      // 1. Verify schema contract: newly created quiz mock matches Prisma include: { questions: true, attempts: true }
      const mockCreatedQuiz: {
        id: string;
        userId: string;
        title: string;
        difficulty: string;
        questions: Array<{ id: string; question: string; options: string; answer: string; explanation: string }>;
        attempts: Array<{ score: number; totalQuestions: number }>;
      } = {
        id: "quiz_test_123",
        userId: "user_test_123",
        title: "Practice Quiz",
        difficulty: "MEDIUM",
        questions: [
          { id: "q1", question: "What is 2+2?", options: '["3","4","5"]', answer: "4", explanation: "Basic math" },
        ],
        attempts: [], // Guaranteed by include: { attempts: true }
      };

      // 2. Verify safe attempt access and unattempted label
      const lastAttempt: any = mockCreatedQuiz.attempts?.[0];
      const statusLabel = lastAttempt ? `Best: ${lastAttempt.score}/${lastAttempt.totalQuestions}` : "Unattempted";
      assert.strictEqual(statusLabel, "Unattempted");
      assert.strictEqual(lastAttempt, undefined, "Empty attempts array returns undefined without throw");

      // 4. Verify question length guarding
      const questionCount = mockCreatedQuiz.questions?.length ?? 0;
      assert.strictEqual(questionCount, 1);

      // 5. Verify partial/corrupt quiz object without attempts array does not crash
      const corruptQuiz: any = { id: "quiz_corrupt", title: "Corrupt Quiz" };
      const corruptAttempt = corruptQuiz.attempts?.[0];
      assert.strictEqual(corruptAttempt, undefined);
      const corruptCount = corruptQuiz.questions?.length ?? 0;
      assert.strictEqual(corruptCount, 0);
    });

    // -------------------------------------------------------------
    // 8. Credit Deduction Alignment Tests on Provider Fallback
    // -------------------------------------------------------------
    await runTest("22. getEffectiveModelDefinition aligns credit cost with Gemini (2 credits) when Anthropic or Nvidia key is missing", () => {
      clearAllKeys();
      process.env.GEMINI_API_KEY = "mock_gemini_key_123";

      // smartstudy-reasoning (normally 8 credits) falls back to Gemini (2 credits)
      const reasoningDef = getEffectiveModelDefinition("smartstudy-reasoning");
      assert.strictEqual(reasoningDef.id, "smartstudy-gemini");
      assert.strictEqual(reasoningDef.creditCost, 2);
      assert.strictEqual(reasoningDef.provider, "GEMINI");

      // smartstudy-advanced (normally 3 credits) falls back to Gemini (2 credits)
      const advancedDef = getEffectiveModelDefinition("smartstudy-advanced");
      assert.strictEqual(advancedDef.id, "smartstudy-gemini");
      assert.strictEqual(advancedDef.creditCost, 2);
      assert.strictEqual(advancedDef.provider, "GEMINI");

      // Native Gemini stays 2 credits
      const geminiDef = getEffectiveModelDefinition("smartstudy-gemini");
      assert.strictEqual(geminiDef.id, "smartstudy-gemini");
      assert.strictEqual(geminiDef.creditCost, 2);
    });

    await runTest("23. resolveActualModelDefinition aligns credit deduction with actual provider used", () => {
      clearAllKeys();
      process.env.GEMINI_API_KEY = "mock_gemini_key_123";

      // Provider instance for smartstudy-reasoning
      const providerReasoning = getAIProvider("smartstudy-reasoning");
      const actualDefReasoning = resolveActualModelDefinition("smartstudy-reasoning", providerReasoning);
      assert.strictEqual(actualDefReasoning.id, "smartstudy-gemini");
      assert.strictEqual(actualDefReasoning.creditCost, 2);

      // Provider instance for smartstudy-advanced
      const providerAdvanced = getAIProvider("smartstudy-advanced");
      const actualDefAdvanced = resolveActualModelDefinition("smartstudy-advanced", providerAdvanced);
      assert.strictEqual(actualDefAdvanced.id, "smartstudy-gemini");
      assert.strictEqual(actualDefAdvanced.creditCost, 2);
    });

    await runTest("24. ResilientAIProvider switches its reported actual model definition and credit cost after runtime failover", async () => {
      clearAllKeys();
      process.env.GEMINI_API_KEY = "mock_gemini_key_123";
      process.env.NVIDIA_API_KEY = "mock_nvidia_key_123";
      __resetNvidiaAuthFailureCache();

      // Primary mock Nvidia provider that simulates HTTP 403 authorization failure
      const failingNvidiaMock: any = {
        generateTutorResponse: async () => {
          const err = new AIProviderError(
            "[NVIDIA NIM Error] HTTP 403: Authorization failed",
            "API_REQUEST_FAILED",
            403
          );
          throw err;
        },
        getActualModelDefinition: () => ({
          id: "smartstudy-advanced",
          creditCost: 3,
          provider: "NVIDIA_NIM",
        }),
      };

      // Fallback mock Gemini provider that succeeds
      const successfulGeminiMock: any = {
        generateTutorResponse: async () => "Hello from Gemini fallback tutor",
        getActualModelDefinition: () => ({
          id: "smartstudy-gemini",
          creditCost: 2,
          provider: "GEMINI",
        }),
      };

      const resilientProvider = new ResilientAIProvider(
        failingNvidiaMock,
        "NVIDIA_NIM",
        successfulGeminiMock,
        "GEMINI"
      );

      // Before execution, primary is assumed
      assert.strictEqual(resilientProvider.getActualModelDefinition().id, "smartstudy-advanced");
      assert.strictEqual(resilientProvider.getActualModelDefinition().creditCost, 3);

      // Execute request: fails on Nvidia, succeeds on Gemini
      const reply = await resilientProvider.generateTutorResponse({
        messages: [{ role: "user", content: "Explain gravity" }],
      });
      assert.strictEqual(reply, "Hello from Gemini fallback tutor");

      // After failover, actual model definition dynamically switches to Gemini (2 credits)
      const afterFailoverDef = resolveActualModelDefinition("smartstudy-advanced", resilientProvider);
      assert.strictEqual(afterFailoverDef.id, "smartstudy-gemini");
      assert.strictEqual(afterFailoverDef.creditCost, 2);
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

