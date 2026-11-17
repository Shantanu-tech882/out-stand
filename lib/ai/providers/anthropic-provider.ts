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
import { getModelDefinition, type AIModelDefinition } from "@smartstudy/shared";

export class AnthropicProvider implements AIProvider {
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
    messages: Array<{ role: "user" | "assistant"; content: string }>
  ): Promise<string> {
    const apiKey = this.getApiKey();
    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          model: "claude-3-5-sonnet-20241022",
          max_tokens: 3000,
          temperature: 0.3,
          system: systemPrompt,
          messages,
        }),
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Anthropic API status ${res.status}: ${errText}`);
      }

      const data = await res.json();
      const text = data.content?.[0]?.text;
      if (!text) {
        throw new Error("Empty text content returned from Anthropic API.");
      }
      return text.trim();
    } catch (err: unknown) {
      if (err instanceof AIProviderError) throw err;
      throw new AIProviderError(
        `API Request Failed: ${err instanceof Error ? err.message : "Network failure"}`,
        "API_REQUEST_FAILED"
      );
    }
  }

  async generateTutorResponse(params: {
    messages: TutorChatMessage[];
    subjectName?: string;
    topicName?: string;
    mode?: "beginner" | "intermediate" | "advanced";
  }): Promise<string> {
    const mode = params.mode || "intermediate";
    const subjectContext = params.subjectName ? ` Subject: ${params.subjectName}.` : "";
    const topicContext = params.topicName ? ` Topic: ${params.topicName}.` : "";

    const systemPrompt = `You are SmartStudy AI's expert university tutor. Help the student master academic concepts.${subjectContext}${topicContext} 
Target Explanation Depth: ${mode.toUpperCase()} (beginner = simple analogies, intermediate = clear conceptual breakdown, advanced = deep technical/formulaic depth).
Be encouraging, structured, concise, and pedagogical. Use markdown formatting with clear headings or bullet points where appropriate.`;

    const apiMessages = params.messages.map((m) => ({
      role: m.role,
      content: m.content,
    }));

    return this.callMessagesApi(systemPrompt, apiMessages);
  }

  async generateNoteSummary(noteContent: string): Promise<NoteSummaryResult> {
    const systemPrompt = `You are an expert study assistant. Summarize the user's study note into structured JSON.
Return ONLY valid JSON matching this exact structure:
{
  "summary": "Concise 2-3 sentence overview.",
  "keyConcepts": ["Concept 1", "Concept 2"],
  "definitions": [{"term": "Term 1", "definition": "Definition 1"}],
  "examTips": ["Important tip for exam"]
}`;

    const raw = await this.callMessagesApi(systemPrompt, [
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
Return ONLY valid JSON matching this structure:
[
  {
    "question": "Question text?",
    "type": "MCQ",
    "options": ["Option A", "Option B", "Option C", "Option D"],
    "answer": "Option A",
    "explanation": "Explanation of why this is correct."
  }
]`;

    const raw = await this.callMessagesApi(systemPrompt, [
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
Return ONLY valid JSON matching this exact structure:
[
  { "front": "Concept/Question", "back": "Clear concise answer" }
]`;

    const raw = await this.callMessagesApi(systemPrompt, [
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
    const raw = await this.callMessagesApi(SYSTEM_PROMPT, [
      { role: "user", content: userPrompt },
    ]);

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
    return getModelDefinition("smartstudy-reasoning");
  }

  getActualProviderName(): "ANTHROPIC" {
    return "ANTHROPIC";
  }
}
