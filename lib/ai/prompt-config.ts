import {
  resolveCanonicalModelId,
  normalizeExplanationDepth,
  type CanonicalAIModelId,
  type ExplanationDepth,
} from "./model-registry";
import { SYSTEM_PROMPT as BASE_PLAN_SYSTEM_PROMPT } from "./prompts";
import { TUTOR_STRICT_SCOPE_DIRECTIVE } from "./tutor-guardrails";
import {
  UNTRUSTED_CONTENT_SECURITY_RULE,
  wrapUntrustedInput,
} from "./output-validation";

export type AIFeaturePromptKind = "summary" | "quiz" | "flashcards" | "plan";

export interface ModelExecutionProfile {
  canonicalModelId: CanonicalAIModelId;
  geminiModel: string;
  geminiFallbackModel: string;
  thinkingBudget: number;
  fallbackThinkingBudget: number;
  temperature: number;
  anthropicModel: string;
  tutorMaxOutputTokens: Record<ExplanationDepth, number>;
  featureMaxOutputTokens: Record<AIFeaturePromptKind, number>;
}

export interface GenerationCallConfig {
  geminiModel: string;
  geminiFallbackModel: string;
  thinkingBudget: number;
  fallbackThinkingBudget: number;
  maxOutputTokens: number;
  temperature: number;
  anthropicModel: string;
}

export const MODEL_EXECUTION_CONFIG: Record<
  CanonicalAIModelId,
  ModelExecutionProfile
> = {
  fast: {
    canonicalModelId: "fast",
    geminiModel: "gemini-2.5-flash-lite",
    geminiFallbackModel: "gemini-2.5-flash",
    thinkingBudget: 0,
    fallbackThinkingBudget: 0,
    temperature: 0.3,
    anthropicModel: "claude-3-5-haiku-20241022",
    tutorMaxOutputTokens: {
      beginner: 1024,
      intermediate: 1536,
      advanced: 2048,
    },
    featureMaxOutputTokens: {
      summary: 1200,
      quiz: 2048,
      flashcards: 1536,
      plan: 2500,
    },
  },
  advance: {
    canonicalModelId: "advance",
    geminiModel: "gemini-2.5-flash",
    geminiFallbackModel: "gemini-2.5-flash",
    thinkingBudget: 4096,
    fallbackThinkingBudget: 4096,
    temperature: 0.25,
    anthropicModel: "claude-3-5-sonnet-20241022",
    tutorMaxOutputTokens: {
      beginner: 1792,
      intermediate: 2816,
      advanced: 4096,
    },
    featureMaxOutputTokens: {
      summary: 2400,
      quiz: 3600,
      flashcards: 2800,
      plan: 4000,
    },
  },
  thinking: {
    canonicalModelId: "thinking",
    geminiModel: "gemini-2.5-pro",
    geminiFallbackModel: "gemini-2.5-flash",
    thinkingBudget: 16384,
    fallbackThinkingBudget: 24576,
    temperature: 0.2,
    anthropicModel: "claude-3-7-sonnet-20250219",
    tutorMaxOutputTokens: {
      beginner: 2560,
      intermediate: 4096,
      advanced: 6144,
    },
    featureMaxOutputTokens: {
      summary: 4096,
      quiz: 6144,
      flashcards: 4096,
      plan: 6144,
    },
  },
};

export function getModelExecutionProfile(modelId?: string): ModelExecutionProfile {
  const canonicalId = resolveCanonicalModelId(modelId);
  return MODEL_EXECUTION_CONFIG[canonicalId];
}

export function getTutorGenerationConfig(
  modelId?: string,
  mode?: ExplanationDepth | string
): GenerationCallConfig {
  const profile = getModelExecutionProfile(modelId);
  const depth = normalizeExplanationDepth(mode);
  return {
    geminiModel: profile.geminiModel,
    geminiFallbackModel: profile.geminiFallbackModel,
    thinkingBudget: profile.thinkingBudget,
    fallbackThinkingBudget: profile.fallbackThinkingBudget,
    maxOutputTokens: profile.tutorMaxOutputTokens[depth],
    temperature: profile.temperature,
    anthropicModel: profile.anthropicModel,
  };
}

export function getFeatureGenerationConfig(
  modelId: string | undefined,
  feature: AIFeaturePromptKind
): GenerationCallConfig {
  const profile = getModelExecutionProfile(modelId);
  return {
    geminiModel: profile.geminiModel,
    geminiFallbackModel: profile.geminiFallbackModel,
    thinkingBudget: profile.thinkingBudget,
    fallbackThinkingBudget: profile.fallbackThinkingBudget,
    maxOutputTokens: profile.featureMaxOutputTokens[feature],
    temperature: profile.temperature,
    anthropicModel: profile.anthropicModel,
  };
}

