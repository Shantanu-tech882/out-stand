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
import {
  buildFlashcardsSystemPrompt,
  buildNoteSummarySystemPrompt,
  buildQuizSystemPrompt,
  buildStudyPlanSystemPrompt,
  buildTutorMetadataContext,
  buildTutorSystemPrompt,
  getFeatureGenerationConfig,
  getTutorGenerationConfig,
} from "../prompt-config";
import {
  buildDelimitedFeatureContext,
  validateFlashcardsOutput,
  validateNoteSummaryOutput,
  validateQuizQuestionsOutput,
  wrapUntrustedInput,
} from "../output-validation";
import {
  callNvidiaNimChatCompletion,
  getNvidiaNimConfig,
  hasBinaryOrMultimodalParts,
  sanitizeJsonOutput,
} from "../nvidia-nim";
import { wrapAttachmentTextForPrompt } from "../attachments";
import type { AIPlanResponse } from "../../validations/ai-plan";
import {
  getModelDefinition,
  resolveCanonicalModelId,
  type AIModelDefinition,
  type CanonicalAIModelId,
} from "@smartstudy/shared";

export interface NvidiaNimProviderOptions {
  modelId?: string;
  modelName?: string;
}

export class NvidiaNimProvider implements AIProvider {
  public readonly modelId: CanonicalAIModelId;
  private readonly overrideModelName?: string;

  constructor(options?: string | NvidiaNimProviderOptions) {
    if (typeof options === "string") {
      this.modelId = "fast";
      this.overrideModelName = options.trim() || undefined;
    } else {
      this.modelId = resolveCanonicalModelId(options?.modelId ?? "fast");
      this.overrideModelName = options?.modelName?.trim() || undefined;
    }
  }

  private getEffectiveModelName(): string {
    return this.overrideModelName || getNvidiaNimConfig().model;
  }

  async generateTutorResponse(params: {
    messages: TutorChatMessage[];
    attachments?: TutorAttachmentInput[];
    subjectName?: string;
    topicName?: string;
    mode?: "beginner" | "intermediate" | "advanced";
  }): Promise<string> {
    if (hasBinaryOrMultimodalParts(params)) {
      throw new AIProviderError(
        "Configured fallback model does not support binary or multimodal attachments.",
        "API_REQUEST_FAILED",
        400
      );
    }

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

    const sanitizedMessages: Array<{ role: "user" | "assistant"; content: string }> =
      params.messages
        .filter((m) => (m.role === "user" || m.role === "assistant") && m.content?.trim())
        .map((m) => ({
          role: m.role,
          content:
            m.role === "user"
              ? wrapUntrustedInput("untrusted_student_message", m.content.trim())
              : m.content.trim(),
        }));

    if (sanitizedMessages.length === 0) {
      sanitizedMessages.push({
        role: "user",
        content: "Hello! How can you help me study?",
      });
    }

    if (metadataContext) {
      const firstUserIdx = sanitizedMessages.findIndex((m) => m.role === "user");
      if (firstUserIdx >= 0) {
        sanitizedMessages[firstUserIdx].content = `${metadataContext}\n\n${sanitizedMessages[firstUserIdx].content}`;
      } else {
        sanitizedMessages.unshift({ role: "user", content: metadataContext });
      }
    }

    const textAttachments = (params.attachments || []).filter(
      (att): att is Extract<TutorAttachmentInput, { kind: "docx" | "text" }> =>
        att.kind === "docx" || att.kind === "text"
    );
    if (textAttachments.length > 0) {
      const attachmentBlock = textAttachments
        .map((att) => wrapAttachmentTextForPrompt(att))
        .join("\n\n");
      let lastUserIdx = -1;
      for (let i = sanitizedMessages.length - 1; i >= 0; i--) {
        if (sanitizedMessages[i].role === "user") {
          lastUserIdx = i;
          break;
        }
      }
      if (lastUserIdx >= 0) {
        sanitizedMessages[lastUserIdx].content = `${sanitizedMessages[lastUserIdx].content}\n\n${attachmentBlock}`;
      } else {
        sanitizedMessages.push({ role: "user", content: attachmentBlock });
      }
    }

    return callNvidiaNimChatCompletion({
      model: this.getEffectiveModelName(),
      messages: [{ role: "system", content: systemPrompt }, ...sanitizedMessages],
      temperature: callConfig.temperature,
      maxTokens: callConfig.maxOutputTokens,
      disableThinking: this.modelId !== "thinking",
    });
  }

  async generateNoteSummary(noteContent: string): Promise<NoteSummaryResult> {
    const systemPrompt = buildNoteSummarySystemPrompt(this.modelId);
    const callConfig = getFeatureGenerationConfig(this.modelId, "summary");
    const delimitedNote = wrapUntrustedInput(
      "untrusted_student_note",
      noteContent.trim().slice(0, 30_000)
    );

    const raw = await callNvidiaNimChatCompletion({
      model: this.getEffectiveModelName(),
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: `Study Note:\n${delimitedNote}` },
      ],
      temperature: callConfig.temperature,
      maxTokens: callConfig.maxOutputTokens,
      jsonMode: true,
    });

    const cleaned = sanitizeJsonOutput(raw);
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
    if (hasBinaryOrMultimodalParts(params)) {
      throw new AIProviderError(
        "Configured fallback model does not support binary or multimodal attachments.",
        "API_REQUEST_FAILED",
        400
      );
    }

    const contextStr = buildDelimitedFeatureContext(params);
    const systemPrompt = buildQuizSystemPrompt({
      modelId: this.modelId,
      count: params.count,
      difficulty: params.difficulty,
    });
    const callConfig = getFeatureGenerationConfig(this.modelId, "quiz");

    const raw = await callNvidiaNimChatCompletion({
      model: this.getEffectiveModelName(),
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: `Study Context:\n${contextStr}` },
      ],
      temperature: callConfig.temperature,
      maxTokens: callConfig.maxOutputTokens,
      jsonMode: true,
    });

    const cleaned = sanitizeJsonOutput(raw);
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
    if (hasBinaryOrMultimodalParts(params)) {
      throw new AIProviderError(
        "Configured fallback model does not support binary or multimodal attachments.",
        "API_REQUEST_FAILED",
        400
      );
    }

    const contextStr = buildDelimitedFeatureContext(params);
    const systemPrompt = buildFlashcardsSystemPrompt({
      modelId: this.modelId,
      count: params.count,
    });
    const callConfig = getFeatureGenerationConfig(this.modelId, "flashcards");

    const raw = await callNvidiaNimChatCompletion({
      model: this.getEffectiveModelName(),
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: `Study Context:\n${contextStr}` },
      ],
      temperature: callConfig.temperature,
      maxTokens: callConfig.maxOutputTokens,
      jsonMode: true,
    });

    const cleaned = sanitizeJsonOutput(raw);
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
        "API_REQUEST_FAILED",
        400
      );
    }

    const systemPrompt = buildStudyPlanSystemPrompt(this.modelId);
    const callConfig = getFeatureGenerationConfig(this.modelId, "plan");
    const userPrompt = buildPlanningUserPrompt(context);

    const raw = await callNvidiaNimChatCompletion({
      model: this.getEffectiveModelName(),
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      temperature: callConfig.temperature,
      maxTokens: callConfig.maxOutputTokens,
      jsonMode: true,
    });

    const cleaned = sanitizeJsonOutput(raw);
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(cleaned);
    } catch {
      throw new AIProviderError(
        "Fallback AI returned a study plan that could not be parsed as valid JSON.",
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

  getActualProviderName(): "NVIDIA_NIM" {
    return "NVIDIA_NIM";
  }
}
