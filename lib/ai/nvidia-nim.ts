import { AIProviderError } from "./providers/types";
import { redactSensitiveText } from "@/lib/logging/safe-error";

export const DEFAULT_NVIDIA_NIM_BASE_URL = "https://integrate.api.nvidia.com/v1";
export const DEFAULT_NVIDIA_NIM_MODEL = "nvidia/nemotron-3.5-super-vl-120b-a12b";
export const DEFAULT_NVIDIA_NIM_FALLBACK_MODELS = [
  "nvidia/nemotron-3.5-bolt-e4b",
] as const;
export const DEFAULT_NVIDIA_NIM_TIMEOUT_MS = 25_000;
const MIN_NVIDIA_NIM_TIMEOUT_MS = 1_000;
const MAX_NVIDIA_NIM_TIMEOUT_MS = 60_000;

export interface NvidiaNimConfig {
  apiKey: string;
  baseUrl: string;
  model: string;
  fallbackModels: string[];
  timeoutMs: number;
}

export interface NvidiaNimChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface NvidiaNimChatParams {
  messages: NvidiaNimChatMessage[];
  temperature?: number;
  maxTokens?: number;
  jsonMode?: boolean;
  disableThinking?: boolean;
  model?: string;
  timeoutMs?: number;
}

export interface NvidiaNimProviderError extends AIProviderError {
  allModelsUnavailable?: boolean;
}

function clampTimeoutMs(raw: string | undefined, fallback: number): number {
  if (!raw || !raw.trim()) return fallback;
  const parsed = Number(raw.trim());
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(
    MAX_NVIDIA_NIM_TIMEOUT_MS,
    Math.max(MIN_NVIDIA_NIM_TIMEOUT_MS, Math.round(parsed))
  );
}

function parseFallbackModelsEnv(raw: string | undefined): string[] {
  if (!raw || !raw.trim()) {
    return [...DEFAULT_NVIDIA_NIM_FALLBACK_MODELS];
  }
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of raw.split(",")) {
    const trimmed = part.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    out.push(trimmed);
  }
  return out.length > 0 ? out : [...DEFAULT_NVIDIA_NIM_FALLBACK_MODELS];
}

/**
 * Resolves the server-only NVIDIA NIM API key.
 * Prefers NVIDIA_NIM_API_KEY and falls back to legacy NVIDIA_API_KEY.
 */
export function getNvidiaNimApiKey(): string {
  const primary = process.env.NVIDIA_NIM_API_KEY?.trim();
  if (primary) return primary;
  const legacy = process.env.NVIDIA_API_KEY?.trim();
  return legacy || "";
}

export function isNvidiaNimConfigured(): boolean {
  return getNvidiaNimApiKey().length > 0;
}

export function getNvidiaNimConfig(): NvidiaNimConfig {
  const rawBaseUrl = process.env.NVIDIA_NIM_BASE_URL?.trim();
  const baseUrl = (rawBaseUrl || DEFAULT_NVIDIA_NIM_BASE_URL).replace(/\/+$/, "");
  const model = process.env.NVIDIA_NIM_MODEL?.trim() || DEFAULT_NVIDIA_NIM_MODEL;
  const fallbackModels = parseFallbackModelsEnv(
    process.env.NVIDIA_NIM_FALLBACK_MODELS
  ).filter((m) => m !== model);
  const timeoutMs = clampTimeoutMs(
    process.env.NVIDIA_NIM_TIMEOUT_MS,
    DEFAULT_NVIDIA_NIM_TIMEOUT_MS
  );
  return {
    apiKey: getNvidiaNimApiKey(),
    baseUrl,
    model,
    fallbackModels,
    timeoutMs,
  };
}

/**
 * Returns the deduplicated ordered list of NIM models to try (primary first,
 * followed by configured/default secondary fallback models).
 */
