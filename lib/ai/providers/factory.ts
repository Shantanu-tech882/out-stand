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
import { getModelDefinition } from "../model-registry";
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
  constructor(
    private primary: AIProvider,
    private primaryName: string,
    private fallback?: AIProvider | null,
    private fallbackName?: string | null
  ) {}

  private async executeWithFallback<T>(
    operationName: string,
    fn: (provider: AIProvider) => Promise<T>
  ): Promise<T> {
    try {
      return await fn(this.primary);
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
        return await fn(this.fallback);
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
