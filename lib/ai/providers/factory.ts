import {
  AIProvider,
  AIProviderError,
  TutorAttachmentInput,
  TutorChatMessage,
  NoteSummaryResult,
  GeneratedQuizQuestion,
  GeneratedFlashcard,
} from "./types";
import { AnthropicProvider } from "./anthropic-provider";
import { NvidiaNimProvider } from "./nvidia-provider";
import { GeminiProvider } from "./gemini-provider";
import {
  hasBinaryOrMultimodalParts,
  isNvidiaNimConfigured,
  isRetryableGeminiFailure,
} from "../nvidia-nim";
import {
  getModelDefinition,
  isKnownOrLegacyModelId,
  isModelEnabledByEnv,
  type AIModelDefinition,
} from "../model-registry";
import type { PlanningContextInput } from "../prompts";
import type { AIPlanResponse } from "../../validations/ai-plan";

const globalForAIProviders = globalThis as unknown as {
  warnedFallbacks?: Set<string>;
  failedAuthProviders?: Set<string>;
};

if (!globalForAIProviders.warnedFallbacks) {
  globalForAIProviders.warnedFallbacks = new Set<string>();
}
if (!globalForAIProviders.failedAuthProviders) {
  globalForAIProviders.failedAuthProviders = new Set<string>();
}

export const warnedFallbacks = globalForAIProviders.warnedFallbacks;
export const failedAuthProviders = globalForAIProviders.failedAuthProviders;

/**
 * Marks NVIDIA NIM authentication as failed in globalThis memory.
 * Caches failure state across Next.js dev reloads so subsequent requests route directly to Gemini without lag.
 */
export function markNvidiaAuthFailed(): void {
  if (!failedAuthProviders.has("NVIDIA_NIM")) {
    failedAuthProviders.add("NVIDIA_NIM");
    console.warn(
      "[AI-PROVIDER-FACTORY] NVIDIA NIM authorization failed (HTTP 401/403). Caching auth failure to route future requests directly to Gemini."
    );
  }
}

export function markNvidiaModelsExhausted(status: number): void {
  if (!failedAuthProviders.has("NVIDIA_NIM")) {
    failedAuthProviders.add("NVIDIA_NIM");
    console.warn(
      `[AI-PROVIDER-FACTORY] All configured NVIDIA NIM models are retired or unavailable (HTTP ${status}). Caching disable to route future requests directly to Gemini.`
    );
  }
}

function handleNvidiaFailure(err: unknown): void {
  const errStatus = (err as AIProviderError)?.status;
  const allUnavailable =
    Boolean((err as { allModelsUnavailable?: boolean })?.allModelsUnavailable);

  if (errStatus === 401 || errStatus === 403) {
    markNvidiaAuthFailed();
    return;
  }

  if (errStatus === 410 || errStatus === 404) {
    console.warn(
      errStatus === 410
        ? "[AI-PROVIDER-FACTORY] NVIDIA NIM model retired (HTTP 410)."
        : "[AI-PROVIDER-FACTORY] NVIDIA NIM model not found (HTTP 404)."
    );
    if (allUnavailable) {
      markNvidiaModelsExhausted(errStatus);
    }
  }
}

export function isNvidiaAuthFailed(): boolean {
  return failedAuthProviders.has("NVIDIA_NIM");
}

/**
 * Test hook: Resets the warning cache and auth failure cache for deterministic tests.
 */
export function __resetProviderFactoryWarnings(): void {
  warnedFallbacks.clear();
  failedAuthProviders.clear();
}

export function __resetNvidiaAuthFailureCache(): void {
  failedAuthProviders.delete("NVIDIA_NIM");
}

function isKeyConfigured(val: string | undefined): boolean {
  return typeof val === "string" && val.trim().length > 0;
}

function isAnthropicPreferredForThinking(): boolean {
  return (
    process.env.AI_THINKING_PROVIDER?.trim().toUpperCase() === "ANTHROPIC"
  );
}

function warnFallbackOnce(requested: string, fallback: string): void {
  const warningKey = `${requested}->${fallback}`;
  if (!warnedFallbacks.has(warningKey)) {
    warnedFallbacks.add(warningKey);
    console.warn(
      `[AI-PROVIDER-FACTORY] API key for requested provider '${requested}' is not configured. Falling back to '${fallback}'.`
    );
  }
}