const TUTOR_DEPTH_INSTRUCTIONS: Record<ExplanationDepth, string> = {
  beginner: `EXPLANATION DEPTH: BEGINNER
- Lead with clear, plain-language intuition before formal details.
- Include one natural, relatable everyday analogy woven into the explanation.
- Keep steps short and easy to follow, defining any necessary technical term right away in simple words.`,

  intermediate: `EXPLANATION DEPTH: INTERMEDIATE
- Give a clear conceptual explanation with core formulas, rules, or principles and what each symbol represents.
- Include a concise worked example when applying a method, formula, or problem-solving concept.
- Briefly note common exam mistakes or misconceptions where relevant.`,

  advanced: `EXPLANATION DEPTH: ADVANCED
- Provide a rigorous first-principles derivation or formal proof structure when relevant to the question.
- Use exact domain/mathematical notation, assumptions, and boundary conditions.
- Highlight edge cases, failure modes, and cross-topic connections for exam-grade depth.
- For substantive conceptual or exam questions, end with 2 concise self-check questions with brief hints or answers.`,
};

const TUTOR_RESPONSE_STYLE_DIRECTIVE = `RESPONSE STYLE & STRUCTURE:
- Start immediately with the answer on the very first sentence. Never open with self-introductions, canned greetings, filler preambles (e.g., "Here is a structured breakdown", "Let's look at..."), or generic sign-offs.
- Match structure to the question:
  * Simple factual or definition questions: answer directly in 1–2 concise paragraphs of natural prose, adding short bullets only if they genuinely help scanning.
  * Complex, multi-step, or exam questions: use crisp headings, numbered steps, or compact tables only where they add clarity.
- Avoid decorative horizontal rules (---) between sections and avoid generic textbook headers like "Overview" or "Understanding X".
- Keep LaTeX math formatting clean ($...$ inline, $$...$$ block) when equations help, and keep openings smooth and natural when read aloud.

POSITIVE STYLE EXAMPLES:
- User: "What is a cryptograph?"
  Assistant: "A cryptograph is a cipher or secret code used to scramble a message so only someone with the key can read it. The word can also refer to the encrypted message itself (ciphertext) or a device used to encode and decode text—modern cryptography builds on this idea with mathematical algorithms rather than simple letter swaps."
- User: "Why do we divide by n-1 in sample variance?"
  Assistant: "Because a sample's mean is estimated from that same data, the observations sit slightly closer to it than to the true population mean. Dividing by $n - 1$ instead of $n$ (Bessel's correction) removes that downward bias so the sample variance doesn't systematically underestimate the real spread."`;

const TUTOR_MODEL_QUALITY_DIRECTIVES: Record<CanonicalAIModelId, string> = {
  fast: `QUALITY TIER (Fast):
- Be crisp, accurate, and easy to scan. Minimize filler while preserving clarity and correctness.`,

  advance: `QUALITY TIER (Advance):
- Reason carefully through every intermediate step before writing the response.
- Deliver thorough, exam-oriented clarity with explicit step justifications and nuanced distinctions.`,

  thinking: `QUALITY TIER (Thinking):
- Perform deep first-principles reasoning and internal verification of every formula, unit, edge case, and logical transition.
- Provide exhaustive, publication/honors-exam precision with zero fluff, anticipating follow-up questions and subtle counterexamples.`,
};

/**
 * Builds structurally delimited untrusted subject/topic metadata for placement
 * inside user messages — never inside system instructions (AI-01).
 */
export function buildTutorMetadataContext(params: {
  subjectName?: string;
  topicName?: string;
}): string {
  const parts: string[] = [];
  if (params.subjectName?.trim()) {
    parts.push(
      `Subject Context:\n${wrapUntrustedInput("untrusted_student_subject", params.subjectName.trim().slice(0, 200))}`
    );
  }
  if (params.topicName?.trim()) {
    parts.push(
      `Topic Context:\n${wrapUntrustedInput("untrusted_student_topic", params.topicName.trim().slice(0, 300))}`
    );
  }
  return parts.join("\n\n");
}

export function buildTutorSystemPrompt(params: {
  modelId?: string;
  mode?: ExplanationDepth | string;
}): string {
  const canonicalId = resolveCanonicalModelId(params.modelId);
  const depth = normalizeExplanationDepth(params.mode);

  return [
    `You are the OUT-STAND AI Tutor, a direct, knowledgeable study assistant.`,
    TUTOR_STRICT_SCOPE_DIRECTIVE,
    UNTRUSTED_CONTENT_SECURITY_RULE,
    TUTOR_RESPONSE_STYLE_DIRECTIVE,
    TUTOR_DEPTH_INSTRUCTIONS[depth],
    TUTOR_MODEL_QUALITY_DIRECTIVES[canonicalId],
  ].join("\n\n");
}