export function getNvidiaNimModelCandidates(primaryOverride?: string): string[] {
  const config = getNvidiaNimConfig();
  const primary = primaryOverride?.trim() || config.model;
  const seen = new Set<string>([primary]);
  const candidates = [primary];
  for (const fallback of config.fallbackModels) {
    if (!seen.has(fallback)) {
      seen.add(fallback);
      candidates.push(fallback);
    }
  }
  return candidates;
}

/**
 * Strips <think>...</think> reasoning blocks (including unclosed trailing blocks
 * if generation hit a token ceiling mid-thought).
 */
export function stripThinkingBlocks(raw: string): string {
  return raw
    .replace(/<think\b[^>]*>[\s\S]*?<\/think>/gi, "")
    .replace(/<think\b[^>]*>[\s\S]*$/gi, "")
    .trim();
}

/**
 * Strips reasoning blocks and optional markdown code fences (```json ... ```)
 * before JSON.parse().
 */
export function sanitizeJsonOutput(raw: string): string {
  const withoutThinking = stripThinkingBlocks(raw);
  const fenceMatch = withoutThinking.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fenceMatch) {
    return fenceMatch[1].trim();
  }
  return withoutThinking
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/, "")
    .replace(/\s*```$/, "")
    .trim();
}

function redactNvidiaSecrets(text: string): string {
  const apiKey = getNvidiaNimApiKey();
  let safe = text;
  if (apiKey) {
    safe = safe.split(apiKey).join("[REDACTED_API_KEY]");
  }
  safe = safe.replace(/\bnvapi-[A-Za-z0-9\-_]{8,}\b/gi, "[REDACTED_API_KEY]");
  return redactSensitiveText(safe, 200);
}

function createRetiredModelsError(status: number, allUnavailable: boolean): NvidiaNimProviderError {
  const err = new AIProviderError(
    allUnavailable
      ? `All configured NVIDIA NIM models are retired or unavailable (HTTP ${status}).`
      : `NVIDIA NIM model retired (HTTP ${status}).`,
    "API_REQUEST_FAILED",
    status
  ) as NvidiaNimProviderError;
  if (allUnavailable) {
    err.allModelsUnavailable = true;
  }
  return err;
}

/**
 * Detects binary/multimodal attachments (images, PDFs, audio, video, inlineData)
 * so text-only NVIDIA NIM models cleanly skip failover instead of corrupting input.
 */
export function hasBinaryOrMultimodalParts(
  input: unknown,
  seen: WeakSet<object> = new WeakSet(),
  depth = 0
): boolean {
  if (!input || depth > 8) return false;
  if (typeof input !== "object") return false;

  if (
    (typeof Buffer !== "undefined" && Buffer.isBuffer(input)) ||
    input instanceof Uint8Array ||
    input instanceof ArrayBuffer ||
    (typeof Blob !== "undefined" && input instanceof Blob)
  ) {
    return true;
  }

  if (seen.has(input)) return false;
  seen.add(input);

  if (Array.isArray(input)) {
    return input.some((item) => hasBinaryOrMultimodalParts(item, seen, depth + 1));
  }

  const record = input as Record<string, unknown>;
  if ("inlineData" in record && record.inlineData != null) return true;
  if ("inline_data" in record && record.inline_data != null) return true;
  if ("fileData" in record && record.fileData != null) return true;
  if ("file_data" in record && record.file_data != null) return true;
  if ("base64Data" in record && typeof record.base64Data === "string" && record.base64Data.length > 0) {
    return true;
  }
  if ("attachments" in record && Array.isArray(record.attachments)) {
    for (const att of record.attachments) {
      if (!att || typeof att !== "object") continue;
      const attRec = att as Record<string, unknown>;
      // Extracted .docx / plain-text attachments are text-compatible and CAN fail over to NIM
      if (attRec.kind === "docx" || attRec.kind === "text") {
        continue;
      }
      if (attRec.kind === "image" || attRec.kind === "pdf") {
        return true;
      }
      if (hasBinaryOrMultimodalParts(att, seen, depth + 1)) {
        return true;
      }
    }
  }

  const mime =
    typeof record.mimeType === "string"
      ? record.mimeType.toLowerCase()
      : typeof record.mime_type === "string"
        ? record.mime_type.toLowerCase()
        : "";
  if (
    mime &&
    (mime.startsWith("image/") ||
      mime.startsWith("audio/") ||
      mime.startsWith("video/") ||
      mime === "application/pdf")
  ) {
    return true;
  }

  const partType = typeof record.type === "string" ? record.type.toLowerCase() : "";
  if (
    partType === "image_url" ||
    partType === "image" ||
    partType === "input_audio" ||
    partType === "audio" ||
    partType === "video" ||
    partType === "file"
  ) {
    return true;
  }

  for (const [key, val] of Object.entries(record)) {
    if (key === "attachments") continue;
    if (val && typeof val === "object" && hasBinaryOrMultimodalParts(val, seen, depth + 1)) {
      return true;
    }
  }
  return false;
}

const RETRYABLE_HTTP_STATUSES = new Set([408, 429, 500, 502, 503, 504]);
const NON_RETRYABLE_HTTP_STATUSES = new Set([400, 401, 403, 404, 422]);
const NON_RETRYABLE_ERROR_CODES = new Set([
  "INVALID_MODEL",
  "MODEL_DISABLED",
  "GEMINI_API_KEY_MISSING",
  "ANTHROPIC_API_KEY_MISSING",
  "NVIDIA_API_KEY_MISSING",
]);

/**
 * Returns true ONLY for retryable Gemini availability failures (429, 408, 5xx,
 * network errors, or timeouts). Returns false for client 400/auth/validation errors
 * and safety-policy rejections.
 */
export function isRetryableGeminiFailure(err: unknown): boolean {
  if (!err) return false;

  const status =
    typeof (err as { status?: unknown }).status === "number"
      ? (err as { status: number }).status
      : undefined;
  const code =
    typeof (err as { code?: unknown }).code === "string"
      ? (err as { code: string }).code
      : undefined;
  const name = err instanceof Error ? err.name : "";
  const message =
    err instanceof Error ? err.message : typeof err === "string" ? err : "";
  const lowerMsg = message.toLowerCase();

  if (code && NON_RETRYABLE_ERROR_CODES.has(code)) {
    return false;
  }
  if (
    lowerMsg.includes("safety") ||
    lowerMsg.includes("content policy") ||
    lowerMsg.includes("prohibited") ||
    lowerMsg.includes("harm_category") ||
    lowerMsg.includes("recitation") ||
    lowerMsg.includes("blocked by")
  ) {
    return false;
  }
  if (status !== undefined && NON_RETRYABLE_HTTP_STATUSES.has(status)) {
    return false;
  }

  if (status !== undefined && RETRYABLE_HTTP_STATUSES.has(status)) {
    return true;
  }
  if (name === "AbortError" || name === "TimeoutError" || name === "TypeError") {
    return true;
  }
  if (
    lowerMsg.includes("timed out") ||
    lowerMsg.includes("timeout") ||
    lowerMsg.includes("aborted") ||
    lowerMsg.includes("fetch failed") ||
    lowerMsg.includes("network") ||
    lowerMsg.includes("econnreset") ||
    lowerMsg.includes("etimedout") ||
    lowerMsg.includes("enotfound") ||
    lowerMsg.includes("eai_again") ||
    lowerMsg.includes("socket hang up") ||
    lowerMsg.includes("empty text")
  ) {
    return true;
  }
  if (err instanceof AIProviderError && err.code === "API_REQUEST_FAILED" && status === undefined) {
    return true;
  }
  return false;
}

function isTimeoutError(err: unknown): boolean {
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

function extractAssistantText(
  message: { content?: unknown; reasoning_content?: unknown } | undefined,
  jsonMode: boolean
): string {
  const rawContent = typeof message?.content === "string" ? message.content : "";
  const cleanedContent = stripThinkingBlocks(rawContent);
  if (cleanedContent) return cleanedContent;

  const rawReasoning =
    typeof message?.reasoning_content === "string" ? message.reasoning_content : "";
  if (!rawReasoning.trim()) return "";

  const strippedReasoning = stripThinkingBlocks(rawReasoning);
  if (!strippedReasoning) return "";

  if (!jsonMode) {
    return strippedReasoning;
  }

  const sanitized = sanitizeJsonOutput(strippedReasoning);
  if (sanitized.startsWith("{") || sanitized.startsWith("[")) {
    return sanitized;
  }

  // Try extracting the trailing JSON object/array if reasoning_content wrapped it in prose
  const firstBrace = sanitized.indexOf("{");
  const lastBrace = sanitized.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    const slice = sanitized.slice(firstBrace, lastBrace + 1).trim();
    try {
      JSON.parse(slice);
      return slice;
    } catch {
      // Ignore invalid JSON fragments in reasoning trace
    }
  }
  return "";
}

/**
 * Calls the OpenAI-compatible NVIDIA NIM /chat/completions endpoint with:
 * - Automatic model-level failover on HTTP 410 (Gone/EOL) or HTTP 404 (Not Found)
 * - `chat_template_kwargs: { enable_thinking: false }` for fast / JSON calls
 *   (with graceful retry without it if rejected with 400/422)
 * - `response_format: { type: "json_object" }` for JSON calls
 *   (with graceful retry without it if rejected with 400/422)
 * - Explicit timeout enforcement and metadata-only safe logging
 */
export async function callNvidiaNimChatCompletion(
  params: NvidiaNimChatParams
): Promise<string> {
  const config = getNvidiaNimConfig();
  if (!config.apiKey) {
    throw new AIProviderError(
      "NVIDIA NIM API key is not configured.",
      "NVIDIA_API_KEY_MISSING",
      503
    );
  }

  if (hasBinaryOrMultimodalParts(params.messages)) {
    throw new AIProviderError(
      "Configured fallback model does not support binary or multimodal attachments.",
      "API_REQUEST_FAILED",
      400
    );
  }

  const candidates = getNvidiaNimModelCandidates(params.model);
  const timeoutMs =
    typeof params.timeoutMs === "number" && Number.isFinite(params.timeoutMs)
      ? Math.min(MAX_NVIDIA_NIM_TIMEOUT_MS, Math.max(MIN_NVIDIA_NIM_TIMEOUT_MS, Math.round(params.timeoutMs)))
      : config.timeoutMs;
  const endpoint = `${config.baseUrl}/chat/completions`;
  const temperature = params.temperature ?? 0.3;
  const maxTokens = Math.min(4096, Math.max(64, Math.round(params.maxTokens ?? 3000)));
  const jsonMode = Boolean(params.jsonMode);
  const initialDisableThinking = params.disableThinking ?? jsonMode;
  const startedAt = Date.now();
  let lastRetiredStatus: number | null = null;

  for (let modelIdx = 0; modelIdx < candidates.length; modelIdx++) {
    const model = candidates[modelIdx];
    const hasNextCandidate = modelIdx < candidates.length - 1;
    let useJsonResponseFormat = jsonMode;
    let useDisableThinking = initialDisableThinking;

    for (let attempt = 0; attempt < 3; attempt++) {
      const remainingMs = timeoutMs - (Date.now() - startedAt);
      if (remainingMs < 250) {
        console.warn("[AI-FALLBACK]", {
          provider: "nvidia-nim",
          model,
          status: 408,
          latencyMs: Date.now() - startedAt,
          jsonMode,
          outcome: "timeout",
        });
        throw new AIProviderError(
          "Fallback AI service timed out. Please try again shortly.",
          "API_REQUEST_FAILED",
          408
        );
      }

      const body: Record<string, unknown> = {
        model,
        messages: params.messages,
        temperature,
        max_tokens: maxTokens,
      };
      if (useJsonResponseFormat) {
        body.response_format = { type: "json_object" };
      }
      if (useDisableThinking) {
        body.chat_template_kwargs = { enable_thinking: false };
      }

      try {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${config.apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(remainingMs),
        });

        if (!res.ok) {
          const rawErrText = await res.text().catch(() => "");
          const lowerErr = rawErrText.toLowerCase();

          // Model retired (410) or not found (404): move to next active NIM candidate
          if (res.status === 410 || res.status === 404) {
            lastRetiredStatus = res.status;
            console.warn(
              res.status === 410
                ? "[AI-FALLBACK] NVIDIA NIM model retired (HTTP 410)"
                : "[AI-FALLBACK] NVIDIA NIM model not found (HTTP 404)",
              {
                provider: "nvidia-nim",
                model,
                status: res.status,
                latencyMs: Date.now() - startedAt,
                jsonMode,
                outcome: res.status === 410 ? "model_retired" : "model_not_found",
                hasNextCandidate,
              }
            );
            if (hasNextCandidate) {
              break;
            }
            throw createRetiredModelsError(res.status, true);
          }

          // Retry once without chat_template_kwargs if the endpoint rejects that field
          if (
            attempt < 2 &&
            useDisableThinking &&
            (res.status === 400 || res.status === 422) &&
            (lowerErr.includes("chat_template_kwargs") ||
              lowerErr.includes("enable_thinking") ||
              lowerErr.includes("extra fields") ||
              lowerErr.includes("unknown parameter") ||
              lowerErr.includes("unrecognized"))
          ) {
            useDisableThinking = false;
            console.warn("[AI-FALLBACK]", {
              provider: "nvidia-nim",
              model,
              status: res.status,
              latencyMs: Date.now() - startedAt,
              jsonMode,
              outcome: "retry_without_chat_template_kwargs",
            });
            continue;
          }

          // Retry once without response_format if a NIM model does not support json_object mode
          if (
            attempt < 2 &&
            useJsonResponseFormat &&
            (res.status === 400 || res.status === 422) &&
            (lowerErr.includes("response_format") || lowerErr.includes("json_object"))
          ) {
            useJsonResponseFormat = false;
            console.warn("[AI-FALLBACK]", {
              provider: "nvidia-nim",
              model,
              status: res.status,
              latencyMs: Date.now() - startedAt,
              jsonMode: true,
              outcome: "retry_without_response_format",
            });
            continue;
          }

          const safeErr = redactNvidiaSecrets(rawErrText || `HTTP ${res.status}`);
          console.warn("[AI-FALLBACK]", {
            provider: "nvidia-nim",
            model,
            status: res.status,
            latencyMs: Date.now() - startedAt,
            jsonMode,
            outcome: "http_error",
          });

          throw new AIProviderError(
            `Fallback AI request failed (HTTP ${res.status}): ${safeErr}`,
            "API_REQUEST_FAILED",
            res.status
          );
        }

        const data = (await res.json()) as {
          choices?: Array<{
            message?: { content?: unknown; reasoning_content?: unknown };
          }>;
        };
        const cleaned = extractAssistantText(data?.choices?.[0]?.message, jsonMode);

        if (!cleaned) {
          console.warn("[AI-FALLBACK]", {
            provider: "nvidia-nim",
            model,
            status: res.status,
            latencyMs: Date.now() - startedAt,
            jsonMode,
            outcome: "empty_response",
          });
          throw new AIProviderError(
            "Fallback AI returned an empty response.",
            "API_REQUEST_FAILED",
            502
          );
        }

        console.info("[AI-FALLBACK]", {
          provider: "nvidia-nim",
          model,
          status: res.status,
          latencyMs: Date.now() - startedAt,
          jsonMode,
          outcome: "success",
        });

        return cleaned;
      } catch (err: unknown) {
        if (err instanceof AIProviderError) {
          throw err;
        }

        const timedOut = isTimeoutError(err);
        const status = timedOut ? 408 : 503;
        console.warn("[AI-FALLBACK]", {
          provider: "nvidia-nim",
          model,
          status,
          latencyMs: Date.now() - startedAt,
          jsonMode,
          outcome: timedOut ? "timeout" : "network_error",
        });

        throw new AIProviderError(
          timedOut
            ? "Fallback AI service timed out. Please try again shortly."
            : "Fallback AI service is temporarily unavailable. Please try again shortly.",
          "API_REQUEST_FAILED",
          status
        );
      }
    }
  }

  if (lastRetiredStatus !== null) {
    throw createRetiredModelsError(lastRetiredStatus, true);
  }

  throw new AIProviderError(
    "Fallback AI service is temporarily unavailable. Please try again shortly.",
    "API_REQUEST_FAILED",
    503
  );
}

/**
 * OpenAI-compatible SSE streaming helper for NVIDIA NIM (zero external dependencies).
 * Fails over across configured NIM candidates on HTTP 410/404 and strips `<think>` blocks.
 */
export async function* streamNvidiaNimChatCompletion(
  params: NvidiaNimChatParams
): AsyncGenerator<string, void, unknown> {
  const config = getNvidiaNimConfig();
  if (!config.apiKey) {
    throw new AIProviderError(
      "NVIDIA NIM API key is not configured.",
      "NVIDIA_API_KEY_MISSING",
      503
    );
  }

  if (hasBinaryOrMultimodalParts(params.messages)) {
    throw new AIProviderError(
      "Configured fallback model does not support binary or multimodal attachments.",
      "API_REQUEST_FAILED",
      400
    );
  }

  const candidates = getNvidiaNimModelCandidates(params.model);
  const timeoutMs =
    typeof params.timeoutMs === "number" && Number.isFinite(params.timeoutMs)
      ? Math.min(MAX_NVIDIA_NIM_TIMEOUT_MS, Math.max(MIN_NVIDIA_NIM_TIMEOUT_MS, Math.round(params.timeoutMs)))
      : config.timeoutMs;
  const endpoint = `${config.baseUrl}/chat/completions`;
  const startedAt = Date.now();
  let res: Response | null = null;
  let activeModel = candidates[0];
  let lastRetiredStatus: number | null = null;

  for (let modelIdx = 0; modelIdx < candidates.length; modelIdx++) {
    activeModel = candidates[modelIdx];
    const hasNextCandidate = modelIdx < candidates.length - 1;
    let useDisableThinking = params.disableThinking ?? true;

    for (let attempt = 0; attempt < 2; attempt++) {
      const remainingMs = timeoutMs - (Date.now() - startedAt);
      if (remainingMs < 250) {
        throw new AIProviderError(
          "Fallback AI stream timed out. Please try again shortly.",
          "API_REQUEST_FAILED",
          408
        );
      }

      const body: Record<string, unknown> = {
        model: activeModel,
        messages: params.messages,
        temperature: params.temperature ?? 0.3,
        max_tokens: Math.min(4096, Math.max(64, Math.round(params.maxTokens ?? 3000))),
        stream: true,
      };
      if (useDisableThinking) {
        body.chat_template_kwargs = { enable_thinking: false };
      }

      try {
        res = await fetch(endpoint, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${config.apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(remainingMs),
        });
      } catch (err: unknown) {
        const timedOut = isTimeoutError(err);
        const status = timedOut ? 408 : 503;
        console.warn("[AI-FALLBACK]", {
          provider: "nvidia-nim",
          model: activeModel,
          status,
          latencyMs: Date.now() - startedAt,
          stream: true,
          outcome: timedOut ? "timeout" : "network_error",
        });
        throw new AIProviderError(
          timedOut
            ? "Fallback AI stream timed out. Please try again shortly."
            : "Fallback AI stream is temporarily unavailable. Please try again shortly.",
          "API_REQUEST_FAILED",
          status
        );
      }

      if (res.ok && res.body) {
        break;
      }

      const errText = await res.text().catch(() => "");
      const lowerErr = errText.toLowerCase();

      if (res.status === 410 || res.status === 404) {
        lastRetiredStatus = res.status;
        console.warn(
          res.status === 410
            ? "[AI-FALLBACK] NVIDIA NIM model retired (HTTP 410)"
            : "[AI-FALLBACK] NVIDIA NIM model not found (HTTP 404)",
          {
            provider: "nvidia-nim",
            model: activeModel,
            status: res.status,
            latencyMs: Date.now() - startedAt,
            stream: true,
            outcome: res.status === 410 ? "model_retired" : "model_not_found",
            hasNextCandidate,
          }
        );
        res = null;
        if (hasNextCandidate) break;
        throw createRetiredModelsError(lastRetiredStatus, true);
      }

      if (
        attempt === 0 &&
        useDisableThinking &&
        (res.status === 400 || res.status === 422) &&
        (lowerErr.includes("chat_template_kwargs") ||
          lowerErr.includes("enable_thinking") ||
          lowerErr.includes("extra fields") ||
          lowerErr.includes("unknown parameter") ||
          lowerErr.includes("unrecognized"))
      ) {
        useDisableThinking = false;
        res = null;
        continue;
      }

      console.warn("[AI-FALLBACK]", {
        provider: "nvidia-nim",
        model: activeModel,
        status: res.status || 502,
        latencyMs: Date.now() - startedAt,
        stream: true,
        outcome: "http_error",
      });
      throw new AIProviderError(
        `Fallback AI stream failed (HTTP ${res.status || 502}).`,
        "API_REQUEST_FAILED",
        res.status || 502
      );
    }

    if (res && res.ok && res.body) {
      break;
    }
  }

  if (!res || !res.ok || !res.body) {
    if (lastRetiredStatus !== null) {
      throw createRetiredModelsError(lastRetiredStatus, true);
    }
    throw new AIProviderError(
      "Fallback AI stream is temporarily unavailable.",
      "API_REQUEST_FAILED",
      502
    );
  }

  console.info("[AI-FALLBACK]", {
    provider: "nvidia-nim",
    model: activeModel,
    status: res.status,
    latencyMs: Date.now() - startedAt,
    stream: true,
    outcome: "stream_opened",
  });

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let sseBuffer = "";
  let inThinkBlock = false;

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      sseBuffer += decoder.decode(value, { stream: true });

      const lines = sseBuffer.split(/\r?\n/);
      sseBuffer = lines.pop() ?? "";

      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line.startsWith("data:")) continue;
        const payload = line.slice(5).trim();
        if (!payload || payload === "[DONE]") continue;

        let parsed: { choices?: Array<{ delta?: { content?: unknown } }> };
        try {
          parsed = JSON.parse(payload);
        } catch {
          continue;
        }
        const chunk = parsed?.choices?.[0]?.delta?.content;
        if (typeof chunk !== "string" || !chunk) continue;

        let text = chunk;
        let out = "";
        while (text.length > 0) {
          if (inThinkBlock) {
            const endIdx = text.toLowerCase().indexOf("</think>");
            if (endIdx === -1) {
              text = "";
            } else {
              text = text.slice(endIdx + "</think>".length);
              inThinkBlock = false;
            }
          } else {
            const startIdx = text.toLowerCase().indexOf("<think");
            if (startIdx === -1) {
              out += text;
              text = "";
            } else {
              out += text.slice(0, startIdx);
              const closeAngle = text.indexOf(">", startIdx);
              text = closeAngle === -1 ? "" : text.slice(closeAngle + 1);
              inThinkBlock = true;
            }
          }
        }
        if (out) yield out;
      }
    }
  } finally {
    reader.releaseLock();
  }
}
