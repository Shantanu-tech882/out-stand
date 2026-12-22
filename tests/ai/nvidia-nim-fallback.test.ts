/**
 * tests/ai/nvidia-nim-fallback.test.ts
 *
 * Standalone unit tests for automatic Gemini -> NVIDIA NIM failover,
 * thinking-tag / markdown fence sanitization, JSON-mode retry, timeout safety,
 * multimodal skip guard, streaming SSE helper, and zero secret leakage.
 * Uses mocked fetch exclusively (zero live network calls).
 */

import assert from "node:assert/strict";
import {
  DEFAULT_NVIDIA_NIM_BASE_URL,
  DEFAULT_NVIDIA_NIM_MODEL,
  DEFAULT_NVIDIA_NIM_TIMEOUT_MS,
  callNvidiaNimChatCompletion,
  getNvidiaNimConfig,
  hasBinaryOrMultimodalParts,
  isRetryableGeminiFailure,
  sanitizeJsonOutput,
  streamNvidiaNimChatCompletion,
  stripThinkingBlocks,
} from "../../lib/ai/nvidia-nim";
import {
  ResilientAIProvider,
  __resetProviderFactoryWarnings,
  getAIProvider,
} from "../../lib/ai/providers/factory";
import { GeminiProvider } from "../../lib/ai/providers/gemini-provider";
import { NvidiaNimProvider } from "../../lib/ai/providers/nvidia-provider";
import { AIProviderError } from "../../lib/ai/providers/types";

let passedTests = 0;
let failedTests = 0;

const originalEnv = { ...process.env };
const originalFetch = global.fetch;
const originalSetTimeout = global.setTimeout;
const originalInfo = console.info;
const originalWarn = console.warn;
const originalError = console.error;

const FAKE_NIM_KEY = "nvapi-secret-test-key-should-never-leak-999";
const FAKE_GEMINI_KEY = "AIzaSyFakeGeminiKeyForFallbackUnitTests123";

function resetEnv() {
  delete process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_TIMEOUT_MS;
  delete process.env.NVIDIA_NIM_API_KEY;
  delete process.env.NVIDIA_API_KEY;
  delete process.env.NVIDIA_NIM_BASE_URL;
  delete process.env.NVIDIA_NIM_MODEL;
  delete process.env.NVIDIA_NIM_TIMEOUT_MS;
  delete process.env.ANTHROPIC_API_KEY;
  delete process.env.AI_THINKING_PROVIDER;
  __resetProviderFactoryWarnings();
}

function fastRetryTimers() {
  (global as any).setTimeout = (fn: (...args: any[]) => void, ms?: number, ...args: any[]) => {
    const adjusted = typeof ms === "number" && (ms === 1500 || ms === 3000) ? 1 : ms;
    return originalSetTimeout(fn, adjusted, ...args);
  };
}

async function runTest(name: string, fn: () => void | Promise<void>) {
  resetEnv();
  global.setTimeout = originalSetTimeout;
  const capturedLogs: string[] = [];
  console.info = (...args: any[]) => capturedLogs.push(args.map((a) => (typeof a === "string" ? a : JSON.stringify(a))).join(" "));
  console.warn = (...args: any[]) => capturedLogs.push(args.map((a) => (typeof a === "string" ? a : JSON.stringify(a))).join(" "));
  console.error = (...args: any[]) => capturedLogs.push(args.map((a) => (typeof a === "string" ? a : JSON.stringify(a))).join(" "));

  try {
    await fn();
    for (const line of capturedLogs) {
      assert.equal(line.includes(FAKE_NIM_KEY), false, `Log leaked NVIDIA NIM API key: ${line}`);
      assert.equal(line.includes(FAKE_GEMINI_KEY), false, `Log leaked Gemini API key: ${line}`);
    }
    originalInfo(`  PASS: ${name}`);
    passedTests++;
  } catch (err) {
    originalError(`  FAIL: ${name}`);
    originalError(err);
    failedTests++;
  } finally {
    global.fetch = originalFetch;
    global.setTimeout = originalSetTimeout;
    console.info = originalInfo;
    console.warn = originalWarn;
    console.error = originalError;
  }
}

