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

import type { AIModelDefinition, CanonicalAIModelId } from "@smartstudy/shared";
import {
  DEFAULT_AI_MODELS,
  isKnownOrLegacyModelId,
  resolveCanonicalModelId,
} from "@smartstudy/shared";

// ────────────────────────── Server-Only Functions ──────────────────────────

const ALL_CANONICAL_MODEL_IDS: CanonicalAIModelId[] = DEFAULT_AI_MODELS.map(
  (m) => m.id as CanonicalAIModelId
);

/**
 * Resolves the server-side env allowlist from ENABLED_AI_MODELS.
 * - Unset or blank: all canonical tier models are env-enabled.
 * - Set to comma-separated IDs (canonical or legacy): strictly allow only recognized entries.
 * - Set to unknown/none values only: returns an empty set (fail closed).
 */
export function getEnvAllowedModelIds(): Set<CanonicalAIModelId> {
  const raw = process.env.ENABLED_AI_MODELS;
  if (raw === undefined || raw.trim() === "") {
    return new Set<CanonicalAIModelId>(ALL_CANONICAL_MODEL_IDS);
  }

  const allowed = new Set<CanonicalAIModelId>();
  for (const part of raw.split(",")) {
    const token = part.trim();
    if (!token) continue;
    if (isKnownOrLegacyModelId(token)) {
      allowed.add(resolveCanonicalModelId(token));
    }
  }
  return allowed;
}

export function isModelEnabledByEnv(modelId: string): boolean {
  if (!isKnownOrLegacyModelId(modelId)) return false;
  return getEnvAllowedModelIds().has(resolveCanonicalModelId(modelId));
}

/**
 * Single server-side source of truth for enabled AI models (env allowlist + DB availability).
 * Powers GET /api/ai/models, GET /api/user/subscription, and runtime AI route validation.
 */
export async function getActiveModels(): Promise<AIModelDefinition[]> {
  const envAllowed = getEnvAllowedModelIds();
  const envCandidates = DEFAULT_AI_MODELS.filter((m) =>
    envAllowed.has(m.id as CanonicalAIModelId)
  );

  if (envCandidates.length === 0) {
    return [];
  }

  try {
    const dbModels = await prisma.aIModelRegistry.findMany({
      where: {
        id: { in: envCandidates.map((m) => m.id) },
      },
    });

    if (dbModels.length === 0) {
      return envCandidates;
    }

    const dbById = new Map(dbModels.map((m) => [m.id, m]));
    return envCandidates
      .map((canonical) => {
        const dbRow = dbById.get(canonical.id);
        if (!dbRow) return canonical;
        return {
          ...canonical,
          available: dbRow.available,
        };
      })
      .filter((m) => m.available);
  } catch {
    return envCandidates;
  }
}

export type ModelValidationResult =
  | {
      ok: true;
      modelId: CanonicalAIModelId;
      model: AIModelDefinition;
    }
  | {
      ok: false;
      status: 400 | 403;
      error: string;
      code: "INVALID_MODEL" | "MODEL_DISABLED";
    };

/**
 * Strictly validates a client-supplied AI model ID against the server-side allowlist
 * (canonical/legacy identity check + ENABLED_AI_MODELS env flag + AIModelRegistry.available).
 * Rejects unknown/arbitrary IDs with 400 and disabled models with 403 before credit reservation.
 */
export async function validateRequestedAIModel(
  requestedModelId: unknown
): Promise<ModelValidationResult> {
  let candidateId: CanonicalAIModelId = "fast";

  if (
    requestedModelId !== undefined &&
    requestedModelId !== null &&
    requestedModelId !== ""
  ) {
    if (
      typeof requestedModelId !== "string" ||
      !isKnownOrLegacyModelId(requestedModelId)
    ) {
      return {
        ok: false,
        status: 400,
        error: "Invalid AI model selected.",
        code: "INVALID_MODEL",
      };
    }
    candidateId = resolveCanonicalModelId(requestedModelId);
  }

  const activeModels = await getActiveModels();
  const matched = activeModels.find((m) => m.id === candidateId);

  if (!matched) {
    return {
      ok: false,
      status: 403,
      error: "Selected AI model is currently disabled.",
      code: "MODEL_DISABLED",
    };
  }

  return {
    ok: true,
    modelId: matched.id as CanonicalAIModelId,
    model: matched,
  };
}
