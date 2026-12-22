/**
 * scripts/generate-landing-audio.mjs
 *
 * One-off local generator for OUT-STAND landing page `#demo` static audio clips.
 * Uses Gemini 3.8 Flash-Lite TTS ("Kore" voice) and downsamples output to compact
 * 16 kHz mono 16-bit PCM WAV in pure Node (no ffmpeg required).
 *
 * Reads GEMINI_API_KEY from `.env.local` (or `.env` / process.env) — never prints
 * or commits secrets.
 *
 * Usage:
 *   node scripts/generate-landing-audio.mjs
 *   node scripts/generate-landing-audio.mjs --skip-existing
 */

import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, "public", "audio", "landing");
const TARGET_SAMPLE_RATE = 16_000;
const PRIMARY_MODEL = "gemini-3.8-flash-lite-tts";
const FALLBACK_MODEL = "gemini-3.8-flash-tts";
const VOICE_NAME = "Kore";
const REQUEST_TIMEOUT_MS = 35_000;
const SKIP_EXISTING = process.argv.includes("--skip-existing");

/**
 * Concise spoken scripts matching the 9 `#demo` cards (`headline` + `summary` +
 * `takeaway`) with math symbols normalized for natural speech.
 */
const DEMO_CLIPS = [
  {
    id: "semaphores-beginner",
    text: "Think of a semaphore like a counter of available keys. When several threads want to use the same buffer at once, a semaphore tracks how many slots or keys are free so threads wait their turn instead of overwriting each other. Only threads holding a permit touch the shared data, which stops overlapping edits.",
  },
  {
    id: "semaphores-intermediate",
    text: "Atomic wait and signal serialize critical sections. A counting semaphore maintains an integer S manipulated exclusively through atomic wait and signal operations, preventing two threads from simultaneously reading and decrementing the counter. Always acquire resource-counting semaphores before the binary mutex to avoid hold-and-wait deadlock.",
  },
  {
    id: "semaphores-advanced",
    text: "Linearizable atomic transitions, starvation, and priority inversion. Correct semaphore implementations rely on hardware atomics plus an OS spinlock protecting the wait queue so state inspection and blocking occur indivisibly across CPUs. Use ownership-aware mutexes with priority inheritance for mutual exclusion; reserve counting semaphores for cross-thread event and resource signaling.",
  },
  {
    id: "variance-beginner",
    text: "The sample average sits closer to your data than the real average does. When you measure spread using your own sample mean, every data point looks slightly closer to the center than it really is relative to the true population mean. Think of n minus 1 as a gentle upward adjustment when you do not know the true population mean.",
  },
  {
    id: "variance-intermediate",
    text: "Bessel's correction removes the downward bias from estimating mu with x bar. Because the sample mean minimizes the sum of squared deviations for that sample, those squared deviations are strictly smaller on average than around the true mean by exactly sigma squared. While sample variance s squared is unbiased, its square root s is still slightly biased downward by Jensen's inequality.",
  },
  {
    id: "variance-advanced",
    text: "Degrees-of-freedom loss via orthogonal projection onto the residual subspace. Centering a vector x in R to the n with projection matrix H projects the noise onto an n minus 1 dimensional subspace orthogonal to the constant vector, reducing the expected squared norm by sigma squared. Unbiasedness with n minus 1 helps pooling and inference, though it is not automatically optimal under MSE or likelihood criteria.",
  },
  {
    id: "backprop-beginner",
    text: "Pass the blame backward from the output error one layer at a time. After the network makes a prediction and checks how wrong it is, backpropagation walks backward from the last layer to the first to measure how much each weight nudged the error. Backprop calculates the gradients efficiently, then an optimizer like gradient descent updates the weights.",
  },
  {
    id: "backprop-intermediate",
    text: "Reverse-mode chain rule caches forward activations to avoid redundant work. Rather than differentiating loss L with respect to each weight independently, backpropagation propagates an error term delta backward using cached activations from the forward pass. Caching intermediate activations trades memory for speed, which is why large batch sizes hit GPU memory limits first.",
  },
  {
    id: "backprop-advanced",
    text: "Vector-Jacobian products over a DAG in constant graph traversals. Backpropagation is reverse-mode automatic differentiation for a scalar output L: each node stores only the local primitive needed to evaluate the VJP without materializing full Jacobian matrices. Associativity from left to right turns matrix-matrix products into cheap vector-Jacobian products.",
  },
];

