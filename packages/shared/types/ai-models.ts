/**
 * @smartstudy/shared - ai-models.ts
 *
 * Client-safe model registry definitions and subscription tiers.
 * Pure TypeScript types, constants, and validation helpers.
 * Shared across Web, Mobile (iOS/Android), and Backend.
 */

// ────────────────────────── Types ──────────────────────────

export type SubscriptionTier = "FREE" | "PRO" | "ULTRA";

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
      "Access to Advance Thinking Model",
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
    id: "smartstudy-fast",
    provider: "NVIDIA_NIM",
    displayName: "SmartStudy Fast",
    description: "Fast everyday study help & quick Q&A",
    capability: "FAST",
    creditCost: 1,
    available: true,
    requiredTier: "FREE",
  },
  {
    id: "smartstudy-gemini",
    provider: "GEMINI",
    displayName: "SmartStudy Flash (Gemini)",
    description: "High speed reasoning and document processing",
    capability: "FAST",
    creditCost: 2,
    available: true,
    requiredTier: "FREE",
  },
  {
    id: "smartstudy-advanced",
    provider: "NVIDIA_NIM",
    displayName: "SmartStudy Advanced",
    description: "Deeper academic breakdowns & concept synthesis",
    capability: "ADVANCED",
    creditCost: 3,
    available: true,
    requiredTier: "PRO",
  },
  {
    id: "smartstudy-reasoning",
    provider: "ANTHROPIC",
    displayName: "SmartStudy Reasoning (Claude 3.5)",
    description: "Complex problem solving & exam preparation",
    capability: "REASONING",
    creditCost: 8,
    available: true,
    requiredTier: "ULTRA",
  },
];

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

export function getModelDefinition(modelId?: string): AIModelDefinition {
  const model = DEFAULT_AI_MODELS.find((m) => m.id === modelId);
  return model || DEFAULT_AI_MODELS[0];
}
