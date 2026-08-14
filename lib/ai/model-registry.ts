import { prisma } from "@/lib/prisma";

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
}

export const SUBSCRIPTION_ENTITLEMENTS: Record<
  SubscriptionTier,
  { monthlyCredits: number; name: string }
> = {
  FREE: { monthlyCredits: 100, name: "Free" },
  PRO: { monthlyCredits: 1000, name: "Pro" },
  ULTRA: { monthlyCredits: 5000, name: "Ultra" },
};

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

export async function getActiveModels(): Promise<AIModelDefinition[]> {
  try {
    const dbModels = await prisma.aIModelRegistry.findMany({
      where: { available: true },
      orderBy: { creditCost: "asc" },
    });

    if (dbModels.length === 0) {
      return DEFAULT_AI_MODELS;
    }

    return dbModels.map((m) => ({
      id: m.id,
      provider: m.provider as any,
      displayName: m.displayName,
      description: m.description,
      capability: m.capability as any,
      creditCost: m.creditCost,
      available: m.available,
      requiredTier: m.requiredTier as SubscriptionTier,
    }));
  } catch {
    return DEFAULT_AI_MODELS;
  }
}

export function getModelDefinition(modelId?: string): AIModelDefinition {
  const model = DEFAULT_AI_MODELS.find((m) => m.id === modelId);
  return model || DEFAULT_AI_MODELS[0];
}