/**
 * Composite wrapper that attempts execution on a primary provider, and upon runtime failure
 * (such as HTTP 401/403 invalid key, 404, 429, or 5xx), retries on the fallback provider.
 */
export class ResilientAIProvider implements AIProvider {
  private lastUsedProvider: AIProvider;

  constructor(
    private primary: AIProvider,
    private primaryName: string,
    private fallback?: AIProvider | null,
    private fallbackName?: string | null
  ) {
    this.lastUsedProvider = primary;
  }

  getActualModelDefinition(): AIModelDefinition {
    if (
      this.lastUsedProvider &&
      typeof (this.lastUsedProvider as any).getActualModelDefinition === "function"
    ) {
      return (this.lastUsedProvider as any).getActualModelDefinition();
    }
    return getModelDefinition("fast");
  }

  getActualProviderName(): "GEMINI" | "NVIDIA_NIM" | "ANTHROPIC" {
    if (
      this.lastUsedProvider &&
      typeof (this.lastUsedProvider as any).getActualProviderName === "function"
    ) {
      return (this.lastUsedProvider as any).getActualProviderName();
    }
    return "GEMINI";
  }

  private async executeWithFallback<T>(
    operationName: string,
    fn: (provider: AIProvider) => Promise<T>,
    inputPayload?: unknown
  ): Promise<T> {
    try {
      const res = await fn(this.primary);
      this.lastUsedProvider = this.primary;
      return res;
    } catch (err: unknown) {
      if (this.fallback) {
        const errStatus = (err as AIProviderError)?.status;

        if (this.primaryName === "NVIDIA_NIM") {
          handleNvidiaFailure(err);
        }

        if (this.primaryName === "GEMINI" && this.fallbackName === "NVIDIA_NIM") {
          if (hasBinaryOrMultimodalParts(inputPayload)) {
            console.warn("[AI-FALLBACK]", {
              primary: "gemini",
              fallback: "nvidia-nim",
              operation: operationName,
              skipped: true,
              reason: "multimodal_unsupported",
            });
            throw err;
          }

          if (!isRetryableGeminiFailure(err)) {
            console.warn("[AI-FALLBACK]", {
              primary: "gemini",
              fallback: "nvidia-nim",
              operation: operationName,
              skipped: true,
              reason: "non_retryable_error",
              ...(typeof errStatus === "number" ? { status: errStatus } : {}),
            });
            throw err;
          }
        }

        console.warn("[AI-PROVIDER-RUNTIME-FAILOVER]", {
          primary: this.primaryName,
          fallback: this.fallbackName || "fallback",
          operation: operationName,
          ...(typeof errStatus === "number" ? { status: errStatus } : {}),
        });

        try {
          const res = await fn(this.fallback);
          this.lastUsedProvider = this.fallback;
          return res;
        } catch (fallbackErr: unknown) {
          if (this.fallbackName === "NVIDIA_NIM") {
            handleNvidiaFailure(fallbackErr);
          }
          throw fallbackErr;
        }
      }
      throw err;
    }
  }

  generateTutorResponse(params: {
    messages: TutorChatMessage[];
    attachments?: TutorAttachmentInput[];
    subjectName?: string;
    topicName?: string;
    mode?: "beginner" | "intermediate" | "advanced";
  }): Promise<string> {
    return this.executeWithFallback(
      "generateTutorResponse",
      (p) => p.generateTutorResponse(params),
      params
    );
  }

  generateNoteSummary(noteContent: string): Promise<NoteSummaryResult> {
    return this.executeWithFallback(
      "generateNoteSummary",
      (p) => p.generateNoteSummary(noteContent),
      noteContent
    );
  }

  generateQuiz(params: {
    subjectName?: string;
    topicName?: string;
    noteContent?: string;
    count?: number;
    difficulty?: string;
  }): Promise<GeneratedQuizQuestion[]> {
    return this.executeWithFallback(
      "generateQuiz",
      (p) => p.generateQuiz(params),
      params
    );
  }

  generateFlashcards(params: {
    subjectName?: string;
    topicName?: string;
    noteContent?: string;
    count?: number;
  }): Promise<GeneratedFlashcard[]> {
    return this.executeWithFallback(
      "generateFlashcards",
      (p) => p.generateFlashcards(params),
      params
    );
  }