async function runAll() {
  console.log("==================================================");
  console.log("RUNNING NVIDIA NIM AUTOMATIC FALLBACK UNIT TESTS");
  console.log("==================================================\n");

  try {
    await runTest("1. Config defaults and timeout clamping", () => {
      const defaults = getNvidiaNimConfig();
      assert.equal(defaults.baseUrl, DEFAULT_NVIDIA_NIM_BASE_URL);
      assert.equal(defaults.model, DEFAULT_NVIDIA_NIM_MODEL);
      assert.equal(defaults.timeoutMs, DEFAULT_NVIDIA_NIM_TIMEOUT_MS);
      assert.equal(defaults.apiKey, "");

      process.env.NVIDIA_NIM_API_KEY = FAKE_NIM_KEY;
      process.env.NVIDIA_NIM_BASE_URL = "https://custom.nvidia.example/v1///";
      process.env.NVIDIA_NIM_MODEL = "meta/llama-3.1-70b-instruct";
      process.env.NVIDIA_NIM_TIMEOUT_MS = "999999";
      const clampedHigh = getNvidiaNimConfig();
      assert.equal(clampedHigh.baseUrl, "https://custom.nvidia.example/v1");
      assert.equal(clampedHigh.model, "meta/llama-3.1-70b-instruct");
      assert.equal(clampedHigh.timeoutMs, 60_000);

      process.env.NVIDIA_NIM_TIMEOUT_MS = "50";
      assert.equal(getNvidiaNimConfig().timeoutMs, 1_000);
    });

    await runTest("2. Gemini succeeds -> NVIDIA NIM is never called", async () => {
      process.env.GEMINI_API_KEY = FAKE_GEMINI_KEY;
      process.env.NVIDIA_NIM_API_KEY = FAKE_NIM_KEY;

      const calledUrls: string[] = [];
      global.fetch = (async (url: any) => {
        calledUrls.push(String(url));
        return new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: "Primary Gemini answer." }] } }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }) as any;

      const provider = getAIProvider("fast");
      assert.ok(provider instanceof ResilientAIProvider);
      const reply = await provider.generateTutorResponse({
        messages: [{ role: "user", content: "Explain Newton's second law." }],
        mode: "beginner",
      });

      assert.equal(reply, "Primary Gemini answer.");
      assert.equal(provider.getActualProviderName?.(), "GEMINI");
      assert.equal(calledUrls.length, 1);
      assert.ok(calledUrls[0].includes("generativelanguage.googleapis.com"));
      assert.equal(calledUrls.some((u) => u.includes("nvidia.com")), false);
    });

    await runTest("3. Gemini fails with 429 -> falls back transparently to NVIDIA NIM", async () => {
      fastRetryTimers();
      process.env.GEMINI_API_KEY = FAKE_GEMINI_KEY;
      process.env.NVIDIA_NIM_API_KEY = FAKE_NIM_KEY;

      const calls: Array<{ url: string; auth?: string; body: any }> = [];
      global.fetch = (async (url: any, init: any) => {
        calls.push({
          url: String(url),
          auth: init?.headers?.Authorization,
          body: JSON.parse(init.body),
        });
        if (String(url).includes("generativelanguage.googleapis.com")) {
          return new Response("Rate limit exceeded", { status: 429 });
        }
        return new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: "<think>Check the formula carefully.</think>\nForce equals mass times acceleration.",
                },
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }) as any;

      const provider = getAIProvider("advance");
      const reply = await provider.generateTutorResponse({
        messages: [{ role: "user", content: "Explain F = ma" }],
        mode: "intermediate",
      });

      assert.equal(reply, "Force equals mass times acceleration.");
      assert.equal(provider.getActualProviderName?.(), "NVIDIA_NIM");
      assert.equal(provider.getActualModelDefinition?.().id, "advance");
      const nimCall = calls.find((c) => c.url.includes("integrate.api.nvidia.com/v1/chat/completions"));
      assert.ok(nimCall, "Expected fallback call to NVIDIA NIM chat completions endpoint");
      assert.equal(nimCall.auth, `Bearer ${FAKE_NIM_KEY}`);
      assert.equal(nimCall.body.model, DEFAULT_NVIDIA_NIM_MODEL);
      assert.equal(nimCall.body.messages[0].role, "system");
    });

    await runTest("4. Gemini fails with 503 -> falls back transparently for JSON summary", async () => {
      fastRetryTimers();
      process.env.GEMINI_API_KEY = FAKE_GEMINI_KEY;
      process.env.NVIDIA_NIM_API_KEY = FAKE_NIM_KEY;

      let nimRequestBody: any = null;
      global.fetch = (async (url: any, init: any) => {
        if (String(url).includes("generativelanguage.googleapis.com")) {
          return new Response("Service unavailable", { status: 503 });
        }
        nimRequestBody = JSON.parse(init.body);
        return new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content:
                    '<think>Synthesizing key ideas...</think>\n```json\n{"summary":"Concise summary.","keyConcepts":["A","B"],"definitions":[{"term":"Term","definition":"Def"}],"examTips":["Tip 1"]}\n```',
                },
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }) as any;

      const provider = getAIProvider("fast");
      const summary = await provider.generateNoteSummary("Mitosis divides a cell into two identical cells.");

      assert.equal(summary.summary, "Concise summary.");
      assert.deepEqual(summary.keyConcepts, ["A", "B"]);
      assert.deepEqual(summary.examTips, ["Tip 1"]);
      assert.deepEqual(nimRequestBody.response_format, { type: "json_object" });
    });

    await runTest("5. Gemini timeout (AbortError) -> fails over immediately with zero retry stall", async () => {
      process.env.GEMINI_API_KEY = FAKE_GEMINI_KEY;
      process.env.NVIDIA_NIM_API_KEY = FAKE_NIM_KEY;

      let geminiCalls = 0;
      let nimCalls = 0;
      global.fetch = (async (url: any) => {
        if (String(url).includes("generativelanguage.googleapis.com")) {
          geminiCalls++;
          const abortErr = new Error("Gemini API request timed out");
          abortErr.name = "AbortError";
          throw abortErr;
        }
        nimCalls++;
        return new Response(
          JSON.stringify({
            choices: [{ message: { content: "Fast NIM failover reply." } }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }) as any;

      const provider = getAIProvider("fast");
      const reply = await provider.generateTutorResponse({
        messages: [{ role: "user", content: "Define entropy." }],
      });

      assert.equal(reply, "Fast NIM failover reply.");
      assert.equal(geminiCalls, 1, "Timeout should fail over immediately without retry loop");
      assert.equal(nimCalls, 1);
    });

    await runTest("6. Strip <think> blocks (closed & unclosed) and ```json fences", () => {
      assert.equal(
        stripThinkingBlocks("<think>\nInternal step 1\n</think>\nFinal answer."),
        "Final answer."
      );
      assert.equal(
        stripThinkingBlocks("Prefix <think>unclosed reasoning..."),
        "Prefix"
      );
      assert.equal(
        sanitizeJsonOutput('<think>plan</think>\n```json\n{"ok":true}\n```'),
        '{"ok":true}'
      );
    });

    await runTest("7. NIM rejects response_format -> retries once without response_format and succeeds", async () => {
      process.env.NVIDIA_NIM_API_KEY = FAKE_NIM_KEY;

      const bodies: any[] = [];
      global.fetch = (async (_url: any, init: any) => {
        const body = JSON.parse(init.body);
        bodies.push(body);
        if (body.response_format) {
          return new Response(
            JSON.stringify({ error: { message: "response_format json_object is not supported" } }),
            { status: 400 }
          );
        }
        return new Response(
          JSON.stringify({
            choices: [{ message: { content: '```json\n{"cards":[{"front":"Q","back":"A"}]}\n```' } }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }) as any;

      const out = await callNvidiaNimChatCompletion({
        messages: [{ role: "user", content: "Return JSON" }],
        jsonMode: true,
      });

      assert.equal(bodies.length, 2);
      assert.ok(bodies[0].response_format);
      assert.equal(bodies[1].response_format, undefined);
      assert.equal(sanitizeJsonOutput(out), '{"cards":[{"front":"Q","back":"A"}]}');
    });

    await runTest("8. NVIDIA_NIM_API_KEY missing -> skips fallback and surfaces Gemini error", async () => {
      fastRetryTimers();
      process.env.GEMINI_API_KEY = FAKE_GEMINI_KEY;

      const calls: string[] = [];
      global.fetch = (async (url: any) => {
        calls.push(String(url));
        return new Response("Gemini unavailable", { status: 503 });
      }) as any;

      const provider = getAIProvider("fast");
      assert.ok(provider instanceof GeminiProvider);
      await assert.rejects(
        () => provider.generateTutorResponse({ messages: [{ role: "user", content: "Hello" }] }),
        (err: unknown) => err instanceof AIProviderError && err.status === 503
      );
      assert.equal(calls.some((u) => u.includes("nvidia.com")), false);
    });

    await runTest("9. Gemini HTTP 400 / safety rejection does NOT trigger NVIDIA NIM fallback", async () => {
      process.env.GEMINI_API_KEY = FAKE_GEMINI_KEY;
      process.env.NVIDIA_NIM_API_KEY = FAKE_NIM_KEY;

      let nimCalls = 0;
      global.fetch = (async (url: any) => {
        if (String(url).includes("nvidia.com")) {
          nimCalls++;
          return new Response("Should not be called", { status: 200 });
        }
        return new Response("Invalid argument: bad input", { status: 400 });
      }) as any;

      const provider = getAIProvider("fast");
      await assert.rejects(
        () => provider.generateTutorResponse({ messages: [{ role: "user", content: "Bad request" }] }),
        (err: unknown) => err instanceof AIProviderError && err.status === 400
      );
      assert.equal(nimCalls, 0);

      assert.equal(isRetryableGeminiFailure(new Error("Request blocked by safety policy")), false);
      assert.equal(isRetryableGeminiFailure(new AIProviderError("Safety blocked", "API_REQUEST_FAILED", 500)), false);
      assert.equal(isRetryableGeminiFailure(new AIProviderError("Bad input", "API_REQUEST_FAILED", 400)), false);
      assert.equal(isRetryableGeminiFailure(new AIProviderError("Rate limited", "API_REQUEST_FAILED", 429)), true);
      assert.equal(isRetryableGeminiFailure(new AIProviderError("Gateway error", "API_REQUEST_FAILED", 502)), true);
      assert.equal(isRetryableGeminiFailure(new AIProviderError("Timeout", "API_REQUEST_FAILED", 408)), true);
    });

    await runTest("10. Both Gemini and NIM fail (and NIM timeout) -> clean error without key leak", async () => {
      fastRetryTimers();
      process.env.GEMINI_API_KEY = FAKE_GEMINI_KEY;
      process.env.NVIDIA_NIM_API_KEY = FAKE_NIM_KEY;

      global.fetch = (async (url: any) => {
        if (String(url).includes("generativelanguage.googleapis.com")) {
          return new Response("Gemini down", { status: 503 });
        }
        const err = new Error(`Request aborted using key ${FAKE_NIM_KEY}`);
        err.name = "TimeoutError";
        throw err;
      }) as any;

      const provider = getAIProvider("fast");
      await assert.rejects(
        () => provider.generateTutorResponse({ messages: [{ role: "user", content: "Sensitive student prompt" }] }),
        (err: unknown) => {
          assert.ok(err instanceof AIProviderError);
          assert.equal(err.status, 408);
          assert.equal(err.message.includes(FAKE_NIM_KEY), false);
          assert.equal(err.message.includes("Sensitive student prompt"), false);
          return true;
        }
      );
    });

    await runTest("11. Multimodal/binary attachment request skips text-only NIM fallback cleanly", async () => {
      assert.equal(
        hasBinaryOrMultimodalParts({
          messages: [{ role: "user", content: "Explain this diagram", inlineData: { mimeType: "image/png", data: "AAAA" } }],
        }),
        true
      );
      assert.equal(
        hasBinaryOrMultimodalParts({
          messages: [{ role: "user", content: [{ type: "image_url", image_url: { url: "data:image/png;base64,AAA" } }] }],
        }),
        true
      );
      assert.equal(
        hasBinaryOrMultimodalParts({ messages: [{ role: "user", content: "Normal text question" }] }),
        false
      );

      let nimCalled = false;
      const primary = {
        generateTutorResponse: async () => {
          throw new AIProviderError("Gemini temporarily overloaded", "API_REQUEST_FAILED", 503);
        },
      } as any;
      const fallback = {
        generateTutorResponse: async () => {
          nimCalled = true;
          return "should not run";
        },
      } as any;

      const resilient = new ResilientAIProvider(primary, "GEMINI", fallback, "NVIDIA_NIM");
      await assert.rejects(
        () =>
          resilient.generateTutorResponse({
            messages: [
              {
                role: "user",
                content: "Read this PDF",
                inlineData: { mimeType: "application/pdf", data: "JVBERi0=" },
              } as any,
            ],
          }),
        (err: unknown) => err instanceof AIProviderError && err.status === 503
      );
      assert.equal(nimCalled, false);
    });

    await runTest("12. Streaming SSE helper parses chunks, ignores [DONE], and strips <think>", async () => {
      process.env.NVIDIA_NIM_API_KEY = FAKE_NIM_KEY;

      const encoder = new TextEncoder();
      const ssePayload = [
        'data: {"choices":[{"delta":{"content":"<think>hidden "}}]}\n\n',
        'data: {"choices":[{"delta":{"content":"thought</think>Hello "}}]}\n\n',
        'data: {"choices":[{"delta":{"content":"student!"}}]}\n\n',
        "data: [DONE]\n\n",
      ].join("");

      global.fetch = (async () => {
        const stream = new ReadableStream({
          start(controller) {
            controller.enqueue(encoder.encode(ssePayload));
            controller.close();
          },
        });
        return new Response(stream, {
          status: 200,
          headers: { "Content-Type": "text/event-stream" },
        });
      }) as any;

      const chunks: string[] = [];
      for await (const chunk of streamNvidiaNimChatCompletion({
        messages: [{ role: "user", content: "Hi" }],
      })) {
        chunks.push(chunk);
      }
      assert.equal(chunks.join(""), "Hello student!");
    });

    await runTest("13. NvidiaNimProvider throws clean error on HTTP 500 without leaking key", async () => {
      process.env.NVIDIA_NIM_API_KEY = FAKE_NIM_KEY;
      global.fetch = (async () =>
        new Response(`Upstream error with ${FAKE_NIM_KEY}`, { status: 500 })) as any;

      const provider = new NvidiaNimProvider({ modelId: "fast" });
      await assert.rejects(
        () => provider.generateQuiz({ subjectName: "Biology", count: 3 }),
        (err: unknown) => {
          assert.ok(err instanceof AIProviderError);
          assert.equal(err.status, 500);
          assert.equal(err.message.includes(FAKE_NIM_KEY), false);
          return true;
        }
      );
    });
  } finally {
    process.env = { ...originalEnv };
    global.fetch = originalFetch;
    global.setTimeout = originalSetTimeout;
    console.info = originalInfo;
    console.warn = originalWarn;
    console.error = originalError;
    __resetProviderFactoryWarnings();
  }

  console.log("\n==================================================");
  console.log(`NVIDIA NIM FALLBACK SUMMARY: ${passedTests} PASSED, ${failedTests} FAILED`);
  console.log("==================================================");

  if (failedTests > 0) {
    process.exit(1);
  }
}

runAll().catch((err) => {
  console.error("Fatal test runner error:", err);
  process.exit(1);
});
