import {
  AIProvider,
  AIProviderError,
  TutorChatMessage,
  NoteSummaryResult,
  GeneratedQuizQuestion,
  GeneratedFlashcard,
} from "./types";
import type { PlanningContextInput } from "../prompts";
import { buildTutorSystemPrompt } from "../prompt-config";
import type { AIPlanResponse } from "../../validations/ai-plan";
import { getModelDefinition, type AIModelDefinition } from "@smartstudy/shared";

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
        console.error(`[NVIDIA NIM Error] HTTP ${res.status}: ${errText}`);
        throw new AIProviderError(
          `[NVIDIA NIM Error] HTTP ${res.status}: ${errText}`,
          "API_REQUEST_FAILED",
          res.status
        );
      }

      const data = await res.json();
      const text = data.choices?.[0]?.message?.content;
      if (!text) {
        throw new Error("Empty text returned from NVIDIA NIM API.");
      }
      return text.trim();
    } catch (err: unknown) {
      if (err instanceof AIProviderError) throw err;
      console.error("[NVIDIA NIM Exception]", err);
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
      subjectName: params.subjectName,
      topicName: params.topicName,
    });

    return this.callChatCompletions(systemPrompt, params.messages);
  }

  async generateNoteSummary(noteContent: string): Promise<NoteSummaryResult> {
    const systemPrompt = `You are an expert study assistant. Summarize the user's study note into structured JSON.
Return ONLY valid JSON with no markdown tags matching this exact structure:
{
  "summary": "Concise 2-3 sentence overview.",
  "keyConcepts": ["Concept 1", "Concept 2"],
  "definitions": [{"term": "Term 1", "definition": "Definition 1"}],
  "examTips": ["Important tip for exam"]
}`;

    const raw = await this.callChatCompletions(systemPrompt, [
      { role: "user", content: `Study Note Content:\n\n${noteContent}` },
    ]);

    const cleaned = raw.replace(/^```json\s*/, "").replace(/\s*```$/, "");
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
    const count = params.count || 5;
    const difficulty = params.difficulty || "MEDIUM";
    const contextStr = [
      params.subjectName && `Subject: ${params.subjectName}`,
      params.topicName && `Topic: ${params.topicName}`,
      params.noteContent && `Note Text: ${params.noteContent}`,
    ]
      .filter(Boolean)
      .join("\n");

    const systemPrompt = `Generate a ${count}-question study quiz (${difficulty} difficulty).
Return ONLY valid JSON array with no extra markdown text:
[
  {
    "question": "Question text?",
    "type": "MCQ",
    "options": ["Option A", "Option B", "Option C", "Option D"],
    "answer": "Option A",
    "explanation": "Explanation of why this is correct."
  }
]`;

    const raw = await this.callChatCompletions(systemPrompt, [
      { role: "user", content: `Context:\n${contextStr}` },
    ]);

    const cleaned = raw.replace(/^```json\s*/, "").replace(/\s*```$/, "");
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
    const count = params.count || 5;
    const contextStr = [
      params.subjectName && `Subject: ${params.subjectName}`,
      params.topicName && `Topic: ${params.topicName}`,
      params.noteContent && `Note Text: ${params.noteContent}`,
    ]
      .filter(Boolean)
      .join("\n");

    const systemPrompt = `Generate ${count} revision flashcards (front prompt/question, back concise answer).
Return ONLY valid JSON array with no extra text:
[
  { "front": "Concept/Question", "back": "Clear concise answer" }
]`;

    const raw = await this.callChatCompletions(systemPrompt, [
      { role: "user", content: `Context:\n${contextStr}` },
    ]);

    const cleaned = raw.replace(/^```json\s*/, "").replace(/\s*```$/, "");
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