function loadGeminiApiKey() {
  if (process.env.GEMINI_API_KEY?.trim()) {
    return process.env.GEMINI_API_KEY.trim();
  }
  for (const filename of [".env.local", ".env"]) {
    const filePath = path.join(ROOT, filename);
    if (!fs.existsSync(filePath)) continue;
    const raw = fs.readFileSync(filePath, "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const match = trimmed.match(/^GEMINI_API_KEY\s*=\s*(.*)$/);
      if (!match) continue;
      let val = match[1].trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1).trim();
      }
      if (val) return val;
    }
  }
  return "";
}

function parseWavOrPcm(buf) {
  if (
    buf.length >= 44 &&
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WAVE"
  ) {
    let offset = 12;
    let audioFormat = 1;
    let numChannels = 1;
    let sampleRate = 24_000;
    let bitsPerSample = 16;
    let dataOffset = -1;
    let dataLength = 0;

    while (offset + 8 <= buf.length) {
      const chunkId = buf.subarray(offset, offset + 4).toString("ascii");
      const chunkSize = buf.readUInt32LE(offset + 4);
      const chunkStart = offset + 8;

      if (chunkId === "fmt " && chunkSize >= 16 && chunkStart + 16 <= buf.length) {
        audioFormat = buf.readUInt16LE(chunkStart);
        numChannels = buf.readUInt16LE(chunkStart + 2);
        sampleRate = buf.readUInt32LE(chunkStart + 4);
        bitsPerSample = buf.readUInt16LE(chunkStart + 14);
      } else if (chunkId === "data") {
        dataOffset = chunkStart;
        dataLength = Math.min(chunkSize, buf.length - chunkStart);
        break;
      }

      offset = chunkStart + chunkSize + (chunkSize % 2);
    }

    if (audioFormat !== 1 || bitsPerSample !== 16 || dataOffset < 0) {
      throw new Error(
        `Unsupported WAV encoding (format=${audioFormat}, bits=${bitsPerSample})`
      );
    }

    return {
      sampleRate,
      numChannels,
      pcm: buf.subarray(dataOffset, dataOffset + dataLength),
    };
  }

  // Raw 24 kHz 16-bit mono little-endian PCM fallback
  return {
    sampleRate: 24_000,
    numChannels: 1,
    pcm: buf,
  };
}

function pcmToMonoFloat(pcm, numChannels) {
  const bytesPerFrame = 2 * numChannels;
  const frameCount = Math.floor(pcm.length / bytesPerFrame);
  const samples = new Float32Array(frameCount);

  for (let i = 0; i < frameCount; i++) {
    let sum = 0;
    const base = i * bytesPerFrame;
    for (let ch = 0; ch < numChannels; ch++) {
      sum += pcm.readInt16LE(base + ch * 2) / 32768;
    }
    samples[i] = sum / numChannels;
  }
  return samples;
}

/**
 * Downsamples mono float PCM with a Hamming-windowed sinc low-pass filter
 * to prevent aliasing before linear resampling to 16 kHz.
 */
