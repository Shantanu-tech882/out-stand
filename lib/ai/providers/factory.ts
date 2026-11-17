import {
  AIProvider,
  AIProviderError,
  TutorChatMessage,
  NoteSummaryResult,
  GeneratedQuizQuestion,
  GeneratedFlashcard,
} from "./types";
import { AnthropicProvider } from "./anthropic-provider";
import { NvidiaNimProvider } from "./nvidia-provider";
import { GeminiProvider } from "./gemini-provider";
import { getModelDefinition, type AIModelDefinition } from "../model-registry";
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
    return getModelDefinition("smartstudy-gemini");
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
    fn: (provider: AIProvider) => Promise<T>
  ): Promise<T> {
    try {
      const res = await fn(this.primary);
      this.lastUsedProvider = this.primary;
      return res;
    } catch (err: unknown) {
      if (this.fallback) {
        const errMsg = err instanceof Error ? err.message : String(err);
        const errStatus = (err as AIProviderError)?.status;

        if (
          this.primaryName === "NVIDIA_NIM" &&
          (errStatus === 401 ||
            errStatus === 403 ||
            errStatus === 410 ||
            errMsg.includes("403") ||
            errMsg.includes("401") ||
            errMsg.includes("410") ||
            errMsg.includes("end of life") ||
            errMsg.includes("Authorization"))
        ) {
          markNvidiaAuthFailed();
        }

        console.warn(
          `[AI-PROVIDER-RUNTIME-FAILOVER] Primary provider '${this.primaryName}' failed during '${operationName}' (${errMsg}). Retrying on fallback provider '${this.fallbackName || "fallback"}'...`
        );
        const res = await fn(this.fallback);
        this.lastUsedProvider = this.fallback;
        return res;
      }
      throw err;
    }
  }

  generateTutorResponse(params: {
    messages: TutorChatMessage[];
    subjectName?: string;
    topicName?: string;
    mode?: "beginner" | "intermediate" | "advanced";
  }): Promise<string> {
    return this.executeWithFallback("generateTutorResponse", (p) =>
      p.generateTutorResponse(params)
    );
  }

  generateNoteSummary(noteContent: string): Promise<NoteSummaryResult> {
    return this.executeWithFallback("generateNoteSummary", (p) =>
      p.generateNoteSummary(noteContent)
    );
  }

  generateQuiz(params: {
    subjectName?: string;
    topicName?: string;
    noteContent?: string;
    count?: number;
    difficulty?: string;
  }): Promise<GeneratedQuizQuestion[]> {
    return this.executeWithFallback("generateQuiz", (p) =>
      p.generateQuiz(params)
    );
  }

  generateFlashcards(params: {
    subjectName?: string;
    topicName?: string;
    noteContent?: string;
    count?: number;
  }): Promise<GeneratedFlashcard[]> {
    return this.executeWithFallback("generateFlashcards", (p) =>
      p.generateFlashcards(params)
    );
  }

  generateStudyPlan(context: PlanningContextInput): Promise<AIPlanResponse> {
    return this.executeWithFallback("generateStudyPlan", (p) =>
      p.generateStudyPlan(context)
    );
  }
}

