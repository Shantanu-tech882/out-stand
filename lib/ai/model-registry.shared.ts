/**
 * model-registry.shared.ts
 *
 * Client-safe model registry definitions.
 * This module contains ONLY types, constants, and pure functions that are safe
 * to import from "use client" components. It must NEVER import server-only
 * dependencies (prisma, next/headers, next/server, fs, etc.).
 *
 * Server-only code (getActiveModels, database queries) remains in model-registry.ts.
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
    priceUsd: number;
    description: string;
    features: string[];
  }
> = {
  FREE: {
    monthlyCredits: 100,
    name: "Free Starter",
    priceInr: 0,
    priceUsd: 0,
    description: "Everyday essentials for foundational coursework",
    features: [
      "100 AI Credits / month",
      "Access to SmartStudy Fast (NVIDIA NIM)",
      "Access to SmartStudy Flash (Gemini 1.5)",
      "Interactive AI Study Tutor",
      "Flashcards & Spaced Repetition",
      "Practice Quiz Generator",
      "Course Note Summarization",
    ],
  },
  PRO: {
    monthlyCredits: 1000,
    name: "Pro Scholar",
    priceInr: 499,
    priceUsd: 9,
    description: "Deep academic breakdowns & accelerated revision",
    features: [
      "1,000 AI Credits / month",
      "Access to SmartStudy Advanced (Llama 70B)",
      "All Free features included",
      "Higher rate limits & priority response",
      "Complex exam synthesis & breakdown",
      "Persistent extra credit rollovers",
    ],
  },
  ULTRA: {
    monthlyCredits: 5000,
    name: "Ultra Researcher",
    priceInr: 1499,
    priceUsd: 29,
    description: "State-of-the-art reasoning for demanding college syllabi",
    features: [
      "5,000 AI Credits / month",
      "Access to SmartStudy Reasoning (Claude 3.5 Sonnet)",
      "All Pro & Free models unlocked",
      "Maximum context depth & formulaic derivations",
      "Unlimited test generation capacity",
      "Highest priority execution lane",
    ],
  },
};

export const CREDIT_PACKS: CreditPack[] = [
  {
    id: "pack-100",
    credits: 100,
    priceInr: 99,
    priceUsd: 1.99,
    title: "+100 AI Credits",
  },
  {
    id: "pack-500",
    credits: 500,
    priceInr: 399,
    priceUsd: 5.99,
    title: "+500 AI Credits",
    popular: true,
  },
  {
    id: "pack-1000",
    credits: 1000,
    priceInr: 699,
    priceUsd: 9.99,
    title: "+1,000 AI Credits",
  },
  {
    id: "pack-5000",
    credits: 5000,
    priceInr: 2499,
    priceUsd: 34.99,
    title: "+5,000 AI Credits",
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
