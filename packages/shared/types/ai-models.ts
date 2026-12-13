/**
 * @smartstudy/shared - ai-models.ts
 *
 * Client-safe model registry definitions, subscription tiers, and deterministic
 * credit cost calculation rules.
 * Pure TypeScript types, constants, and validation helpers.
 * Shared across Web, Mobile (iOS/Android), and Backend.
 */

// ────────────────────────── Types ──────────────────────────

export type SubscriptionTier = "FREE" | "PRO" | "ULTRA";

export type CanonicalAIModelId = "fast" | "advance" | "thinking";

export type ExplanationDepth = "beginner" | "intermediate" | "advanced";

export type AIFeatureType =
  | "TUTOR"
  | "SUMMARIZE"
  | "SUMMARY"
  | "QUIZ"
  | "FLASHCARDS"
  | "FLASHCARD"
  | "PLAN";

export type CanonicalAIFeatureKey =
  | "TUTOR"
  | "SUMMARY"
  | "QUIZ"
  | "FLASHCARDS"
  | "PLAN";

export const AI_FEATURE_LABELS: Record<CanonicalAIFeatureKey, string> = {
  TUTOR: "AI Study Tutor",
  SUMMARY: "Note Summarizer",
  QUIZ: "Quiz Generator",
  FLASHCARDS: "Flashcards Generator",
  PLAN: "Study Plan Generator",
};

const LEGACY_FEATURE_KEY_MAP: Record<string, CanonicalAIFeatureKey> = {
  TUTOR: "TUTOR",
  SUMMARY: "SUMMARY",
  SUMMARIZE: "SUMMARY",
  QUIZ: "QUIZ",
  QUIZZES: "QUIZ",
  FLASHCARDS: "FLASHCARDS",
  FLASHCARD: "FLASHCARDS",
  PLAN: "PLAN",
};

export function resolveCanonicalFeatureKey(feature?: string): CanonicalAIFeatureKey {
  if (!feature || typeof feature !== "string") return "TUTOR";
  const normalized = feature.trim().toUpperCase();
  return LEGACY_FEATURE_KEY_MAP[normalized] || "TUTOR";
}

export function getAIFeatureLabel(feature?: string): string {
  return AI_FEATURE_LABELS[resolveCanonicalFeatureKey(feature)];
}

export interface AIModelDefinition {
  id: string;
  provider: "NVIDIA_NIM" | "ANTHROPIC" | "GEMINI";
  displayName: string;
  description: string;
  capability: "FAST" | "ADVANCED" | "REASONING" | "PREMIUM";
  creditCost: number;
  available: boolean;
  requiredTier: SubscriptionTier;
  isAuthorized?: boolean;
}

export interface CreditPack {
  id: string;
  credits: number;
  priceInr: number;
  pricePaise?: number;
  priceUsd: number;
  title: string;
  popular?: boolean;
}

export interface CreditCalculationInput {
  modelId?: string;
  feature?: AIFeatureType | string;
  explanationDepth?: ExplanationDepth | string;
  contextLength?: number;
}

export interface CreditCalculationResult {
  modelDef: AIModelDefinition;
  canonicalModelId: CanonicalAIModelId;
  feature: string;
  explanationDepth: ExplanationDepth;
  contextLength: number;
  baseCredits: number;
  contextSurcharge: number;
  totalCredits: number;
}

// ────────────────────────── Constants ──────────────────────────

export const TIER_LEVELS: Record<SubscriptionTier, number> = {
  FREE: 1,
  PRO: 2,
  ULTRA: 3,
};

export const SUBSCRIPTION_ENTITLEMENTS: Record<
  SubscriptionTier,
  {
    monthlyCredits: number;
    name: string;
    priceInr: number;
    pricePaise?: number;
    priceUsd: number;
    description: string;
    features: string[];
  }