export function getAIProvider(modelId?: string): AIProvider {
  const modelDef = getModelDefinition(modelId);

  const hasGemini = isKeyConfigured(process.env.GEMINI_API_KEY);
  // If NVIDIA auth previously failed with 401/403, do not attempt NVIDIA again
  const hasNvidia =
    isKeyConfigured(process.env.NVIDIA_API_KEY) && !failedAuthProviders.has("NVIDIA_NIM");
  const hasAnthropic = isKeyConfigured(process.env.ANTHROPIC_API_KEY);

  // If NONE of the provider API keys are configured, fail closed with the requested provider's missing key error
  if (!hasGemini && !hasNvidia && !hasAnthropic) {
    if (modelDef.provider === "GEMINI") {
      throw new AIProviderError(
        "Gemini API key is missing. Please set GEMINI_API_KEY in your environment.",
        "GEMINI_API_KEY_MISSING"
      );
    }
    if (modelDef.provider === "NVIDIA_NIM") {
      throw new AIProviderError(
        "NVIDIA NIM API key is missing. Please set NVIDIA_API_KEY in your environment.",
        "NVIDIA_API_KEY_MISSING"
      );
    }
    throw new AIProviderError(
      "Anthropic API key is missing. Please set ANTHROPIC_API_KEY in your environment.",
      "ANTHROPIC_API_KEY_MISSING"
    );
  }

  // Determine effective provider:
  // If the requested provider's key is present, use it directly.
  // Otherwise, fall back to an available provider (prefer GEMINI, then NVIDIA_NIM, then ANTHROPIC).
  let effectiveProvider: "GEMINI" | "NVIDIA_NIM" | "ANTHROPIC";

  if (modelDef.provider === "GEMINI" && hasGemini) {
    effectiveProvider = "GEMINI";
  } else if (modelDef.provider === "NVIDIA_NIM" && hasNvidia) {
    effectiveProvider = "NVIDIA_NIM";
  } else if (modelDef.provider === "ANTHROPIC" && hasAnthropic) {
    effectiveProvider = "ANTHROPIC";
  } else {
    // Fallback required: prefer GEMINI, then NVIDIA_NIM, then ANTHROPIC
    if (hasGemini) {
      effectiveProvider = "GEMINI";
    } else if (hasNvidia) {
      effectiveProvider = "NVIDIA_NIM";
    } else {
      effectiveProvider = "ANTHROPIC";
    }
    warnFallbackOnce(modelDef.provider, effectiveProvider);
  }

  // Fallback candidate for runtime failover (prefer Gemini)
  const fallbackProviderInstance = hasGemini ? new GeminiProvider() : null;
  const fallbackProviderName = hasGemini ? "GEMINI" : null;

  if (effectiveProvider === "GEMINI") {
    return new GeminiProvider();
  }

  if (effectiveProvider === "NVIDIA_NIM") {
    const nimModel = "nvidia/llama-3.1-nemotron-70b-instruct";
    const nimProvider = new NvidiaNimProvider(nimModel);
    if (fallbackProviderInstance) {
      return new ResilientAIProvider(
        nimProvider,
        "NVIDIA_NIM",
        fallbackProviderInstance,
        fallbackProviderName
      );
    }
    return nimProvider;
  }

  const anthropicProvider = new AnthropicProvider();
  if (fallbackProviderInstance) {
    return new ResilientAIProvider(
      anthropicProvider,
      "ANTHROPIC",
      fallbackProviderInstance,
      fallbackProviderName
    );
  }
  return anthropicProvider;
}

/**
 * Resolves the effective AIModelDefinition for a model ID based on available API keys.
 * If the requested provider's API key is not configured (or NVIDIA auth failed),
 * it returns the fallback provider's model definition (smartstudy-gemini, 2 credits).
 */
export function getEffectiveModelDefinition(modelId?: string): AIModelDefinition {
  const modelDef = getModelDefinition(modelId);

  const hasGemini = isKeyConfigured(process.env.GEMINI_API_KEY);
  const hasNvidia =
    isKeyConfigured(process.env.NVIDIA_API_KEY) && !failedAuthProviders.has("NVIDIA_NIM");
  const hasAnthropic = isKeyConfigured(process.env.ANTHROPIC_API_KEY);

  // If requested is Gemini, stays Gemini
  if (modelDef.provider === "GEMINI") {
    return modelDef;
  }

  // If requested is Anthropic but key not configured, fallback to Gemini (prefer) or Nvidia
  if (modelDef.provider === "ANTHROPIC" && !hasAnthropic) {
    if (hasGemini) {
      return getModelDefinition("smartstudy-gemini");
    }
    if (hasNvidia) {
      return getModelDefinition("smartstudy-advanced");
    }
  }

  // If requested is NVIDIA NIM but key not configured or auth failed, fallback to Gemini
  if (modelDef.provider === "NVIDIA_NIM" && !hasNvidia) {
    if (hasGemini) {
      return getModelDefinition("smartstudy-gemini");
    }
  }

  return modelDef;
}

/**
 * Resolves the actual AIModelDefinition that served (or will serve) the request.
 * Prioritizes the provider's runtime report (e.g. if ResilientAIProvider fell back to Gemini),
 * then falls back to static provider key evaluation via getEffectiveModelDefinition.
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