function resampleMono(samples, fromRate, toRate) {
  if (fromRate === toRate) return samples;

  const ratio = fromRate / toRate;
  const outLength = Math.max(1, Math.floor(samples.length / ratio));
  const out = new Float32Array(outLength);

  if (toRate < fromRate) {
    const halfTaps = 12;
    const cutoff = 0.45 * (toRate / fromRate); // Normalized to Nyquist
    const kernel = new Float32Array(halfTaps * 2 + 1);
    let sum = 0;

    for (let k = -halfTaps; k <= halfTaps; k++) {
      const sinc =
        k === 0
          ? 2 * Math.PI * cutoff
          : Math.sin(2 * Math.PI * cutoff * k) / k;
      const win =
        0.54 - 0.46 * Math.cos((2 * Math.PI * (k + halfTaps)) / (halfTaps * 2));
      const v = sinc * win;
      kernel[k + halfTaps] = v;
      sum += v;
    }
    for (let k = 0; k < kernel.length; k++) {
      kernel[k] /= sum;
    }

    const filtered = new Float32Array(samples.length);
    for (let i = 0; i < samples.length; i++) {
      let acc = 0;
      for (let k = -halfTaps; k <= halfTaps; k++) {
        const idx = i + k;
        if (idx >= 0 && idx < samples.length) {
          acc += samples[idx] * kernel[k + halfTaps];
        }
      }
      filtered[i] = acc;
    }

    for (let i = 0; i < outLength; i++) {
      const srcPos = i * ratio;
      const i0 = Math.floor(srcPos);
      const i1 = Math.min(filtered.length - 1, i0 + 1);
      const frac = srcPos - i0;
      out[i] = filtered[i0] * (1 - frac) + filtered[i1] * frac;
    }
    return out;
  }

  for (let i = 0; i < outLength; i++) {
    const srcPos = i * ratio;
    const i0 = Math.floor(srcPos);
    const i1 = Math.min(samples.length - 1, i0 + 1);
    const frac = srcPos - i0;
    out[i] = samples[i0] * (1 - frac) + samples[i1] * frac;
  }
  return out;
}

function encodeMonoWav16(samples, sampleRate) {
  const dataSize = samples.length * 2;
  const out = Buffer.alloc(44 + dataSize);

  out.write("RIFF", 0, "ascii");
  out.writeUInt32LE(36 + dataSize, 4);
  out.write("WAVE", 8, "ascii");
  out.write("fmt ", 12, "ascii");
  out.writeUInt32LE(16, 16);
  out.writeUInt16LE(1, 20); // PCM
  out.writeUInt16LE(1, 22); // Mono
  out.writeUInt32LE(sampleRate, 24);
  out.writeUInt32LE(sampleRate * 2, 28); // ByteRate
  out.writeUInt16LE(2, 32); // BlockAlign
  out.writeUInt16LE(16, 34); // BitsPerSample
  out.write("data", 36, "ascii");
  out.writeUInt32LE(dataSize, 40);

  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    const int16 = clamped < 0 ? Math.round(clamped * 32768) : Math.round(clamped * 32767);
    out.writeInt16LE(int16, 44 + i * 2);
  }
  return out;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function synthesizeClip(apiKey, text) {
  const candidateModels = [PRIMARY_MODEL, FALLBACK_MODEL];
  let lastError = null;

  for (let m = 0; m < candidateModels.length; m++) {
    const model = candidateModels[m];
    const hasNextModel = m < candidateModels.length - 1;
    let useLegacyVoiceField = false;

    for (let attempt = 0; attempt < 5; attempt++) {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
      const voiceConfig = useLegacyVoiceField
        ? { voice: VOICE_NAME }
        : { prebuiltVoiceConfig: { voiceName: VOICE_NAME } };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text }] }],
          generationConfig: {
            responseModalities: ["AUDIO"],
            speechConfig: { voiceConfig },
          },
        }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });

      if (!res.ok) {
        const body = await res.text().catch(() => "");
        if ((res.status === 404 || res.status === 410) && hasNextModel) {
          lastError = new Error(`Model ${model} unavailable (HTTP ${res.status})`);
          break;
        }
        if (
          attempt === 0 &&
          res.status === 400 &&
          !useLegacyVoiceField &&
          body.toLowerCase().includes("prebuiltvoiceconfig")
        ) {
          useLegacyVoiceField = true;
          continue;
        }
        if ((res.status === 429 || res.status >= 500) && attempt < 4) {
          const retryAfter = Number(res.headers.get("retry-after") || "0");
          const waitMs =
            Number.isFinite(retryAfter) && retryAfter > 0
              ? retryAfter * 1000
              : res.status === 429
                ? 22_000 * (attempt + 1)
                : 2_500 * (attempt + 1);
          console.warn(
            `[RETRY] HTTP ${res.status} on ${model} (attempt ${attempt + 1}) — waiting ${Math.round(waitMs / 1000)}s...`
          );
          await sleep(waitMs);
          continue;
        }
        throw new Error(`TTS failed on ${model} (HTTP ${res.status})`);
      }

      const data = await res.json();
      const audioPart = data?.candidates?.[0]?.content?.parts?.find(
        (p) => typeof p?.inlineData?.data === "string" && p.inlineData.data.length > 0
      );
      if (!audioPart?.inlineData?.data) {
        throw new Error(`TTS returned empty audio payload on ${model}`);
      }

      const rawBytes = Buffer.from(audioPart.inlineData.data, "base64");
      const { sampleRate, numChannels, pcm } = parseWavOrPcm(rawBytes);
      const mono = pcmToMonoFloat(pcm, numChannels);
      const downsampled = resampleMono(mono, sampleRate, TARGET_SAMPLE_RATE);
      const wav = encodeMonoWav16(downsampled, TARGET_SAMPLE_RATE);
      const durationSeconds = downsampled.length / TARGET_SAMPLE_RATE;

      return { wav, durationSeconds, model, sourceSampleRate: sampleRate };
    }
  }

  throw lastError ?? new Error("TTS synthesis failed across all candidate models");
}