> = {
  FREE: {
    monthlyCredits: 10,
    name: "Free Starter",
    priceInr: 0,
    pricePaise: 0,
    priceUsd: 0,
    description: "Everyday essentials for foundational coursework",
    features: [
      "10 AI Credits / month",
      "Access to Fast model",
      "Interactive AI Study Tutor",
      "Flashcards & Spaced Repetition",
      "Practice Quiz Generator",
      "Course Note Summarization",
    ],
  },
  PRO: {
    monthlyCredits: 500,
    name: "Pro Scholar",
    priceInr: 399,
    pricePaise: 39900,
    priceUsd: 5,
    description: "Deep academic breakdowns & accelerated revision",
    features: [
      "500 AI Credits / month",
      "Access to Advance model",
      "All Free features included",
      "Higher rate limits & priority response",
      "Complex exam synthesis & breakdown",
      "Persistent extra credit rollovers",
    ],
  },
  ULTRA: {
    monthlyCredits: 1000,
    name: "Ultra Researcher",
    priceInr: 899,
    pricePaise: 89900,
    priceUsd: 12,
    description: "State-of-the-art reasoning for demanding college syllabi",
    features: [
      "1,000 AI Credits / month",
      "Access to Thinking model",
      "All Pro & Free models unlocked",
      "Maximum context depth & formulaic derivations",
      "Unlimited test generation capacity",
      "Highest priority execution lane",
    ],
  },
};

export const CREDIT_PACKS: CreditPack[] = [
  {
    id: "pack-50",
    credits: 50,
    priceInr: 100,
    pricePaise: 10000,
    priceUsd: 1.49,
    title: "+50 AI Credits",
  },
  {
    id: "pack-100",
    credits: 100,
    priceInr: 200,
    pricePaise: 20000,
    priceUsd: 2.99,
    title: "+100 AI Credits",
  },
  {
    id: "pack-200",
    credits: 200,
    priceInr: 350,
    pricePaise: 35000,
    priceUsd: 4.99,
    title: "+200 AI Credits",
    popular: true,
  },
  {
    id: "pack-500",
    credits: 500,
    priceInr: 800,
    pricePaise: 80000,
    priceUsd: 10.99,
    title: "+500 AI Credits",
  },
];

export const DEFAULT_AI_MODELS: AIModelDefinition[] = [
  {
    id: "fast",
    provider: "GEMINI",
    displayName: "Fast",
    description: "Low-latency study help and concise summaries",
    capability: "FAST",
    creditCost: 2,
    available: true,
    requiredTier: "FREE",
  },
  {
    id: "advance",
    provider: "GEMINI",
    displayName: "Advance",
    description: "Balanced reasoning for deeper explanations and structured revision",
    capability: "ADVANCED",
    creditCost: 4,
    available: true,
    requiredTier: "PRO",
  },
  {
    id: "thinking",
    provider: "GEMINI",
    displayName: "Thinking",
    description: "Deepest first-principles reasoning and rigorous exam synthesis",
    capability: "REASONING",
    creditCost: 5,
    available: true,
    requiredTier: "ULTRA",
  },
];

export const TUTOR_CREDIT_MATRIX: Record<
  CanonicalAIModelId,
  Record<ExplanationDepth, number>
> = {
  fast: {
    beginner: 1,
    intermediate: 2,
    advanced: 4,
  },
  advance: {
    beginner: 2,
    intermediate: 4,
    advanced: 6,
  },
  thinking: {
    beginner: 3,
    intermediate: 5,
    advanced: 8,
  },
};

export const FEATURE_GENERATION_CREDITS: Record<CanonicalAIModelId, number> = {
  fast: 2,
  advance: 4,
  thinking: 5,
};

export const TUTOR_CONTEXT_SURCHARGE_THRESHOLDS = {
  MEDIUM_CHARS: 2000,
  LARGE_CHARS: 6000,
} as const;

const LEGACY_MODEL_ID_MAP: Record<string, CanonicalAIModelId> = {
  fast: "fast",
  "smartstudy-fast": "fast",
  "smartstudy-gemini": "fast",
  advance: "advance",
  advanced: "advance",
  "smartstudy-advance": "advance",
  "smartstudy-advanced": "advance",
  thinking: "thinking",
  reasoning: "thinking",
  "smartstudy-thinking": "thinking",
  "smartstudy-reasoning": "thinking",
};

