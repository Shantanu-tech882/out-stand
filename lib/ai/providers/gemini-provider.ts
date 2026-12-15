import {
  AIProvider,
  AIProviderError,
  TutorChatMessage,
  NoteSummaryResult,
  GeneratedQuizQuestion,
  GeneratedFlashcard,
} from "./types";
import type { PlanningContextInput } from "../prompts";
import type { AIPlanResponse } from "../../validations/ai-plan";
import {
  getModelDefinition,
  resolveCanonicalModelId,
  type AIModelDefinition,
  type CanonicalAIModelId,
} from "@smartstudy/shared";
import {
  buildFlashcardsSystemPrompt,
  buildNoteSummarySystemPrompt,
  buildQuizSystemPrompt,
  buildStudyPlanSystemPrompt,
  buildTutorSystemPrompt,
  getFeatureGenerationConfig,
  getModelExecutionProfile,
  getTutorGenerationConfig,
  type GenerationCallConfig,
} from "../prompt-config";

/**
 * Strips optional markdown fences (```json ... ``` or ``` ... ```) and extracts clean JSON text.
 */
export function extractJsonText(raw: string): string {
  const trimmed = raw.trim();
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
  if (fenceMatch) {
    return fenceMatch[1].trim();
  }
  return trimmed.replace(/^```json\s*/i, "").replace(/^```\s*/, "").replace(/\s*```$/, "").trim();
}

/**
 * Extracts non-thought answer text from Gemini 2.5 candidate parts.
 */
export function extractGeminiCandidateText(data: unknown): string {
  const parts = (data as any)?.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return "";

  const answerText = parts
    .filter((p: any) => typeof p?.text === "string" && p.thought !== true)
    .map((p: any) => p.text)
    .join("")
    .trim();

  if (answerText) return answerText;

  const anyText = parts.find((p: any) => typeof p?.text === "string")?.text;
  return typeof anyText === "string" ? anyText.trim() : "";
}

export interface GeminiContentItem {
  role: "user" | "model";
  parts: Array<{ text: string }>;
}

export interface GeminiCallOptions {
  model?: string;
  fallbackModel?: string;
  thinkingBudget?: number;
  fallbackThinkingBudget?: number;
  maxOutputTokens?: number;
  temperature?: number;
}

export class GeminiProvider implements AIProvider {
  public readonly modelId: CanonicalAIModelId;

  constructor(modelId: string = "fast") {
    this.modelId = resolveCanonicalModelId(modelId);
  }

  private getApiKey(): string {
    const key = process.env.GEMINI_API_KEY;
    if (!key || !key.trim()) {
      throw new AIProviderError(
        "Gemini API key is missing. Please set GEMINI_API_KEY in your environment.",
        "GEMINI_API_KEY_MISSING"
      );
    }
    return key.trim();
  }

  /**
   * Calls Google Gemini REST API with native multi-turn conversation support,
   * tier-calibrated thinking budgets & output token ceilings, graceful model
   * fallback (e.g. gemini-2.5-pro -> gemini-2.5-flash on 404/429), and
   * built-in exponential backoff retry on HTTP 429 and 503.
   */
  async callGemini(
    systemInstruction: string,
    contents: GeminiContentItem[],
    callOptions?: GeminiCallOptions
  ): Promise<string> {
    const apiKey = this.getApiKey();
    const profile = getModelExecutionProfile(this.modelId);

    let activeModel = callOptions?.model || profile.geminiModel;
    const fallbackModel = callOptions?.fallbackModel ?? profile.geminiFallbackModel;
    let activeThinkingBudget = callOptions?.thinkingBudget ?? profile.thinkingBudget;
    const fallbackThinkingBudget =
      callOptions?.fallbackThinkingBudget ?? profile.fallbackThinkingBudget;
    const maxOutputTokens =
      callOptions?.maxOutputTokens ?? profile.tutorMaxOutputTokens.intermediate;
    const temperature = callOptions?.temperature ?? profile.temperature;

    let includeThinkingConfig = true;
    let hasSwitchedToFallback = activeModel === fallbackModel;
    const maxRetries = 2;
    const maxTotalAttempts = 4;
    let attempt = 0;
    let totalAttempts = 0;
    const timeoutMs =
      this.modelId === "thinking" || maxOutputTokens >= 4096 ? 45_000 : 30_000;

    while (attempt <= maxRetries && totalAttempts < maxTotalAttempts) {
      totalAttempts++;
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${activeModel}:generateContent`;

      const generationConfig: Record<string, unknown> = {
        temperature,
        maxOutputTokens,
      };
      if (includeThinkingConfig) {
        generationConfig.thinkingConfig = {
          thinkingBudget: activeThinkingBudget,
        };
      }

      const body: Record<string, unknown> = {
        contents,
        generationConfig,
      };
      if (systemInstruction && systemInstruction.trim()) {
        body.systemInstruction = {
          parts: [{ text: systemInstruction.trim() }],
        };
      }

      const controller = new AbortController();
      const timeoutId = setTimeout(() => {
        controller.abort(
          new Error(`Gemini API request timed out after ${timeoutMs}ms`)
        );
      }, timeoutMs);

      try {
        const res = await fetch(url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey,
          },
          body: JSON.stringify(body),
          signal: controller.signal,
        });

        if (!res.ok) {
          const errText = await res.text();

          // Graceful fallback from primary tier model (e.g. Pro -> Flash or Flash-Lite -> Flash)
          if (
            !hasSwitchedToFallback &&
            fallbackModel &&
            activeModel !== fallbackModel &&
            (res.status === 404 || res.status === 429 || res.status === 503) &&
            totalAttempts < maxTotalAttempts
          ) {
            console.warn(
              `[GeminiProvider] Model '${activeModel}' returned HTTP ${res.status}. Falling back gracefully to '${fallbackModel}' (thinkingBudget=${fallbackThinkingBudget}).`
            );
            activeModel = fallbackModel;
            activeThinkingBudget = fallbackThinkingBudget;
            hasSwitchedToFallback = true;
            continue;
          }

          // If thinkingConfig is rejected by an older/restricted model variant, retry once without it or on fallback
          if (
            res.status === 400 &&
            includeThinkingConfig &&
            errText.toLowerCase().includes("thinking") &&
            totalAttempts < maxTotalAttempts
          ) {
            if (!hasSwitchedToFallback && fallbackModel && activeModel !== fallbackModel) {
              activeModel = fallbackModel;
              activeThinkingBudget = fallbackThinkingBudget;
              hasSwitchedToFallback = true;
              continue;
            }
            includeThinkingConfig = false;
            continue;
          }

          if (
            (res.status === 429 || res.status === 503) &&
            attempt < maxRetries &&
            totalAttempts < maxTotalAttempts
          ) {
            const delayMs = attempt === 0 ? 1500 : 3000;
            console.warn(
              `[GeminiProvider] HTTP ${res.status} encountered on '${activeModel}'. Retrying in ${delayMs}ms (attempt ${attempt + 1}/${maxRetries})...`
            );
            await new Promise((resolve) => setTimeout(resolve, delayMs));
            attempt++;
            continue;
          }

          throw new AIProviderError(
            `Gemini API status ${res.status}: ${errText}`,
            "API_REQUEST_FAILED",
            res.status
          );
        }

        const data = await res.json();
        const text = extractGeminiCandidateText(data);
        if (!text) {
          throw new AIProviderError(
            "Empty text returned from Gemini API.",
            "API_REQUEST_FAILED",
            500
          );
        }
        return text;
      } catch (err: unknown) {
        if (err instanceof AIProviderError) {
          if (
            (err.status === 429 || err.status === 503) &&
            attempt < maxRetries &&
            totalAttempts < maxTotalAttempts
          ) {
            const delayMs = attempt === 0 ? 1500 : 3000;
            console.warn(
              `[GeminiProvider] Retryable error (${err.message}). Retrying in ${delayMs}ms (attempt ${attempt + 1}/${maxRetries})...`
            );
            await new Promise((resolve) => setTimeout(resolve, delayMs));
            attempt++;
            continue;
          }
          throw err;
        }

        if (attempt < maxRetries && totalAttempts < maxTotalAttempts) {
          const delayMs = attempt === 0 ? 1500 : 3000;
          console.warn(
            `[GeminiProvider] Network exception (${err instanceof Error ? err.message : String(err)}). Retrying in ${delayMs}ms...`
          );
          await new Promise((resolve) => setTimeout(resolve, delayMs));
          attempt++;
          continue;
        }

        throw new AIProviderError(
          `Gemini API Request Failed: ${err instanceof Error ? err.message : "Network failure"}`,
          "API_REQUEST_FAILED"
        );
      } finally {
        clearTimeout(timeoutId);
      }
    }

    throw new AIProviderError(
      "Gemini API call exceeded maximum retries.",
      "API_REQUEST_FAILED",
      503
    );
  }

  private async callGeminiApi(
    systemPrompt: string,
    userPrompt: string,
    callConfig?: GenerationCallConfig
  ): Promise<string> {
    return this.callGemini(
      systemPrompt,
      [
        {
          role: "user",
          parts: [{ text: userPrompt }],
        },
      ],
      callConfig
        ? {
            model: callConfig.geminiModel,
            fallbackModel: callConfig.geminiFallbackModel,
            thinkingBudget: callConfig.thinkingBudget,
            fallbackThinkingBudget: callConfig.fallbackThinkingBudget,
            maxOutputTokens: callConfig.maxOutputTokens,
            temperature: callConfig.temperature,
          }
        : undefined
    );
  }

  async generateTutorResponse(params: {
    messages: TutorChatMessage[];
    subjectName?: string;
    topicName?: string;
    mode?: "beginner" | "intermediate" | "advanced";
  }): Promise<string> {
    const mode = params.mode || "intermediate";
    let systemPrompt = buildTutorSystemPrompt({
      modelId: this.modelId,
      mode,
      subjectName: params.subjectName,
      topicName: params.topicName,
    });
    const callConfig = getTutorGenerationConfig(this.modelId, mode);

    // Process and normalize messages
    const systemParts: string[] = [];
    const rawItems: Array<{ role: "user" | "model"; text: string }> = [];

    for (const m of params.messages) {
      if (!m.content || !m.content.trim()) continue;
      const role = m.role as string;
      if (role === "system") {
        systemParts.push(m.content.trim());
      } else if (role === "assistant" || role === "model") {
        rawItems.push({ role: "model", text: m.content.trim() });
      } else {
        rawItems.push({ role: "user", text: m.content.trim() });
      }
    }

    if (systemParts.length > 0) {
      systemPrompt += `\n\nAdditional Instructions:\n${systemParts.join("\n")}`;
    }

    // Merge consecutive messages of the same role so Gemini never rejects non-alternating turns
    const mergedItems: Array<{ role: "user" | "model"; text: string }> = [];
    for (const item of rawItems) {
      const prev = mergedItems[mergedItems.length - 1];
      if (prev && prev.role === item.role) {
        prev.text = `${prev.text}\n\n${item.text}`;
      } else {
        mergedItems.push({ ...item });
      }
    }

    // Ensure the conversation starts with a 'user' message
    if (mergedItems.length > 0 && mergedItems[0].role === "model") {
      mergedItems.unshift({ role: "user", text: "Hello" });
    }

    // Convert to GeminiContentItem format, ensuring adjacent turns are clean
    const contents: GeminiContentItem[] = [];
    for (const item of mergedItems) {
      const prev = contents[contents.length - 1];
      if (prev && prev.role === item.role) {
        prev.parts[0].text = `${prev.parts[0].text}\n\n${item.text}`;
      } else {
        contents.push({
          role: item.role,
          parts: [{ text: item.text }],
        });
      }
    }

    if (contents.length === 0) {
      contents.push({
        role: "user",
        parts: [{ text: "Hello! How can you help me study?" }],
      });
    }

    return this.callGemini(systemPrompt, contents, {
      model: callConfig.geminiModel,
      fallbackModel: callConfig.geminiFallbackModel,
      thinkingBudget: callConfig.thinkingBudget,
      fallbackThinkingBudget: callConfig.fallbackThinkingBudget,
      maxOutputTokens: callConfig.maxOutputTokens,
      temperature: callConfig.temperature,
    });
  }

  async generateNoteSummary(noteContent: string): Promise<NoteSummaryResult> {
    const systemPrompt = buildNoteSummarySystemPrompt(this.modelId);
    const callConfig = getFeatureGenerationConfig(this.modelId, "summary");

    const raw = await this.callGeminiApi(
      systemPrompt,
      `Note Content:\n${noteContent}`,
      callConfig
    );
    const cleaned = extractJsonText(raw);
    try {
      const parsed = JSON.parse(cleaned);
      return {
        summary: parsed.summary || "Summary unavailable.",
        keyConcepts: Array.isArray(parsed.keyConcepts) ? parsed.keyConcepts : [],
        definitions: Array.isArray(parsed.definitions) ? parsed.definitions : [],
        examTips: Array.isArray(parsed.examTips) ? parsed.examTips : [],
      };
    } catch {
      throw new AIProviderError(
        "Failed to parse note summary response as JSON.",
        "JSON_PARSE_ERROR"
      );
    }
  }

  async generateQuiz(params: {
    subjectName?: string;
    topicName?: string;
    noteContent?: string;
    count?: number;
    difficulty?: string;
  }): Promise<GeneratedQuizQuestion[]> {
    const contextStr = [
      params.subjectName && `Subject: ${params.subjectName}`,
      params.topicName && `Topic: ${params.topicName}`,
      params.noteContent && `Note Text: ${params.noteContent}`,
    ]
      .filter(Boolean)
      .join("\n");

    const systemPrompt = buildQuizSystemPrompt({
      modelId: this.modelId,
      count: params.count,
      difficulty: params.difficulty,
    });
    const callConfig = getFeatureGenerationConfig(this.modelId, "quiz");

    const raw = await this.callGeminiApi(
      systemPrompt,
      `Context:\n${contextStr}`,
      callConfig
    );
    const cleaned = extractJsonText(raw);
    try {
      const parsed = JSON.parse(cleaned);
      if (!Array.isArray(parsed)) throw new Error("Expected JSON array");
      return parsed.map((q) => ({
        question: q.question || "Question",
        type: q.type || "MCQ",
        options: Array.isArray(q.options) ? q.options : [],
        answer: q.answer || "",
        explanation: q.explanation || "",
      }));
    } catch {
      throw new AIProviderError(
        "Failed to parse quiz response as JSON.",
        "JSON_PARSE_ERROR"
      );
    }
  }

  async generateFlashcards(params: {
    subjectName?: string;
    topicName?: string;
    noteContent?: string;
    count?: number;
  }): Promise<GeneratedFlashcard[]> {
    const contextStr = [
      params.subjectName && `Subject: ${params.subjectName}`,
      params.topicName && `Topic: ${params.topicName}`,
      params.noteContent && `Note Text: ${params.noteContent}`,
    ]
      .filter(Boolean)
      .join("\n");

    const systemPrompt = buildFlashcardsSystemPrompt({
      modelId: this.modelId,
      count: params.count,
    });
    const callConfig = getFeatureGenerationConfig(this.modelId, "flashcards");

    const raw = await this.callGeminiApi(
      systemPrompt,
      `Context:\n${contextStr}`,
      callConfig
    );
    const cleaned = extractJsonText(raw);
    try {
      const parsed = JSON.parse(cleaned);
      if (!Array.isArray(parsed)) throw new Error("Expected JSON array");
      return parsed.map((c) => ({
        front: c.front || "Front",
        back: c.back || "Back",
      }));
    } catch {
      throw new AIProviderError(
        "Failed to parse flashcard response as JSON.",
        "JSON_PARSE_ERROR"
      );
    }
  }

  async generateStudyPlan(context: PlanningContextInput): Promise<AIPlanResponse> {
    const { buildPlanningUserPrompt } = await import("../prompts");
    const { aiPlanSchema } = await import("../../validations/ai-plan");

    if (!context.subjects.length || !context.topics.length) {
      throw new AIProviderError(
        "Cannot generate a study plan without active subjects and syllabus topics.",
        "API_REQUEST_FAILED"
      );
    }

    const systemPrompt = buildStudyPlanSystemPrompt(this.modelId);
    const callConfig = getFeatureGenerationConfig(this.modelId, "plan");
    const userPrompt = buildPlanningUserPrompt(context);
    const raw = await this.callGeminiApi(systemPrompt, userPrompt, callConfig);
    const cleaned = extractJsonText(raw);

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(cleaned);
    } catch {
      throw new AIProviderError(
        "Gemini model returned a study plan that could not be parsed as valid JSON.",
        "JSON_PARSE_ERROR"
      );
    }

    const validationResult = aiPlanSchema.safeParse(parsedJson);
    if (!validationResult.success) {
      throw new AIProviderError(
        "Generated study plan did not satisfy required safety and structure validation rules.",
        "SCHEMA_VALIDATION_FAILED"
      );
    }

    return validationResult.data;
  }

  getActualModelDefinition(): AIModelDefinition {
    return getModelDefinition(this.modelId);
  }

  getActualProviderName(): "GEMINI" {
    return "GEMINI";
  }
}
