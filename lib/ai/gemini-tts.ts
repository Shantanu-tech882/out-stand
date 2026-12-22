import { redactSensitiveText } from "@/lib/logging/safe-error";

export const DEFAULT_GEMINI_TTS_MODEL = "gemini-3.8-flash-lite-tts";
export const FALLBACK_GEMINI_TTS_MODEL = "gemini-3.8-flash-tts";
export const DEFAULT_GEMINI_TTS_VOICE = "Kore";
export const DEFAULT_GEMINI_TTS_TIMEOUT_MS = 20_000;
const MIN_GEMINI_TTS_TIMEOUT_MS = 3_000;
const MAX_GEMINI_TTS_TIMEOUT_MS = 45_000;

export const ALLOWED_TTS_VOICES = [
  "Kore",
  "Aoede",
  "Puck",
  "Charon",
  "Fenrir",
  "Leda",
  "Zephyr",
] as const;

export type AllowedTtsVoice = (typeof ALLOWED_TTS_VOICES)[number];

export class GeminiTtsError extends Error {
  constructor(
    message: string,
    public readonly status: 400 | 429 | 502 | 503 | 504 = 503,
    public readonly code: string = "TTS_UNAVAILABLE"
  ) {
    super(message);
    this.name = "GeminiTtsError";
  }
}

export interface SynthesizeGeminiSpeechParams {
  text: string;
  voice?: string;
  model?: string;
  timeoutMs?: number;
}

export interface SynthesizeGeminiSpeechResult {
  wavBytes: Buffer;
  mimeType: "audio/wav";
  model: string;
  voice: string;
}

function clampTimeoutMs(raw: string | undefined, fallback: number): number {
  if (!raw || !raw.trim()) return fallback;
  const parsed = Number(raw.trim());
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(
    MAX_GEMINI_TTS_TIMEOUT_MS,
    Math.max(MIN_GEMINI_TTS_TIMEOUT_MS, Math.round(parsed))
  );
}

function redactKey(input: string, apiKey: string): string {
  let safe = input;
  if (apiKey) {
    safe = safe.split(apiKey).join("[REDACTED_API_KEY]");
  }
  return redactSensitiveText(safe, 200);
}

export function isAllowedTtsVoice(value: string): value is AllowedTtsVoice {
  return (ALLOWED_TTS_VOICES as readonly string[]).includes(value);
}

export function resolveTtsVoice(requested?: string): AllowedTtsVoice {
  const envVoice = process.env.GEMINI_TTS_VOICE?.trim();
  const candidate = requested?.trim() || envVoice || DEFAULT_GEMINI_TTS_VOICE;
  if (isAllowedTtsVoice(candidate)) {
    return candidate;
  }
  return DEFAULT_GEMINI_TTS_VOICE;
}

/**
 * Ensures audio bytes are a valid browser-playable RIFF/WAVE file.
 * Passes existing WAV (`RIFF`) bytes through untouched; wraps raw 24 kHz
 * 16-bit mono little-endian PCM bytes in a standard 44-byte RIFF/WAVE header.
 */
export function wrapPcmAsWav(
  audioBytes: Buffer,
  sampleRate = 24_000,
  numChannels = 1,
  bitsPerSample = 16
): Buffer {
  if (
    audioBytes.length >= 4 &&
    audioBytes.subarray(0, 4).toString("ascii") === "RIFF"
  ) {
    return audioBytes;
  }

  const byteRate = sampleRate * numChannels * (bitsPerSample / 8);
  const blockAlign = numChannels * (bitsPerSample / 8);
  const dataSize = audioBytes.length;
  const header = Buffer.alloc(44);

  header.write("RIFF", 0, "ascii");
  header.writeUInt32LE(36 + dataSize, 4);
  header.write("WAVE", 8, "ascii");
  header.write("fmt ", 12, "ascii");
  header.writeUInt32LE(16, 16); // PCM subchunk size
  header.writeUInt16LE(1, 20); // AudioFormat = 1 (PCM)
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write("data", 36, "ascii");
  header.writeUInt32LE(dataSize, 40);

  return Buffer.concat([header, audioBytes]);
}