// ────────────────────────── Pure Functions ──────────────────────────

export function isTierAuthorized(
  userTier: SubscriptionTier,
  requiredTier: SubscriptionTier,
  isAdmin = false
): boolean {
  if (isAdmin) return true;
  const userLevel = TIER_LEVELS[userTier] || 1;
  const requiredLevel = TIER_LEVELS[requiredTier] || 1;
  return userLevel >= requiredLevel;
}

export function resolveCanonicalModelId(modelId?: string): CanonicalAIModelId {
  if (!modelId || typeof modelId !== "string") {
    return "fast";
  }
  const normalized = modelId.trim().toLowerCase();
  return LEGACY_MODEL_ID_MAP[normalized] || "fast";
}

export function isKnownOrLegacyModelId(modelId?: string): boolean {
  if (!modelId || typeof modelId !== "string") return false;
  return Boolean(LEGACY_MODEL_ID_MAP[modelId.trim().toLowerCase()]);
}

export function getModelDefinition(modelId?: string): AIModelDefinition {
  const canonicalId = resolveCanonicalModelId(modelId);
  return DEFAULT_AI_MODELS.find((m) => m.id === canonicalId) || DEFAULT_AI_MODELS[0];
}

export function normalizeExplanationDepth(depth?: string): ExplanationDepth {
  if (!depth || typeof depth !== "string") return "intermediate";
  const normalized = depth.trim().toLowerCase();
  if (normalized === "beginner" || normalized === "intermediate" || normalized === "advanced") {
    return normalized;
  }
  return "intermediate";
}

export function computeTutorContextLength(params: {
  messages: Array<{ role?: string; content?: string }>;
  subjectName?: string | null;
  topicName?: string | null;
}): number {
  const messagesChars = Array.isArray(params.messages)
    ? params.messages.reduce((sum, m) => {
        return sum + (typeof m?.content === "string" ? m.content.trim().length : 0);
      }, 0)
    : 0;
  const subjectChars =
    typeof params.subjectName === "string" ? params.subjectName.trim().length : 0;
  const topicChars =
    typeof params.topicName === "string" ? params.topicName.trim().length : 0;
  return messagesChars + subjectChars + topicChars;
}

export function calculateCreditCost(
  input: CreditCalculationInput
): CreditCalculationResult {
  const canonicalModelId = resolveCanonicalModelId(input.modelId);
  const modelDef = getModelDefinition(canonicalModelId);
  const feature = (input.feature || "TUTOR").trim().toUpperCase();
  const explanationDepth = normalizeExplanationDepth(input.explanationDepth);
  const contextLength = Math.max(0, Math.floor(input.contextLength || 0));

  if (feature === "TUTOR") {
    const baseCredits = TUTOR_CREDIT_MATRIX[canonicalModelId][explanationDepth];
    let contextSurcharge = 0;

    if (canonicalModelId === "advance") {
      if (contextLength > TUTOR_CONTEXT_SURCHARGE_THRESHOLDS.MEDIUM_CHARS) {
        contextSurcharge = 1;
      }
    } else if (canonicalModelId === "thinking") {
      if (contextLength > TUTOR_CONTEXT_SURCHARGE_THRESHOLDS.LARGE_CHARS) {
        contextSurcharge = 2;
      } else if (contextLength > TUTOR_CONTEXT_SURCHARGE_THRESHOLDS.MEDIUM_CHARS) {
        contextSurcharge = 1;
      }
    }

    return {
      modelDef,
      canonicalModelId,
      feature,
      explanationDepth,
      contextLength,
      baseCredits,
      contextSurcharge,
      totalCredits: baseCredits + contextSurcharge,
    };
  }

  const baseCredits = FEATURE_GENERATION_CREDITS[canonicalModelId];
  return {
    modelDef,
    canonicalModelId,
    feature,
    explanationDepth,
    contextLength,
    baseCredits,
    contextSurcharge: 0,
    totalCredits: baseCredits,
  };
}