  generateStudyPlan(context: PlanningContextInput): Promise<AIPlanResponse> {
    return this.executeWithFallback(
      "generateStudyPlan",
      (p) => p.generateStudyPlan(context),
      context
    );
  }
}

export function getAIProvider(modelId?: string): AIProvider {
  if (modelId !== undefined && modelId !== null && modelId !== "") {
    if (typeof modelId !== "string" || !isKnownOrLegacyModelId(modelId)) {
      throw new AIProviderError(
        "Invalid AI model selected.",
        "INVALID_MODEL",
        400
      );
    }
  }

  const modelDef = getModelDefinition(modelId);
  if (!isModelEnabledByEnv(modelDef.id)) {
    throw new AIProviderError(
      "Selected AI model is currently disabled.",
      "MODEL_DISABLED",
      403
    );
  }

  const hasGemini = isKeyConfigured(process.env.GEMINI_API_KEY);
  const hasNvidia =
    isNvidiaNimConfigured() && !failedAuthProviders.has("NVIDIA_NIM");
  const hasAnthropic = isKeyConfigured(process.env.ANTHROPIC_API_KEY);
  const preferAnthropicForThinking =
    modelDef.id === "thinking" && isAnthropicPreferredForThinking();

  // Fail closed when no provider API keys are configured
  if (!hasGemini && !hasNvidia && !hasAnthropic) {
    if (preferAnthropicForThinking) {
      throw new AIProviderError(
        "Anthropic API key is missing. Please set ANTHROPIC_API_KEY in your environment.",
        "ANTHROPIC_API_KEY_MISSING"
      );
    }
    throw new AIProviderError(
      "Gemini API key is missing. Please set GEMINI_API_KEY in your environment.",
      "GEMINI_API_KEY_MISSING"
    );
  }

  // Optional Anthropic extensibility for Thinking tier when explicitly enabled
  if (preferAnthropicForThinking) {
    if (hasAnthropic) {
      const anthropicProvider = new AnthropicProvider("thinking");
      if (hasGemini) {
        return new ResilientAIProvider(
          anthropicProvider,
          "ANTHROPIC",
          new GeminiProvider("thinking"),
          "GEMINI"
        );
      }
      return anthropicProvider;
    }

    if (hasGemini) {
      warnFallbackOnce("ANTHROPIC", "GEMINI");
      return hasNvidia
        ? new ResilientAIProvider(
            new GeminiProvider("thinking"),
            "GEMINI",
            new NvidiaNimProvider({ modelId: "thinking" }),
            "NVIDIA_NIM"
          )
        : new GeminiProvider("thinking");
    }
  }

  // Primary unified Gemini routing for Fast, Advance, and Thinking,
  // with automatic server-only NVIDIA NIM failover when configured.
  if (hasGemini) {
    const geminiProvider = new GeminiProvider(modelDef.id);
    if (hasNvidia) {
      return new ResilientAIProvider(
        geminiProvider,
        "GEMINI",
        new NvidiaNimProvider({ modelId: modelDef.id }),
        "NVIDIA_NIM"
      );
    }
    return geminiProvider;
  }

  // Graceful fallback when GEMINI_API_KEY is not configured
  if (modelDef.id === "thinking" && hasAnthropic) {
    warnFallbackOnce("GEMINI", "ANTHROPIC");
    return new AnthropicProvider("thinking");
  }

  if (hasNvidia) {
    warnFallbackOnce("GEMINI", "NVIDIA_NIM");
    return new NvidiaNimProvider({ modelId: modelDef.id });
  }

  warnFallbackOnce("GEMINI", "ANTHROPIC");
  return new AnthropicProvider(modelDef.id);
}

/**
 * Resolves the effective AIModelDefinition for a model ID (normalizing legacy IDs).
 */
export function getEffectiveModelDefinition(modelId?: string): AIModelDefinition {
  return getModelDefinition(modelId);
}

/**
 * Resolves the actual AIModelDefinition that served (or will serve) the request.
 */
export function resolveActualModelDefinition(
  requestedModelId?: string,
  provider?: AIProvider
): AIModelDefinition {
  if (provider && typeof (provider as any).getActualModelDefinition === "function") {
    return (provider as any).getActualModelDefinition();
  }
  return getEffectiveModelDefinition(requestedModelId);
}