function buildVoiceConfig(voiceName: string, useLegacyVoiceField: boolean) {
  return useLegacyVoiceField
    ? { voice: voiceName }
    : { prebuiltVoiceConfig: { voiceName } };
}

function isTimeoutErr(err: unknown): boolean {
  if (!err) return false;
  const name = err instanceof Error ? err.name : "";
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  return (
    name === "AbortError" ||
    name === "TimeoutError" ||
    msg.includes("timed out") ||
    msg.includes("timeout") ||
    msg.includes("aborted")
  );
}

/**
 * Synthesizes spoken audio via Gemini v1beta TTS REST API using native fetch.
 * - Uses `x-goog-api-key` header (never URL query param, never logged).
 * - Automatically falls back from `gemini-3.8-flash-lite-tts` to `gemini-3.8-flash-tts` on 404/410.
 * - Retries once with `{ voiceConfig: { voice } }` if `v1beta` rejects `prebuiltVoiceConfig`.
 */
export async function synthesizeGeminiSpeech(
  params: SynthesizeGeminiSpeechParams
): Promise<SynthesizeGeminiSpeechResult> {
  const apiKey = process.env.GEMINI_API_KEY?.trim() || "";
  if (!apiKey) {
    throw new GeminiTtsError(
      "Cloud voice synthesis is currently unavailable.",
      503,
      "GEMINI_API_KEY_MISSING"
    );
  }

  const cleanText = (params.text || "").trim();
  if (!cleanText) {
    throw new GeminiTtsError("Text is required for narration.", 400, "EMPTY_TEXT");
  }

  const primaryModel =
    params.model?.trim() ||
    process.env.GEMINI_TTS_MODEL?.trim() ||
    DEFAULT_GEMINI_TTS_MODEL;
  const candidateModels =
    primaryModel === FALLBACK_GEMINI_TTS_MODEL
      ? [primaryModel]
      : [primaryModel, FALLBACK_GEMINI_TTS_MODEL];

  const voiceName = resolveTtsVoice(params.voice);
  const timeoutMs =
    typeof params.timeoutMs === "number" && Number.isFinite(params.timeoutMs)
      ? Math.min(
          MAX_GEMINI_TTS_TIMEOUT_MS,
          Math.max(MIN_GEMINI_TTS_TIMEOUT_MS, Math.round(params.timeoutMs))
        )
      : clampTimeoutMs(
          process.env.GEMINI_TTS_TIMEOUT_MS,
          DEFAULT_GEMINI_TTS_TIMEOUT_MS
        );

  const startedAt = Date.now();
  let lastStatus = 503;

  for (let i = 0; i < candidateModels.length; i++) {
    const activeModel = candidateModels[i];
    const hasNextModel = i < candidateModels.length - 1;
    let useLegacyVoiceField = false;

    for (let attempt = 0; attempt < 2; attempt++) {
      const remainingMs = timeoutMs - (Date.now() - startedAt);
      if (remainingMs < 500) {
        console.warn("[AI-TTS]", {
          provider: "gemini-tts",
          model: activeModel,
          status: 504,
          latencyMs: Date.now() - startedAt,
          outcome: "timeout",
        });
        throw new GeminiTtsError(
          "Voice synthesis timed out. Please try again.",
          504,
          "TTS_TIMEOUT"
        );
      }

      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(activeModel)}:generateContent`;

      try {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey,
          },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: cleanText }] }],
            generationConfig: {
              responseModalities: ["AUDIO"],
              speechConfig: {
                voiceConfig: buildVoiceConfig(voiceName, useLegacyVoiceField),
              },
            },
          }),
          signal: AbortSignal.timeout(remainingMs),
        });

        if (!res.ok) {
          lastStatus = res.status;
          const rawErr = await res.text().catch(() => "");
          const safeErr = redactKey(rawErr, apiKey);

          if ((res.status === 404 || res.status === 410) && hasNextModel) {
            console.warn("[AI-TTS]", {
              provider: "gemini-tts",
              model: activeModel,
              status: res.status,
              latencyMs: Date.now() - startedAt,
              outcome: "model_fallback",
            });
            break;
          }

          if (
            attempt === 0 &&
            res.status === 400 &&
            !useLegacyVoiceField &&
            rawErr.toLowerCase().includes("prebuiltvoiceconfig")
          ) {
            useLegacyVoiceField = true;
            console.warn("[AI-TTS]", {
              provider: "gemini-tts",
              model: activeModel,
              status: res.status,
              latencyMs: Date.now() - startedAt,
              outcome: "retry_legacy_voice_field",
            });
            continue;
          }

          console.warn("[AI-TTS]", {
            provider: "gemini-tts",
            model: activeModel,
            status: res.status,
            latencyMs: Date.now() - startedAt,
            outcome: "http_error",
          });

          if (res.status === 429) {
            throw new GeminiTtsError(
              "Voice narration is temporarily busy. Using browser voice instead.",
              429,
              "TTS_RATE_LIMITED"
            );
          }

          throw new GeminiTtsError(
            `Cloud voice synthesis failed (HTTP ${res.status}): ${safeErr}`,
            503,
            "TTS_UPSTREAM_ERROR"
          );
        }

        const data = (await res.json()) as {
          candidates?: Array<{
            content?: {
              parts?: Array<{
                inlineData?: { mimeType?: string; data?: string };
              }>;
            };
          }>;
        };

        const audioPart = data?.candidates?.[0]?.content?.parts?.find(
          (p) => typeof p?.inlineData?.data === "string" && p.inlineData.data.length > 0
        );
        const base64Audio = audioPart?.inlineData?.data;
        if (!base64Audio) {
          console.warn("[AI-TTS]", {
            provider: "gemini-tts",
            model: activeModel,
            status: res.status,
            latencyMs: Date.now() - startedAt,
            outcome: "empty_audio",
          });
          throw new GeminiTtsError(
            "Cloud voice synthesis returned empty audio.",
            502,
            "TTS_EMPTY_AUDIO"
          );
        }

        const decoded = Buffer.from(base64Audio, "base64");
        if (decoded.length === 0) {
          throw new GeminiTtsError(
            "Cloud voice synthesis returned invalid audio.",
            502,
            "TTS_EMPTY_AUDIO"
          );
        }

        const wavBytes = wrapPcmAsWav(decoded);
        console.info("[AI-TTS]", {
          provider: "gemini-tts",
          model: activeModel,
          status: res.status,
          latencyMs: Date.now() - startedAt,
          bytes: wavBytes.length,
          outcome: "success",
        });

        return {
          wavBytes,
          mimeType: "audio/wav",
          model: activeModel,
          voice: voiceName,
        };
      } catch (err: unknown) {
        if (err instanceof GeminiTtsError) {
          throw err;
        }
        const timedOut = isTimeoutErr(err);
        console.warn("[AI-TTS]", {
          provider: "gemini-tts",
          model: activeModel,
          status: timedOut ? 504 : 503,
          latencyMs: Date.now() - startedAt,
          outcome: timedOut ? "timeout" : "network_error",
        });
        throw new GeminiTtsError(
          timedOut
            ? "Voice synthesis timed out. Using browser voice instead."
            : "Cloud voice synthesis is temporarily unavailable.",
          timedOut ? 504 : 503,
          timedOut ? "TTS_TIMEOUT" : "TTS_NETWORK_ERROR"
        );
      }
    }
  }

  throw new GeminiTtsError(
    `Cloud voice synthesis is temporarily unavailable (HTTP ${lastStatus}).`,
    503,
    "TTS_UNAVAILABLE"
  );
}
