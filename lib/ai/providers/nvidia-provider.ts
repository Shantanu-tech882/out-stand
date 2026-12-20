import {
  AIProvider,
  AIProviderError,
  TutorChatMessage,
  NoteSummaryResult,
  GeneratedQuizQuestion,
  GeneratedFlashcard,
} from "./types";
import type { PlanningContextInput } from "../prompts";
import {
  buildFlashcardsSystemPrompt,
  buildNoteSummarySystemPrompt,
  buildQuizSystemPrompt,
  buildTutorMetadataContext,
  buildTutorSystemPrompt,
} from "../prompt-config";
import {
  buildDelimitedFeatureContext,
  validateFlashcardsOutput,
  validateNoteSummaryOutput,
  validateQuizQuestionsOutput,
  wrapUntrustedInput,
} from "../output-validation";
import { extractJsonText } from "./gemini-provider";
import type { AIPlanResponse } from "../../validations/ai-plan";
import { getModelDefinition, type AIModelDefinition } from "@smartstudy/shared";
import { redactSensitiveText, serializeSafeError } from "@/lib/logging/safe-error";

export class NvidiaNimProvider implements AIProvider {
  private modelName: string;

  constructor(modelName = "nvidia/llama-3.1-nemotron-70b-instruct") {
    this.modelName = modelName;
  }

  private getApiKey(): string {
    const key = process.env.NVIDIA_API_KEY;
    if (!key || !key.trim()) {
      throw new AIProviderError(
        "NVIDIA NIM API key is missing. Please set NVIDIA_API_KEY in your environment.",
        "NVIDIA_API_KEY_MISSING"
      );
    }
    return key.trim();
  }

  private async callChatCompletions(
    systemPrompt: string,
    messages: Array<{ role: "user" | "assistant" | "system"; content: string }>,
    timeoutMs = 30_000
  ): Promise<string> {
    const apiKey = this.getApiKey();
    const controller = new AbortController();
    const timeoutId = setTimeout(() => {
      controller.abort(
        new Error(`NVIDIA NIM API request timed out after ${timeoutMs}ms`)
      );
    }, timeoutMs);

    try {
      const formattedMessages = [
        { role: "system", content: systemPrompt },
        ...messages.map((m) => ({ role: m.role, content: m.content })),
      ];

      const res = await fetch("https://integrate.api.nvidia.com/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: this.modelName,
          messages: formattedMessages,
          temperature: 0.3,
          max_tokens: 3000,
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const errText = await res.text();
        const safeErrText = redactSensitiveText(errText, 200);
        console.error(`[NVIDIA NIM Error] HTTP ${res.status}:`, safeErrText);
        throw new AIProviderError(
          `[NVIDIA NIM Error] HTTP ${res.status}: ${safeErrText}`,
          "API_REQUEST_FAILED",
          res.status
        );
      }

      const data = await res.json();
      const text = data.choices?.[0]?.message?.content;
      if (typeof text !== "string" || !text.trim()) {
        throw new Error("Empty text returned from NVIDIA NIM API.");
      }
      return text.trim();
    } catch (err: unknown) {
      if (err instanceof AIProviderError) throw err;
      console.error("[NVIDIA NIM Exception]", serializeSafeError(err));
      throw new AIProviderError(
        "We are under heavy usage. Please try again shortly or upgrade for priority access.",
        "API_REQUEST_FAILED"
      );
    } finally {
      clearTimeout(timeoutId);
    }
  }

  async generateTutorResponse(params: {
    messages: TutorChatMessage[];
    subjectName?: string;
    topicName?: string;
    mode?: "beginner" | "intermediate" | "advanced";
  }): Promise<string> {
    const mode = params.mode || "intermediate";
    const systemPrompt = buildTutorSystemPrompt({
      modelId: "fast",
      mode,
    });
    const metadataContext = buildTutorMetadataContext({
      subjectName: params.subjectName,
      topicName: params.topicName,
    });

    const sanitizedMessages = params.messages
      .filter((m) => m.role === "user" || m.role === "assistant")
      .map((m) => ({
        role: m.role,
        content:
          m.role === "user"
            ? wrapUntrustedInput("untrusted_student_message", m.content)
            : m.content,
      }));

    if (metadataContext) {
      const firstUserIdx = sanitizedMessages.findIndex((m) => m.role === "user");
      if (firstUserIdx >= 0) {
        sanitizedMessages[firstUserIdx].content = `${metadataContext}\n\n${sanitizedMessages[firstUserIdx].content}`;
      } else {
        sanitizedMessages.unshift({ role: "user", content: metadataContext });
      }
    }

    return this.callChatCompletions(systemPrompt, sanitizedMessages);
  }

  async generateNoteSummary(noteContent: string): Promise<NoteSummaryResult> {
    const systemPrompt = buildNoteSummarySystemPrompt("fast");
    const delimitedNote = wrapUntrustedInput(
      "untrusted_student_note",
      noteContent.trim().slice(0, 30_000)
    );

    const raw = await this.callChatCompletions(systemPrompt, [
      { role: "user", content: `Study Note:\n${delimitedNote}` },
    ]);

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
      modelId: "fast",
      count: params.count,
      difficulty: params.difficulty,
    });

    const raw = await this.callChatCompletions(systemPrompt, [
      { role: "user", content: `Study Context:\n${contextStr}` },
    ]);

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
      modelId: "fast",
      count: params.count,
    });

    const raw = await this.callChatCompletions(systemPrompt, [
      { role: "user", content: `Study Context:\n${contextStr}` },
    ]);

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
    const { SYSTEM_PROMPT, buildPlanningUserPrompt } = await import("../prompts");
    const { aiPlanSchema } = await import("../../validations/ai-plan");

    if (!context.subjects.length || !context.topics.length) {
      throw new AIProviderError(
        "Cannot generate a study plan without active subjects and syllabus topics.",
        "API_REQUEST_FAILED"
      );
    }

    const userPrompt = buildPlanningUserPrompt(context);
    const raw = await this.callChatCompletions(
      SYSTEM_PROMPT,
      [{ role: "user", content: userPrompt }],
      45_000
    );

    let cleaned = raw.trim();
    if (cleaned.startsWith("```json")) {
      cleaned = cleaned.replace(/^```json\s*/, "").replace(/\s*```$/, "");
    } else if (cleaned.startsWith("```")) {
      cleaned = cleaned.replace(/^```\s*/, "").replace(/\s*```$/, "");
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(cleaned);
    } catch {
      throw new AIProviderError(
        "NVIDIA NIM model returned a study plan that could not be parsed as valid JSON.",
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
    return getModelDefinition(
      this.modelName.includes("nemotron") ? "advance" : "fast"
    );
  }

  getActualProviderName(): "NVIDIA_NIM" {
    return "NVIDIA_NIM";
  }
}
