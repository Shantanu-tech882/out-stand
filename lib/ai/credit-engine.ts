import { prisma } from "@/lib/prisma";
import { getUserSubscription, UserEntitlementStatus } from "./subscription-engine";
import {
  getModelDefinition,
  AIModelDefinition,
  SubscriptionTier,
  isTierAuthorized,
} from "./model-registry";

export interface CreditValidationResult {
  allowed: boolean;
  errorCode?: "UNAUTHORIZED_MODEL_TIER" | "INSUFFICIENT_CREDITS" | "RATE_LIMIT_EXCEEDED";
  errorMessage?: string;
  modelDef: AIModelDefinition;
  userSub: UserEntitlementStatus;
}

export async function validateAndReserveCredit(
  userId: string,
  modelId?: string,
  userEmail?: string | null
): Promise<CreditValidationResult> {
  const userSub = await getUserSubscription(userId, userEmail);
  const modelDef = getModelDefinition(modelId);

  // Admin bypass
  if (userSub.isAdmin) {
    return {
      allowed: true,
      modelDef,
      userSub,
    };
  }

  // Canonical Tier requirement authorization check
  const isAuthorized = isTierAuthorized(userSub.tier, modelDef.requiredTier, userSub.isAdmin);

  if (!isAuthorized) {
    return {
      allowed: false,
      errorCode: "UNAUTHORIZED_MODEL_TIER",
      errorMessage: `Model '${modelDef.displayName}' requires a ${modelDef.requiredTier} subscription plan. Upgrade to access.`,
      modelDef,
      userSub,
    };
  }

  // Credit balance check
  if (userSub.creditsRemaining < modelDef.creditCost) {
    return {
      allowed: false,
      errorCode: "INSUFFICIENT_CREDITS",
      errorMessage: `Insufficient AI credits (${userSub.creditsRemaining} remaining, ${modelDef.creditCost} required). Upgrade to Pro for more credits.`,
      modelDef,
      userSub,
    };
  }

  return {
    allowed: true,
    modelDef,
    userSub,
  };
}

export async function recordUsage(params: {
  userId: string;
  modelId: string;
  feature: "TUTOR" | "PLAN" | "SUMMARY" | "QUIZ" | "FLASHCARD";
  creditsUsed: number;
  status: "SUCCESS" | "FAILED" | "INSUFFICIENT_CREDITS";
  errorMessage?: string;
}) {
  try {
    await prisma.aIUsageLog.create({
      data: {
        userId: params.userId,
        modelId: params.modelId,
        feature: params.feature,
        creditsUsed: params.status === "SUCCESS" ? Math.max(0, params.creditsUsed) : 0,
        status: params.status,
        errorMessage: params.errorMessage || null,
      },
    });
  } catch (err) {
    console.warn("Could not record AI usage log to DB:", err);
  }
}