function validateExistingWav(filePath) {
  if (!fs.existsSync(filePath)) return null;
  const buf = fs.readFileSync(filePath);
  if (
    buf.length <= 44 ||
    buf.subarray(0, 4).toString("ascii") !== "RIFF" ||
    buf.subarray(8, 12).toString("ascii") !== "WAVE"
  ) {
    return null;
  }
  const sampleRate = buf.readUInt32LE(24);
  const byteRate = buf.readUInt32LE(28);
  const durationSeconds = byteRate > 0 ? (buf.length - 44) / byteRate : 0;
  return { bytes: buf.length, sampleRate, durationSeconds };
}

async function main() {
  const apiKey = loadGeminiApiKey();
  if (!apiKey) {
    console.error("ERROR: GEMINI_API_KEY not found in .env.local, .env, or environment.");
    process.exit(1);
  }

  fs.mkdirSync(OUT_DIR, { recursive: true });
  const summary = [];
  let totalBytes = 0;

  for (let i = 0; i < DEMO_CLIPS.length; i++) {
    const clip = DEMO_CLIPS[i];
    const outPath = path.join(OUT_DIR, `${clip.id}.wav`);

    if (SKIP_EXISTING) {
      const existing = validateExistingWav(outPath);
      if (existing) {
        totalBytes += existing.bytes;
        summary.push({
          id: clip.id,
          bytes: existing.bytes,
          durationSeconds: Math.round(existing.durationSeconds),
          model: "cached",
        });
        console.log(
          `[SKIP] ${clip.id}.wav (${(existing.bytes / 1024).toFixed(1)} KB, ${existing.durationSeconds.toFixed(1)}s)`
        );
        continue;
      }
    }

    const result = await synthesizeClip(apiKey, clip.text);
    fs.writeFileSync(outPath, result.wav);
    totalBytes += result.wav.length;
    summary.push({
      id: clip.id,
      bytes: result.wav.length,
      durationSeconds: Math.round(result.durationSeconds),
      model: result.model,
    });
    console.log(
      `[OK]   ${clip.id}.wav — ${(result.wav.length / 1024).toFixed(1)} KB, ${result.durationSeconds.toFixed(1)}s (${result.sourceSampleRate}Hz -> ${TARGET_SAMPLE_RATE}Hz, ${result.model}, voice=${VOICE_NAME})`
    );

    if (i < DEMO_CLIPS.length - 1) {
      await sleep(6500);
    }
  }

  console.log(`\nTotal: ${summary.length} clips, ${(totalBytes / 1024 / 1024).toFixed(2)} MB (${totalBytes} bytes)`);
  console.log("DURATIONS_JSON=" + JSON.stringify(
    Object.fromEntries(summary.map((s) => [s.id, s.durationSeconds]))
  ));
}

main().catch((err) => {
  console.error("GENERATION FAILED:", err instanceof Error ? err.message : String(err));
  process.exit(1);
});
