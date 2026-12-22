import {
  AIProvider,
  AIProviderError,
  TutorAttachmentInput,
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
  buildTutorMetadataContext,
  buildTutorSystemPrompt,
  getFeatureGenerationConfig,
  getModelExecutionProfile,
  getTutorGenerationConfig,
} from "../prompt-config";
import { extractJsonText } from "./gemini-provider";
import {
  buildDelimitedFeatureContext,
  validateFlashcardsOutput,
  validateNoteSummaryOutput,
  validateQuizQuestionsOutput,
  wrapUntrustedInput,
} from "../output-validation";

export class AnthropicProvider implements AIProvider {
  public readonly modelId: CanonicalAIModelId;

  constructor(modelId: string = "thinking") {
    this.modelId = resolveCanonicalModelId(modelId);
  }

  private getApiKey(): string {
    const key = process.env.ANTHROPIC_API_KEY;
    if (!key || !key.trim()) {
      throw new AIProviderError(
        "Anthropic API key is missing. Please set ANTHROPIC_API_KEY in your environment.",
        "ANTHROPIC_API_KEY_MISSING"
      );
    }
    return key.trim();
  }

  private async callMessagesApi(
    systemPrompt: string,
    messages: Array<{ role: "user" | "assistant"; content: string }>,
    options?: { maxTokens?: number; temperature?: number; model?: string }
  ): Promise<string> {
    const apiKey = this.getApiKey();
    const profile = getModelExecutionProfile(this.modelId);
    const maxTokens = options?.maxTokens ?? profile.tutorMaxOutputTokens.intermediate;
    const temperature = options?.temperature ?? profile.temperature;
    const anthropicModel = options?.model ?? profile.anthropicModel;
    const timeoutMs =
      this.modelId === "thinking" || maxTokens >= 4096 ? 45_000 : 30_000;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => {
      controller.abort(
        new Error(`Anthropic API request timed out after ${timeoutMs}ms`)
      );
    }, timeoutMs);

    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          model: anthropicModel,
          max_tokens: maxTokens,
          temperature,
          system: systemPrompt,
          messages,
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Anthropic API status ${res.status}: ${errText}`);
      }

      const data = await res.json();
      const text = data.content?.[0]?.text;
      if (typeof text !== "string" || !text.trim()) {
        throw new Error("Empty text content returned from Anthropic API.");
      }
      return text.trim();
    } catch (err: unknown) {
      if (err instanceof AIProviderError) throw err;
      throw new AIProviderError(
        `API Request Failed: ${err instanceof Error ? err.message : "Network failure"}`,
        "API_REQUEST_FAILED"
      );
    } finally {
      clearTimeout(timeoutId);
    }
  }

  async generateTutorResponse(params: {
    messages: TutorChatMessage[];
    attachments?: TutorAttachmentInput[];
    subjectName?: string;
    topicName?: string;
    mode?: "beginner" | "intermediate" | "advanced";
  }): Promise<string> {
    const mode = params.mode || "intermediate";
    const systemPrompt = buildTutorSystemPrompt({
      modelId: this.modelId,
      mode,
    });
    const metadataContext = buildTutorMetadataContext({
      subjectName: params.subjectName,
      topicName: params.topicName,
    });
    const callConfig = getTutorGenerationConfig(this.modelId, mode);

    const apiMessages = params.messages
      .filter((m) => m.role === "user" || m.role === "assistant")
      .map((m) => ({
        role: m.role as "user" | "assistant",
        content:
          m.role === "user"
            ? wrapUntrustedInput("untrusted_student_message", m.content)
            : m.content,
      }));

    if (metadataContext) {
      const firstUserIdx = apiMessages.findIndex((m) => m.role === "user");
      if (firstUserIdx >= 0) {
        apiMessages[firstUserIdx].content = `${metadataContext}\n\n${apiMessages[firstUserIdx].content}`;
      } else {
        apiMessages.unshift({ role: "user", content: metadataContext });
      }
    }

    return this.callMessagesApi(systemPrompt, apiMessages, {
      maxTokens: callConfig.maxOutputTokens,
      temperature: callConfig.temperature,
      model: callConfig.anthropicModel,
    });
  }

  async generateNoteSummary(noteContent: string): Promise<NoteSummaryResult> {
    const systemPrompt = buildNoteSummarySystemPrompt(this.modelId);
    const callConfig = getFeatureGenerationConfig(this.modelId, "summary");
    const delimitedNote = wrapUntrustedInput(
      "untrusted_student_note",
      noteContent.trim().slice(0, 30_000)
    );

    const raw = await this.callMessagesApi(
      systemPrompt,
      [{ role: "user", content: `Study Note:\n${delimitedNote}` }],
      {
        maxTokens: callConfig.maxOutputTokens,
        temperature: callConfig.temperature,
        model: callConfig.anthropicModel,
      }
    );

    const cleaned = extractJsonText(raw);
    let parsed: unknown;
    try {
      parsed = JSON.parse(cleaned);
    } catch {
      throw new AIProviderError(
        "Failed to parse note summary response as JSON.",
        "JSON_PARSE_ERROR"
      );
    }
    return validateNoteSummaryOutput(parsed);
  }

  async generateQuiz(params: {
    subjectName?: string;
    topicName?: string;
    noteContent?: string;
    count?: number;
    difficulty?: string;
  }): Promise<GeneratedQuizQuestion[]> {
    const contextStr = buildDelimitedFeatureContext(params);

    const systemPrompt = buildQuizSystemPrompt({
      modelId: this.modelId,
      count: params.count,
      difficulty: params.difficulty,
    });
    const callConfig = getFeatureGenerationConfig(this.modelId, "quiz");

    const raw = await this.callMessagesApi(
      systemPrompt,
      [{ role: "user", content: `Study Context:\n${contextStr}` }],
      {
        maxTokens: callConfig.maxOutputTokens,
        temperature: callConfig.temperature,
        model: callConfig.anthropicModel,
      }
    );

    const cleaned = extractJsonText(raw);
    let parsed: unknown;
    try {
      parsed = JSON.parse(cleaned);
    } catch {
      throw new AIProviderError(
        "Failed to parse quiz response as JSON.",
        "JSON_PARSE_ERROR"
      );
    }
    return validateQuizQuestionsOutput(parsed);
  }

  async generateFlashcards(params: {
    subjectName?: string;
    topicName?: string;
    noteContent?: string;
    count?: number;
  }): Promise<GeneratedFlashcard[]> {
    const contextStr = buildDelimitedFeatureContext(params);

    const systemPrompt = buildFlashcardsSystemPrompt({
      modelId: this.modelId,
      count: params.count,
    });
    const callConfig = getFeatureGenerationConfig(this.modelId, "flashcards");

    const raw = await this.callMessagesApi(
      systemPrompt,
      [{ role: "user", content: `Study Context:\n${contextStr}` }],
      {
        maxTokens: callConfig.maxOutputTokens,
        temperature: callConfig.temperature,
        model: callConfig.anthropicModel,
      }
    );

    const cleaned = extractJsonText(raw);
    let parsed: unknown;
    try {
      parsed = JSON.parse(cleaned);
    } catch {
      throw new AIProviderError(
        "Failed to parse flashcard response as JSON.",
        "JSON_PARSE_ERROR"
      );
    }
    return validateFlashcardsOutput(parsed);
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
    const raw = await this.callMessagesApi(
      systemPrompt,
      [{ role: "user", content: userPrompt }],
      {
        maxTokens: callConfig.maxOutputTokens,
        temperature: callConfig.temperature,
        model: callConfig.anthropicModel,
      }
    );

    const cleaned = extractJsonText(raw);

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(cleaned);
    } catch {
      throw new AIProviderError(
        "Claude API returned a study plan that could not be parsed as valid JSON.",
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

  getActualProviderName(): "ANTHROPIC" {
    return "ANTHROPIC";
  }
}
