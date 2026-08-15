/**
 * model-registry.ts
 *
 * Server-only model registry module.
 * Re-exports all client-safe definitions from model-registry.shared.ts
 * and adds server-only functions that depend on Prisma.
 *
 * CLIENT COMPONENTS MUST NOT IMPORT THIS FILE.
 * Use "@/lib/ai/model-registry.shared" instead.
 */

import { prisma } from "@/lib/prisma";

// Re-export everything from the shared module so existing server-side
// imports (API routes, server components) continue to work unchanged.
export {
  type SubscriptionTier,
  type AIModelDefinition,
  type CreditPack,
  TIER_LEVELS,
  SUBSCRIPTION_ENTITLEMENTS,
  CREDIT_PACKS,
  DEFAULT_AI_MODELS,
  isTierAuthorized,
  getModelDefinition,
} from "./model-registry.shared";

import type { AIModelDefinition, SubscriptionTier } from "./model-registry.shared";
import { DEFAULT_AI_MODELS } from "./model-registry.shared";

// ────────────────────────── Server-Only Functions ──────────────────────────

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
