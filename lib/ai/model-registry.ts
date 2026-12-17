/**
 * model-registry.ts
 *
 * Server-only model registry module.
 * Re-exports all client-safe definitions from @smartstudy/shared
 * and adds server-only functions that depend on Prisma.
 *
 * CLIENT COMPONENTS MUST NOT IMPORT THIS FILE.
 * Use "@/lib/ai/model-registry.shared" or "@smartstudy/shared" instead.
 */

import { prisma } from "@/lib/prisma";

// Re-export everything from the shared module so existing server-side
// imports (API routes, server components) continue to work unchanged.
export {
  type SubscriptionTier,
  type CanonicalAIModelId,
  type ExplanationDepth,
  type AIFeatureType,
  type CanonicalAIFeatureKey,
  type AIModelDefinition,
  type CreditPack,
  type CreditCalculationInput,
  type CreditCalculationResult,
  TIER_LEVELS,
  SUBSCRIPTION_ENTITLEMENTS,
  CREDIT_PACKS,
  DEFAULT_AI_MODELS,
  AI_FEATURE_LABELS,
  TUTOR_CREDIT_MATRIX,
  FEATURE_GENERATION_CREDITS,
  TUTOR_CONTEXT_SURCHARGE_THRESHOLDS,
  isTierAuthorized,
  resolveCanonicalModelId,
  resolveCanonicalFeatureKey,
  getAIFeatureLabel,
  isKnownOrLegacyModelId,
  getModelDefinition,
  normalizeExplanationDepth,
  computeTutorContextLength,
  calculateCreditCost,
} from "@smartstudy/shared";

import type { AIModelDefinition } from "@smartstudy/shared";
import { DEFAULT_AI_MODELS } from "@smartstudy/shared";

// ────────────────────────── Server-Only Functions ──────────────────────────

/**
 * Returns strictly the 3 canonical tier models (Fast, Advance, Thinking) in tier order.
 * If matching canonical IDs exist in AIModelRegistry, preserves their `available` flag
 * while enforcing canonical display names, providers, capabilities, and required tiers.
 */
export async function getActiveModels(): Promise<AIModelDefinition[]> {
  try {
    const dbModels = await prisma.aIModelRegistry.findMany({
      where: {
        id: { in: DEFAULT_AI_MODELS.map((m) => m.id) },
      },
    });

    if (dbModels.length === 0) {
      return DEFAULT_AI_MODELS;
    }

    const dbById = new Map(dbModels.map((m) => [m.id, m]));
    return DEFAULT_AI_MODELS.map((canonical) => {
      const dbRow = dbById.get(canonical.id);
      if (!dbRow) return canonical;
      return {
        ...canonical,
        available: dbRow.available,
      };
    }).filter((m) => m.available);
  } catch {
    return DEFAULT_AI_MODELS;
  }
}