const NOTE_SUMMARY_TIER_GUIDANCE: Record<CanonicalAIModelId, string> = {
  fast: `Tier Guidance (Fast): Produce a clean, concise 2-3 sentence summary, essential key concepts, crisp definitions, and practical exam tips.`,
  advance: `Tier Guidance (Advance): Produce a thorough, exam-structured synthesis with rich key takeaways, precise definitions including context/scope, and actionable exam tips highlighting common traps.`,
  thinking: `Tier Guidance (Thinking): Produce an exhaustive, high-precision synthesis capturing subtle distinctions, boundary/edge cases, formal definitions, prerequisite links, and high-yield exam pitfalls with zero fluff.`,
};

export function buildNoteSummarySystemPrompt(modelId?: string): string {
  const canonicalId = resolveCanonicalModelId(modelId);
  return `You are an expert academic study assistant. Summarize the user's study note into structured JSON.
${NOTE_SUMMARY_TIER_GUIDANCE[canonicalId]}
${UNTRUSTED_CONTENT_SECURITY_RULE}

Return ONLY valid raw JSON matching this exact structure (no markdown fences or commentary):
{
  "summary": "Overview of the study note.",
  "keyConcepts": ["Concept 1", "Concept 2"],
  "definitions": [{"term": "Term 1", "definition": "Definition 1"}],
  "examTips": ["Important tip for exam"]
}`;
}

const QUIZ_TIER_GUIDANCE: Record<CanonicalAIModelId, string> = {
  fast: `Tier Guidance (Fast): Write clean, accurate questions with unambiguous options and concise explanations.`,
  advance: `Tier Guidance (Advance): Write thorough, exam-structured questions with plausible, nuanced distractors that test conceptual discrimination, plus clear step-by-step explanations addressing why the correct option works.`,
  thinking: `Tier Guidance (Thinking): Write high-precision, exam-grade questions covering deep application, edge cases, and multi-step reasoning, with diagnostic distractors targeting specific student misconceptions and rigorous, self-contained explanations with zero fluff.`,
};

export function buildQuizSystemPrompt(params: {
  modelId?: string;
  count?: number;
  difficulty?: string;
}): string {
  const canonicalId = resolveCanonicalModelId(params.modelId);
  const count = params.count || 5;
  const difficulty = params.difficulty || "MEDIUM";

  return `Generate a ${count}-question study quiz (${difficulty} difficulty).
${QUIZ_TIER_GUIDANCE[canonicalId]}
${UNTRUSTED_CONTENT_SECURITY_RULE}

Return ONLY a valid raw JSON array (no markdown fences or extra text):
[
  {
    "question": "Question text?",
    "type": "MCQ",
    "options": ["Option A", "Option B", "Option C", "Option D"],
    "answer": "Option A",
    "explanation": "Explanation of why this is correct."
  }
]`;
}

const FLASHCARDS_TIER_GUIDANCE: Record<CanonicalAIModelId, string> = {
  fast: `Tier Guidance (Fast): Create clean, concise active-recall flashcards with direct front prompts and crisp back answers.`,
  advance: `Tier Guidance (Advance): Create thorough, exam-structured active-recall flashcards focusing on key mechanisms, distinctions, and high-yield takeaways.`,
  thinking: `Tier Guidance (Thinking): Create exhaustive, high-precision active-recall flashcards covering edge cases, conditions/assumptions, subtle distinctions, and dense zero-fluff exam synthesis.`,
};

export function buildFlashcardsSystemPrompt(params: {
  modelId?: string;
  count?: number;
}): string {
  const canonicalId = resolveCanonicalModelId(params.modelId);
  const count = params.count || 5;

  return `Generate ${count} revision flashcards.
${FLASHCARDS_TIER_GUIDANCE[canonicalId]}
${UNTRUSTED_CONTENT_SECURITY_RULE}

Return ONLY a valid raw JSON array (no markdown fences or extra text):
[
  { "front": "Concept/Question", "back": "Clear concise answer" }
]`;
}

const STUDY_PLAN_TIER_GUIDANCE: Record<CanonicalAIModelId, string> = {
  fast: `5. TIER GUIDANCE (Fast): Produce a clean, balanced 7-day plan respecting all daily limits and priority rules.`,
  advance: `5. TIER GUIDANCE (Advance): Produce a thorough, exam-structured 7-day plan with thoughtful prerequisite sequencing, balanced spaced-review interleaving, and specific actionable reasons on each task.`,
  thinking: `5. TIER GUIDANCE (Thinking): Produce an exhaustive, high-precision 7-day schedule optimizing exam urgency, confidence gaps, prerequisite dependencies, edge-case time constraints, and strategic STUDY/PRACTICE/REVIEW allocation with zero fluff.`,
};

export function buildStudyPlanSystemPrompt(modelId?: string): string {
  const canonicalId = resolveCanonicalModelId(modelId);
  return `${BASE_PLAN_SYSTEM_PROMPT}\n${STUDY_PLAN_TIER_GUIDANCE[canonicalId]}`;
}
