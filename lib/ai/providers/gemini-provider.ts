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

export class GeminiProvider implements AIProvider {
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

  private async callGeminiApi(
    systemPrompt: string,
    userPrompt: string
  ): Promise<string> {
    const apiKey = this.getApiKey();
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`;
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [{ text: `${systemPrompt}\n\nUser Input:\n${userPrompt}` }],
            },
          ],
        }),
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Gemini API status ${res.status}: ${errText}`);
      }

      const data = await res.json();
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) {
        throw new Error("Empty text returned from Gemini API.");
      }
      return text.trim();
    } catch (err: unknown) {
      if (err instanceof AIProviderError) throw err;
      throw new AIProviderError(
        `Gemini API Request Failed: ${err instanceof Error ? err.message : "Network failure"}`,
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

    const systemPrompt = `You are SmartStudy AI's expert university tutor.${subjectContext}${topicContext}
Target Explanation Depth: ${mode.toUpperCase()} (beginner = simple analogies, intermediate = clear breakdown, advanced = deep formulaic/technical depth).
Be encouraging, structured, concise, and pedagogical. Use markdown formatting.`;

    const conversationStr = params.messages.map((m) => `${m.role.toUpperCase()}: ${m.content}`).join("\n");
    return this.callGeminiApi(systemPrompt, conversationStr);
  }

  async generateNoteSummary(noteContent: string): Promise<NoteSummaryResult> {
    const systemPrompt = `Summarize the user's study note into structured JSON. Return ONLY valid JSON with structure:
{
  "summary": "Concise 2-3 sentence overview.",
  "keyConcepts": ["Concept 1", "Concept 2"],
  "definitions": [{"term": "Term 1", "definition": "Definition 1"}],
  "examTips": ["Important tip for exam"]
}`;

    const raw = await this.callGeminiApi(systemPrompt, `Note Content:\n${noteContent}`);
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

    const systemPrompt = `Generate a ${count}-question study quiz (${difficulty} difficulty). Return ONLY valid JSON array:
[
  {
    "question": "Question text?",
    "type": "MCQ",
    "options": ["Option A", "Option B", "Option C", "Option D"],
    "answer": "Option A",
    "explanation": "Explanation of why this is correct."
  }
]`;

    const raw = await this.callGeminiApi(systemPrompt, `Context:\n${contextStr}`);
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

    const systemPrompt = `Generate ${count} revision flashcards. Return ONLY valid JSON array:
[
  { "front": "Concept/Question", "back": "Clear concise answer" }
]`;

    const raw = await this.callGeminiApi(systemPrompt, `Context:\n${contextStr}`);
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
    const raw = await this.callGeminiApi(SYSTEM_PROMPT, userPrompt);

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
}
