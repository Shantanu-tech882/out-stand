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

export interface GeminiContentItem {
  role: "user" | "model";
  parts: Array<{ text: string }>;
}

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

  /**
   * Calls Google Gemini REST API with native multi-turn conversation support,
   * system instructions, and built-in exponential backoff retry on HTTP 429 and 503.
   */
  async callGemini(
    systemInstruction: string,
    contents: GeminiContentItem[]
  ): Promise<string> {
    const apiKey = this.getApiKey();
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;

    const body: Record<string, unknown> = { contents };
    if (systemInstruction && systemInstruction.trim()) {
      body.systemInstruction = {
        parts: [{ text: systemInstruction.trim() }],
      };
    }

    const maxRetries = 2;
    let attempt = 0;

    while (attempt <= maxRetries) {
      try {
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });

        if (!res.ok) {
          const errText = await res.text();
          if ((res.status === 429 || res.status === 503) && attempt < maxRetries) {
            const delayMs = attempt === 0 ? 1500 : 3000;
            console.warn(
              `[GeminiProvider] HTTP ${res.status} encountered. Retrying in ${delayMs}ms (attempt ${attempt + 1}/${maxRetries})...`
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
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!text) {
          throw new AIProviderError(
            "Empty text returned from Gemini API.",
            "API_REQUEST_FAILED",
            500
          );
        }
        return text.trim();
      } catch (err: unknown) {
        if (err instanceof AIProviderError) {
          if ((err.status === 429 || err.status === 503) && attempt < maxRetries) {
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

        if (attempt < maxRetries) {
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
    userPrompt: string
  ): Promise<string> {
    return this.callGemini(systemPrompt, [
      {
        role: "user",
        parts: [{ text: userPrompt }],
      },
    ]);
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

    let systemPrompt = `You are SmartStudy AI's expert university tutor.${subjectContext}${topicContext}
Target Explanation Depth: ${mode.toUpperCase()} (beginner = simple analogies, intermediate = clear breakdown, advanced = deep formulaic/technical depth).
Be encouraging, structured, concise, and pedagogical. Use markdown formatting.`;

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

    return this.callGemini(systemPrompt, contents);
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
    return getModelDefinition("smartstudy-gemini");
  }

  getActualProviderName(): "GEMINI" {
    return "GEMINI";
  }
}
