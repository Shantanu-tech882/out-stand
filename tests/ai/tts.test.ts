/**
 * tests/ai/tts.test.ts
 *
 * Standalone unit tests for AI Tutor "Listen" narration:
 * 1. formatTextForSpeech(): strips Markdown, [[ATTACHMENTS:...]], <student_attachment>,
 *    URLs, fenced code blocks, tables, and LaTeX symbols; never prepends "Read this aloud:";
 *    truncates cleanly at sentence boundaries.
 * 2. wrapPcmAsWav(): passes existing RIFF WAV bytes through unchanged and wraps raw
 *    24 kHz 16-bit mono PCM bytes in a valid 44-byte RIFF/WAVE header.
 * 3. synthesizeGeminiSpeech(): calls v1beta, uses x-goog-api-key header (never query param),
 *    falls back from gemini-3.8-flash-lite-tts to gemini-3.8-flash-tts on 404/410,
 *    retries once with { voiceConfig: { voice } } when prebuiltVoiceConfig is rejected,
 *    and redacts API keys on error responses.
 * 4. next.config.mjs CSP media-src permits 'self' blob:.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { formatTextForSpeech } from "../../lib/ai/tts-sanitizer";
import {
  DEFAULT_GEMINI_TTS_MODEL,
  FALLBACK_GEMINI_TTS_MODEL,
  GeminiTtsError,
  synthesizeGeminiSpeech,
  wrapPcmAsWav,
} from "../../lib/ai/gemini-tts";

const originalEnv = { ...process.env };
const originalFetch = global.fetch;
const FAKE_GEMINI_KEY = "AIzaSyFakeTtsKeyShouldNeverLeak987654321";

let passed = 0;
let failed = 0;

async function runTest(name: string, fn: () => void | Promise<void>) {
  delete process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_TTS_MODEL;
  delete process.env.GEMINI_TTS_VOICE;
  delete process.env.GEMINI_TTS_TIMEOUT_MS;
  try {
    await fn();
    console.log(`  PASS: ${name}`);
    passed++;
  } catch (err) {
    console.error(`  FAIL: ${name}`);
    console.error(err);
    failed++;
  } finally {
    process.env = { ...originalEnv };
    global.fetch = originalFetch;
  }
}

async function runAll() {
  console.log("==================================================");
  console.log("RUNNING GEMINI TTS & SPEECH SANITIZER UNIT TESTS");
  console.log("==================================================\n");

  await runTest("1. formatTextForSpeech strips Markdown, markers, code, tables, URLs, and LaTeX cleanly", () => {
    const raw = [
      '[[ATTACHMENTS:[{"name":"notes.pdf","mimeType":"application/pdf","kind":"pdf"}]]]',
      '<student_attachment filename="doc.docx" type="text/plain">secret text</student_attachment>',
      "### Quadratic Formula",
      "For **ax^2 + bx + c = 0**, see [Khan Academy](https://khanacademy.org/math) or https://example.com/extra.",
      "$$x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}$$",
      "```js\nconsole.log('hello');\n```",
      "| Term | Meaning | Example |",
      "| --- | --- | --- |",
      "| Velocity | Speed + dir | 5 m/s |",
      "| Mass | Inertia | 2 kg |",
      "Note that $v \\leq c$ and `F = ma` ⇒ $a = F / m$.",
    ].join("\n");

    const res = formatTextForSpeech(raw);
    assert.equal(res.truncated, false);
    assert.equal(res.text.includes("[[ATTACHMENTS"), false);
    assert.equal(res.text.includes("secret text"), false);
    assert.equal(res.text.includes("https://"), false);
    assert.equal(res.text.includes("```"), false);
    assert.equal(res.text.includes("**"), false);
    assert.equal(res.text.includes("$$"), false);
    assert.equal(res.text.includes("\\frac"), false);
    assert.equal(res.text.toLowerCase().startsWith("read this aloud"), false);
    assert.ok(res.text.includes("Quadratic Formula"));
    assert.ok(res.text.includes("Khan Academy"));
    assert.ok(res.text.includes("See the code example on screen."));
    assert.ok(res.text.includes("See the comparison table on screen."));
    assert.ok(res.text.includes("square root of"));
    assert.ok(res.text.includes("over"));
    assert.ok(res.text.includes("less than or equal to"));
    assert.ok(res.text.includes("F = ma"));
  });

  await runTest("2. formatTextForSpeech truncates cleanly at sentence boundaries", () => {
    const sentence = "Newton's second law states that force equals mass times acceleration. ";
    const longText = sentence.repeat(100);
    const res = formatTextForSpeech(longText, 500);
    assert.equal(res.truncated, true);
    assert.ok(res.text.length <= 500);
    assert.ok(res.text.includes("read on screen for the rest."));
  });

  await runTest("3. wrapPcmAsWav passes RIFF WAV unchanged and wraps raw 24 kHz PCM in 44-byte header", () => {
    const existingWav = Buffer.concat([
      Buffer.from("RIFF", "ascii"),
      Buffer.from([0x24, 0x00, 0x00, 0x00]),
      Buffer.from("WAVE", "ascii"),
      Buffer.alloc(32, 0x01),
    ]);
    const passedThrough = wrapPcmAsWav(existingWav);
    assert.equal(passedThrough, existingWav);

    const rawPcm = Buffer.alloc(4800, 0x02); // 0.1s of 24kHz 16-bit mono PCM
    const wrapped = wrapPcmAsWav(rawPcm);
    assert.equal(wrapped.length, 44 + rawPcm.length);
    assert.equal(wrapped.subarray(0, 4).toString("ascii"), "RIFF");
    assert.equal(wrapped.readUInt32LE(4), 36 + rawPcm.length);
    assert.equal(wrapped.subarray(8, 12).toString("ascii"), "WAVE");
    assert.equal(wrapped.subarray(12, 16).toString("ascii"), "fmt ");
    assert.equal(wrapped.readUInt16LE(20), 1); // PCM format
    assert.equal(wrapped.readUInt16LE(22), 1); // mono
    assert.equal(wrapped.readUInt32LE(24), 24000); // sampleRate
    assert.equal(wrapped.readUInt16LE(34), 16); // bitsPerSample
    assert.equal(wrapped.subarray(36, 40).toString("ascii"), "data");
    assert.equal(wrapped.readUInt32LE(40), rawPcm.length);
  });

  await runTest("4. synthesizeGeminiSpeech uses v1beta, header key, and returns WAV audio", async () => {
    process.env.GEMINI_API_KEY = FAKE_GEMINI_KEY;
    const samplePcm = Buffer.alloc(64, 0x05);
    let capturedUrl = "";
    let capturedHeaders: Record<string, string> = {};
    let capturedBody: any = null;

    global.fetch = (async (url: any, init: any) => {
      capturedUrl = String(url);
      capturedHeaders = init?.headers || {};
      capturedBody = JSON.parse(init.body);
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    inlineData: {
                      mimeType: "audio/L16;rate=24000",
                      data: samplePcm.toString("base64"),
                    },
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }) as typeof fetch;

    const result = await synthesizeGeminiSpeech({ text: "Hello student." });
    assert.ok(capturedUrl.includes(`/v1beta/models/${DEFAULT_GEMINI_TTS_MODEL}:generateContent`));
    assert.equal(capturedUrl.includes(FAKE_GEMINI_KEY), false);
    assert.equal(capturedUrl.includes("?key="), false);
    assert.equal(capturedHeaders["x-goog-api-key"], FAKE_GEMINI_KEY);
    assert.deepEqual(capturedBody.generationConfig.responseModalities, ["AUDIO"]);
    assert.deepEqual(capturedBody.generationConfig.speechConfig.voiceConfig, {
      prebuiltVoiceConfig: { voiceName: "Kore" },
    });
    assert.equal(result.mimeType, "audio/wav");
    assert.equal(result.wavBytes.subarray(0, 4).toString("ascii"), "RIFF");
    assert.equal(result.wavBytes.length, 44 + samplePcm.length);
  });

  await runTest("5. synthesizeGeminiSpeech falls back to gemini-3.8-flash-tts on 404/410", async () => {
    process.env.GEMINI_API_KEY = FAKE_GEMINI_KEY;
    const validWav = Buffer.concat([Buffer.from("RIFF", "ascii"), Buffer.alloc(40, 0x03)]);
    const urls: string[] = [];

    global.fetch = (async (url: any) => {
      urls.push(String(url));
      if (String(url).includes(DEFAULT_GEMINI_TTS_MODEL)) {
        return new Response("Not found", { status: 404 });
      }
      return new Response(
        JSON.stringify({
          candidates: [
            { content: { parts: [{ inlineData: { mimeType: "audio/wav", data: validWav.toString("base64") } }] } },
          ],
        }),
        { status: 200 }
      );
    }) as typeof fetch;

    const result = await synthesizeGeminiSpeech({ text: "Fallback test." });
    assert.equal(urls.length, 2);
    assert.ok(urls[0].includes(DEFAULT_GEMINI_TTS_MODEL));
    assert.ok(urls[1].includes(FALLBACK_GEMINI_TTS_MODEL));
    assert.equal(result.model, FALLBACK_GEMINI_TTS_MODEL);
    assert.equal(result.wavBytes.length, validWav.length);
  });

  await runTest("6. synthesizeGeminiSpeech retries with { voiceConfig: { voice } } on prebuiltVoiceConfig 400", async () => {
    process.env.GEMINI_API_KEY = FAKE_GEMINI_KEY;
    const validWav = Buffer.concat([Buffer.from("RIFF", "ascii"), Buffer.alloc(40, 0x07)]);
    const voiceConfigs: any[] = [];

    global.fetch = (async (_url: any, init: any) => {
      const body = JSON.parse(init.body);
      voiceConfigs.push(body.generationConfig.speechConfig.voiceConfig);
      if (voiceConfigs.length === 1) {
        return new Response(
          JSON.stringify({ error: { message: "Unknown name 'prebuiltVoiceConfig'" } }),
          { status: 400 }
        );
      }
      return new Response(
        JSON.stringify({
          candidates: [
            { content: { parts: [{ inlineData: { mimeType: "audio/wav", data: validWav.toString("base64") } }] } },
          ],
        }),
        { status: 200 }
      );
    }) as typeof fetch;

    const result = await synthesizeGeminiSpeech({ text: "Schema fallback test.", voice: "Aoede" });
    assert.equal(voiceConfigs.length, 2);
    assert.deepEqual(voiceConfigs[0], { prebuiltVoiceConfig: { voiceName: "Aoede" } });
    assert.deepEqual(voiceConfigs[1], { voice: "Aoede" });
    assert.equal(result.voice, "Aoede");
  });

  await runTest("7. synthesizeGeminiSpeech redacts API key on upstream errors and fails closed when missing", async () => {
    await assert.rejects(
      () => synthesizeGeminiSpeech({ text: "No key test" }),
      (err: unknown) => err instanceof GeminiTtsError && err.status === 503
    );

    process.env.GEMINI_API_KEY = FAKE_GEMINI_KEY;
    global.fetch = (async () =>
      new Response(`Upstream failure referencing ${FAKE_GEMINI_KEY}`, { status: 500 })) as typeof fetch;

    await assert.rejects(
      () => synthesizeGeminiSpeech({ text: "Error redaction test" }),
      (err: unknown) =>
        err instanceof GeminiTtsError &&
        err.status === 503 &&
        err.message.includes(FAKE_GEMINI_KEY) === false
    );
  });

  await runTest("8. next.config.mjs CSP explicitly allows media-src 'self' blob:", () => {
    const nextCfg = fs.readFileSync(path.resolve("next.config.mjs"), "utf8");
    assert.ok(nextCfg.includes("media-src 'self' blob:"));
  });

  console.log("\n==================================================");
  console.log(`GEMINI TTS TEST SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log("==================================================");
  if (failed > 0) process.exit(1);
}

runAll().catch((err) => {
  console.error("Fatal test runner error:", err);
  process.exit(1);
});
