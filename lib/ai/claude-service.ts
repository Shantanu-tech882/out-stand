import {
  SYSTEM_PROMPT,
  buildPlanningUserPrompt,
  type PlanningContextInput,
} from "./prompts";
import { aiPlanSchema, type AIPlanResponse } from "../validations/ai-plan";
import { getAIProvider } from "./providers/factory";

export class AIPlanGenerationError extends Error {
  constructor(
    message: string,
    public code:
      | "ANTHROPIC_API_KEY_MISSING"
      | "API_REQUEST_FAILED"
      | "JSON_PARSE_ERROR"
      | "SCHEMA_VALIDATION_FAILED"
      | "NO_SUBJECTS_OR_TOPICS"
  ) {
    super(message);
    this.name = "AIPlanGenerationError";
  }
}

export async function generateStudyPlanWithClaude(
  context: PlanningContextInput
): Promise<AIPlanResponse> {
  const apiKey = process.env.ANTHROPIC_API_KEY;

  if (!apiKey || !apiKey.trim()) {
    // If Gemini or NVIDIA is configured, fall back via the unified provider factory
    if (process.env.GEMINI_API_KEY?.trim() || process.env.NVIDIA_API_KEY?.trim()) {
      const fallbackProvider = getAIProvider("smartstudy-reasoning");
      return fallbackProvider.generateStudyPlan(context);
    }

    throw new AIPlanGenerationError(
      "Anthropic API key is missing. Please configure ANTHROPIC_API_KEY in your server environment.",
      "ANTHROPIC_API_KEY_MISSING"
    );
  }

  if (!context.subjects.length || !context.topics.length) {
    throw new AIPlanGenerationError(
      "Cannot generate a study plan without active subjects and syllabus topics.",
      "NO_SUBJECTS_OR_TOPICS"
    );
  }

  const userPrompt = buildPlanningUserPrompt(context);

  let rawResponseText = "";
  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": apiKey.trim(),
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: "claude-3-5-sonnet-20241022",
        max_tokens: 4000,
        temperature: 0.2,
        system: SYSTEM_PROMPT,
        messages: [{ role: "user", content: userPrompt }],
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error("Claude API HTTP error:", res.status, errText);
      throw new Error(`Claude API returned status ${res.status}`);
    }

    const data = await res.json();
    const contentBlock = data.content?.[0];
    if (contentBlock?.type === "text" && contentBlock?.text) {
      rawResponseText = contentBlock.text;
    } else {
      throw new Error("Unexpected empty content structure from Claude API");
    }
  } catch (err: unknown) {
    if (err instanceof AIPlanGenerationError) throw err;
    throw new AIPlanGenerationError(
      `Failed to communicate with Claude API: ${
        err instanceof Error ? err.message : "Network error"
      }`,
      "API_REQUEST_FAILED"
    );
  }

  // Sanitize Markdown JSON fences if model output included any
  let cleanedText = rawResponseText.trim();
  if (cleanedText.startsWith("```json")) {
    cleanedText = cleanedText.replace(/^```json\s*/, "").replace(/\s*```$/, "");
  } else if (cleanedText.startsWith("```")) {
    cleanedText = cleanedText.replace(/^```\s*/, "").replace(/\s*```$/, "");
  }

  // Parse JSON
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(cleanedText);
  } catch (err) {
    console.error("Failed to parse Claude JSON response:", cleanedText);
    throw new AIPlanGenerationError(
      "Claude API returned a response that could not be parsed as valid JSON.",
      "JSON_PARSE_ERROR"
    );
  }

  // Validate Schema with Zod
  const validationResult = aiPlanSchema.safeParse(parsedJson);
  if (!validationResult.success) {
    console.error(
      "Zod schema validation failed for Claude response:",
      validationResult.error.flatten()
    );
    throw new AIPlanGenerationError(
      "Generated study plan did not satisfy required safety and structure validation rules.",
      "SCHEMA_VALIDATION_FAILED"
    );
  }

  return validationResult.data;
}
