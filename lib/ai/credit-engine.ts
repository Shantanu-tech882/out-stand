import { prisma } from "@/lib/prisma";
import { Prisma, AICreditReservation, ReservationStatus } from "@prisma/client";
import {
  getUserSubscription,
  getCommittedUsageForCycle,
  UserEntitlementStatus,
  SubscriptionDatabaseError,
  isUserAdmin,
  GetUserSubscriptionOptions,
} from "./subscription-engine";
import {
  getModelDefinition,
  AIModelDefinition,
  isTierAuthorized,
  calculateCreditCost,
  computeTutorContextLength,
  normalizeExplanationDepth,
  resolveCanonicalModelId,
  resolveCanonicalFeatureKey,
  TUTOR_CREDIT_MATRIX,
  FEATURE_GENERATION_CREDITS,
  TUTOR_CONTEXT_SURCHARGE_THRESHOLDS,
  type CanonicalAIModelId,
  type ExplanationDepth,
  type AIFeatureType,
  type CreditCalculationInput,
  type CreditCalculationResult,
} from "./model-registry";

export {
  calculateCreditCost,
  computeTutorContextLength,
  normalizeExplanationDepth,
  TUTOR_CREDIT_MATRIX,
  FEATURE_GENERATION_CREDITS,
  TUTOR_CONTEXT_SURCHARGE_THRESHOLDS,
  type CanonicalAIModelId,
  type ExplanationDepth,
  type AIFeatureType,
  type CreditCalculationInput,
  type CreditCalculationResult,
};

export interface ReserveCreditOptions extends GetUserSubscriptionOptions {
  explanationDepth?: ExplanationDepth | string;
  contextLength?: number;
}

export interface CreditValidationResult {
  allowed: boolean;
  reservationId?: string;
  errorCode?:
    | "UNAUTHORIZED_MODEL_TIER"
    | "INSUFFICIENT_CREDITS"
    | "RATE_LIMIT_EXCEEDED"
    | "DATABASE_UNAVAILABLE";
  errorMessage?: string;
  modelDef: AIModelDefinition;
  creditsRequired: number;
  creditCalculation: CreditCalculationResult;
  userSub: UserEntitlementStatus;
}

export interface SettleReservationParams {
  reservationId: string;
  creditsUsed?: number;
  modelId?: string;
  errorMessage?: string;
  options?: {
    now?: Date;
    tx?: Prisma.TransactionClient;
  };
}

export interface SettleReservationResult {
  success: boolean;
  alreadySettled?: boolean;
  reason?: string;
  reservation?: AICreditReservation;
  monthlyCreditsUsed?: number;
  extraCreditsUsed?: number;
}

export class CreditSettlementError extends Error {
  public readonly reason?: string;
  constructor(message: string, reason?: string) {
    super(message);
    this.name = "CreditSettlementError";
    this.reason = reason;
  }
}

export interface ReleaseReservationParams {
  reservationId: string;
  failureReason?: string;
  options?: {
    now?: Date;
    tx?: Prisma.TransactionClient;
  };
}

export interface ReleaseReservationResult {
  success: boolean;
  alreadyReleased?: boolean;
  alreadySettled?: boolean;
  alreadyExpired?: boolean;
  reason?: string;
  reservation?: AICreditReservation;
}

/**
 * Detects whether a database error is retryable under Serializable transaction isolation.
 */
export function isRetryableTransactionError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const err = error as Record<string, unknown>;

  // Prisma serialization failure
  if (err.code === "P2034") return true;

  // Postgres SQLSTATE 40001 (serialization_failure) or 40P01 (deadlock_detected)
  if (err.code === "40001" || err.code === "40P01") return true;

  if (err.meta && typeof err.meta === "object") {
    const meta = err.meta as Record<string, unknown>;
    if (meta.code === "40001" || meta.code === "40P01") return true;
  }

  const msg = typeof err.message === "string" ? err.message.toLowerCase() : "";
  if (
    msg.includes("serialization_failure") ||
    msg.includes("could not serialize access") ||
    msg.includes("deadlock detected") ||
    msg.includes("p2034") ||
    msg.includes("40001") ||
    msg.includes("40p01")
  ) {
    return true;
  }

  return false;
}

/**
 * Executes a callback inside a PostgreSQL Serializable transaction with bounded exponential backoff retry.
 */
export async function withSerializableRetry<T>(
  operation: (tx: Prisma.TransactionClient) => Promise<T>,
  options?: {
    maxRetries?: number;
    initialDelayMs?: number;
    maxDelayMs?: number;
    timeoutMs?: number;
  }
): Promise<T> {
  const maxRetries = options?.maxRetries ?? 5;
  const initialDelayMs = options?.initialDelayMs ?? 25;
  const maxDelayMs = options?.maxDelayMs ?? 500;
  const timeoutMs = options?.timeoutMs ?? 10000;

  let attempt = 0;
  while (true) {
    try {
      return await prisma.$transaction(
        async (tx) => {
          return await operation(tx);
        },
        {
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
          timeout: timeoutMs,
        }
      );
    } catch (error) {
      attempt++;
      if (attempt <= maxRetries && isRetryableTransactionError(error)) {
        const delay = Math.min(
          maxDelayMs,
          initialDelayMs * Math.pow(2, attempt - 1) + Math.random() * initialDelayMs
        );
        await new Promise((resolve) => setTimeout(resolve, delay));
        continue;
      }
      throw error;
    }
  }
}

/**
 * Validates entitlements and atomically creates a durable AICreditReservation in PENDING state.
 */
export async function validateAndReserveCredit(
  userId: string,
  modelId?: string,
  userEmail?: string | null,
  feature: string = "TUTOR",
  options?: ReserveCreditOptions
): Promise<CreditValidationResult> {
  const creditCalculation = calculateCreditCost({
    modelId,
    feature,
    explanationDepth: options?.explanationDepth,
    contextLength: options?.contextLength,
  });
  const modelDef = creditCalculation.modelDef;
  const requiredCredits = creditCalculation.totalCredits;
  const now = options?.now ?? new Date();

  const executeReservation = async (tx: Prisma.TransactionClient): Promise<CreditValidationResult> => {
    // Authoritative balance & entitlement inside Serializable tx
    const userSub = await getUserSubscription(userId, userEmail, {
      ...options,
      now,
      tx,
    });

    // Admin bypass: Admins have unrestricted access
    if (userSub.isAdmin) {
      const reservation = await tx.aICreditReservation.create({
        data: {
          userId,
          modelId: modelDef.id,
          feature,
          creditsReserved: 0,
          status: "PENDING",
          billingCycleStart: userSub.billingCycleStart,
          billingCycleEnd: userSub.billingCycleEnd,
        },
      });

      return {
        allowed: true,
        reservationId: reservation.id,
        modelDef,
        creditsRequired: 0,
        creditCalculation,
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
        creditsRequired: requiredCredits,
        creditCalculation,
        userSub,
      };
    }

    // Credit balance check against remaining credits (which accounts for committed + active pending)
    if (userSub.creditsRemaining < requiredCredits) {
      return {
        allowed: false,
        errorCode: "INSUFFICIENT_CREDITS",
        errorMessage: `Insufficient AI credits (${userSub.creditsRemaining} remaining, ${requiredCredits} required). Upgrade to Pro for more credits.`,
        modelDef,
        creditsRequired: requiredCredits,
        creditCalculation,
        userSub,
      };
    }

    // Create durable pending reservation
    const reservation = await tx.aICreditReservation.create({
      data: {
        userId,
        modelId: modelDef.id,
        feature,
        creditsReserved: requiredCredits,
        status: "PENDING",
        billingCycleStart: userSub.billingCycleStart,
        billingCycleEnd: userSub.billingCycleEnd,
      },
    });

    // Update denormalized pendingCredits counter
    if (requiredCredits > 0) {
      await tx.userSubscription.update({
        where: { userId },
        data: {
          pendingCredits: { increment: requiredCredits },
          version: { increment: 1 },
        },
      });
    }

    return {
      allowed: true,
      reservationId: reservation.id,
      modelDef,
      creditsRequired: requiredCredits,
      creditCalculation,
      userSub: {
        ...userSub,
        pendingCredits: userSub.pendingCredits + requiredCredits,
        creditsRemaining: Math.max(0, userSub.creditsRemaining - requiredCredits),
      },
    };
  };

  if (options?.tx) {
    return executeReservation(options.tx);
  }

  return withSerializableRetry(executeReservation);
}

/**
 * Safely decrements UserSubscription.pendingCredits inside a transaction,
 * clamping at 0 to prevent negative drift after concurrent reconciliation.
 */
async function decrementPendingCreditsInTx(
  tx: Prisma.TransactionClient,
  userId: string,
  amount: number
): Promise<void> {
  if (amount <= 0) return;
  const sub = await tx.userSubscription.findUnique({
    where: { userId },
    select: { pendingCredits: true },
  });
  if (!sub) return;
  const nextPendingCredits = Math.max(0, (sub.pendingCredits || 0) - amount);
  await tx.userSubscription.update({
    where: { userId },
    data: {
      pendingCredits: nextPendingCredits,
      version: { increment: 1 },
    },
  });
}

/**
 * Idempotently settles a credit reservation, decrementing pendingCredits and recording summary usage.
 */
export async function settleCreditReservation(
  params: SettleReservationParams
): Promise<SettleReservationResult> {
  const now = params.options?.now ?? new Date();

  const executeSettle = async (tx: Prisma.TransactionClient): Promise<SettleReservationResult> => {
    const reservation = await tx.aICreditReservation.findUnique({
      where: { id: params.reservationId },
    });

    if (!reservation) {
      return {
        success: false,
        reason: "RESERVATION_NOT_FOUND",
      };
    }

    // Idempotent settlement handling
    if (reservation.status === "SETTLED") {
      return {
        success: true,
        alreadySettled: true,
        reservation,
      };
    }

    // Cannot settle a released or expired reservation
    if (reservation.status === "RELEASED" || reservation.status === "EXPIRED") {
      return {
        success: false,
        reason: `RESERVATION_ALREADY_${reservation.status}`,
        reservation,
      };
    }

    const originalReserved = reservation.creditsReserved;
    const canonicalModelId = resolveCanonicalModelId(params.modelId || reservation.modelId);
    const canonicalFeature = resolveCanonicalFeatureKey(reservation.feature);
    const actualCreditsUsed =
      params.creditsUsed !== undefined
        ? Math.max(0, params.creditsUsed)
        : originalReserved;

    // Two-bucket accounting (FIN-01):
    // 1. Burn monthly allowance for the reservation's original billing cycle first.
    // 2. Deduct any overflow permanently from extraCredits (never below 0).
    // 3. Persist only the monthly portion in AICreditReservation.creditsReserved so
    //    cycle renewal restores only monthlyCredits and never regenerates spent extraCredits.
    const sub = await tx.userSubscription.findUnique({
      where: { userId: reservation.userId },
      select: {
        monthlyCredits: true,
        extraCredits: true,
        pendingCredits: true,
      },
    });
    const monthlyCommittedBefore = await getCommittedUsageForCycle(
      reservation.userId,
      reservation.billingCycleStart,
      reservation.billingCycleEnd,
      tx
    );
    const monthlyAllowance = sub?.monthlyCredits ?? 0;
    const monthlyRemainingBefore = Math.max(0, monthlyAllowance - monthlyCommittedBefore);
    const monthlyPortion = Math.min(actualCreditsUsed, monthlyRemainingBefore);
    const extraPortion = Math.max(0, actualCreditsUsed - monthlyPortion);

    // State transition: PENDING or STALE_UNKNOWN -> SETTLED
    // Store monthlyPortion so cycle usage queries track strictly the monthly bucket.
    const updatedReservation = await tx.aICreditReservation.update({
      where: { id: params.reservationId },
      data: {
        status: "SETTLED",
        settledAt: now,
        modelId: canonicalModelId,
        creditsReserved: monthlyPortion,
      },
    });

    // Atomically release original pending hold and permanently burn extraCredits overflow (clamped at 0)
    if (sub && (originalReserved > 0 || extraPortion > 0)) {
      const nextPendingCredits = Math.max(0, (sub.pendingCredits || 0) - originalReserved);
      const nextExtraCredits = Math.max(0, (sub.extraCredits || 0) - extraPortion);
      await tx.userSubscription.update({
        where: { userId: reservation.userId },
        data: {
          pendingCredits: nextPendingCredits,
          extraCredits: nextExtraCredits,
          version: { increment: 1 },
        },
      });
    }

    // Atomically increment compact AIUsageSummary counters with total credits consumed across both buckets
    await tx.aIUsageSummary.upsert({
      where: {
        userId_feature_modelId: {
          userId: reservation.userId,
          feature: canonicalFeature,
          modelId: canonicalModelId,
        },
      },
      create: {
        userId: reservation.userId,
        feature: canonicalFeature,
        modelId: canonicalModelId,
        creditsUsed: actualCreditsUsed,
        requestCount: 1,
      },
      update: {
        creditsUsed: { increment: actualCreditsUsed },
        requestCount: { increment: 1 },
      },
    });

    return {
      success: true,
      reservation: updatedReservation,
      monthlyCreditsUsed: monthlyPortion,
      extraCreditsUsed: extraPortion,
    };
  };

  if (params.options?.tx) {
    return executeSettle(params.options.tx);
  }

  return withSerializableRetry(executeSettle);
}

/**
 * Settles a credit reservation and throws CreditSettlementError if settlement fails,
 * ensuring enclosing transactions roll back persisted AI output atomically.
 */
export async function settleCreditReservationOrThrow(
  params: SettleReservationParams
): Promise<SettleReservationResult> {
  const result = await settleCreditReservation(params);
  if (!result.success) {
    throw new CreditSettlementError(
      `Failed to settle credit reservation '${params.reservationId}': ${result.reason || "UNKNOWN"}`,
      result.reason
    );
  }
  return result;
}

/**
 * Idempotently releases a credit reservation on failure, decrementing pendingCredits and recording FAILED usage.
 */
export async function releaseCreditReservation(
  params: ReleaseReservationParams
): Promise<ReleaseReservationResult> {
  const now = params.options?.now ?? new Date();

  const executeRelease = async (tx: Prisma.TransactionClient): Promise<ReleaseReservationResult> => {
    const reservation = await tx.aICreditReservation.findUnique({
      where: { id: params.reservationId },
    });

    if (!reservation) {
      return {
        success: false,
        reason: "RESERVATION_NOT_FOUND",
      };
    }

    // Idempotent release handling
    if (reservation.status === "RELEASED") {
      return {
        success: true,
        alreadyReleased: true,
        reservation,
      };
    }

    // Settlement racing release check
    if (reservation.status === "SETTLED") {
      return {
        success: false,
        alreadySettled: true,
        reason: "RESERVATION_ALREADY_SETTLED",
        reservation,
      };
    }

    if (reservation.status === "EXPIRED") {
      return {
        success: true,
        alreadyExpired: true,
        reservation,
      };
    }

    // Transition PENDING or STALE_UNKNOWN -> RELEASED
    const updatedReservation = await tx.aICreditReservation.update({
      where: { id: params.reservationId },
      data: {
        status: "RELEASED",
        releasedAt: now,
        failureReason: params.failureReason || null,
      },
    });

    // Clamp pendingCredits decrement at 0 to prevent negative drift
    if (reservation.creditsReserved > 0) {
      await decrementPendingCreditsInTx(
        tx,
        reservation.userId,
        reservation.creditsReserved
      );
    }

    return {
      success: true,
      reservation: updatedReservation,
    };
  };

  if (params.options?.tx) {
    return executeRelease(params.options.tx);
  }

  return withSerializableRetry(executeRelease);
}

/**
 * Denormalized counter reconciliation: syncs UserSubscription.pendingCredits to match active PENDING/STALE_UNKNOWN reservations sum.
 */
export async function reconcilePendingCredits(
  userId: string,
  options?: {
    tx?: Prisma.TransactionClient;
  }
): Promise<number> {
  const executeReconcile = async (tx: Prisma.TransactionClient): Promise<number> => {
    const aggregate = await tx.aICreditReservation.aggregate({
      where: {
        userId,
        status: {
          in: ["PENDING", "STALE_UNKNOWN"],
        },
      },
      _sum: { creditsReserved: true },
    });

    const activePendingSum = aggregate._sum.creditsReserved || 0;

    await tx.userSubscription.update({
      where: { userId },
      data: {
        pendingCredits: activePendingSum,
        version: { increment: 1 },
      },
    });

    return activePendingSum;
  };

  if (options?.tx) {
    return executeReconcile(options.tx);
  }

  return withSerializableRetry(executeReconcile);
}

/**
 * Watchdog background task: marks reservations older than 15m as STALE_UNKNOWN, and expires reservations older than 24h.
 */
export async function reconcileStaleReservations(options?: {
  now?: Date;
  staleThresholdMs?: number;
  expireThresholdMs?: number;
  batchSize?: number;
  tx?: Prisma.TransactionClient;
}): Promise<{ markedStale: number; expired: number }> {
  const now = options?.now ?? new Date();
  const staleThresholdMs = options?.staleThresholdMs ?? 15 * 60 * 1000; // 15 mins
  const expireThresholdMs = options?.expireThresholdMs ?? 24 * 60 * 60 * 1000; // 24 hours
  const batchSize = options?.batchSize ?? 50;

  const staleCutoff = new Date(now.getTime() - staleThresholdMs);
  const expireCutoff = new Date(now.getTime() - expireThresholdMs);

  const executeWatchdog = async (
    tx: Prisma.TransactionClient
  ): Promise<{ markedStale: number; expired: number }> => {
    // 1. Mark PENDING reservations older than 15 minutes as STALE_UNKNOWN
    // Note: STALE_UNKNOWN still deducts from available balance to prevent overdrafts.
    const staleResult = await tx.aICreditReservation.updateMany({
      where: {
        status: "PENDING",
        createdAt: { lt: staleCutoff },
      },
      data: {
        status: "STALE_UNKNOWN",
      },
    });

    // 2. Expire reservations older than 24 hours (PENDING or STALE_UNKNOWN), bounded
    const expiredReservations = await tx.aICreditReservation.findMany({
      where: {
        status: { in: ["PENDING", "STALE_UNKNOWN"] },
        createdAt: { lt: expireCutoff },
      },
      orderBy: { createdAt: "asc" },
      take: batchSize,
    });

    let expiredCount = 0;

    for (const res of expiredReservations) {
      // Atomic gate: strictly transition from PENDING/STALE_UNKNOWN to EXPIRED
      const updateResult = await tx.aICreditReservation.updateMany({
        where: {
          id: res.id,
          status: { in: ["PENDING", "STALE_UNKNOWN"] },
        },
        data: {
          status: "EXPIRED",
          failureReason: "Reservation expired after timeout window",
        },
      });

      if (updateResult.count === 0) {
        continue;
      }

      expiredCount++;

      // Clamp pendingCredits counter decrement at 0 to prevent negative drift
      if (res.creditsReserved > 0) {
        await decrementPendingCreditsInTx(
          tx,
          res.userId,
          res.creditsReserved
        );
      }
    }

    return {
      markedStale: staleResult.count,
      expired: expiredCount,
    };
  };

  if (options?.tx) {
    return executeWatchdog(options.tx);
  }

  return withSerializableRetry(executeWatchdog);
}

/**
 * Direct aggregated usage recorder (records successful calls into AIUsageSummary without per-event logs).
 */
export async function recordUsage(params: {
  userId: string;
  modelId: string;
  feature: "TUTOR" | "PLAN" | "SUMMARY" | "QUIZ" | "FLASHCARD" | string;
  creditsUsed: number;
  status: "SUCCESS" | "FAILED" | "INSUFFICIENT_CREDITS" | string;
  errorMessage?: string;
  reservationId?: string | null;
}) {
  if (params.status !== "SUCCESS") {
    return;
  }

  try {
    const canonicalModelId = resolveCanonicalModelId(params.modelId);
    const canonicalFeature = resolveCanonicalFeatureKey(params.feature);
    const credits = Math.max(0, params.creditsUsed);

    await prisma.aIUsageSummary.upsert({
      where: {
        userId_feature_modelId: {
          userId: params.userId,
          feature: canonicalFeature,
          modelId: canonicalModelId,
        },
      },
      create: {
        userId: params.userId,
        feature: canonicalFeature,
        modelId: canonicalModelId,
        creditsUsed: credits,
        requestCount: 1,
      },
      update: {
        creditsUsed: { increment: credits },
        requestCount: { increment: 1 },
      },
    });
  } catch (err) {
    console.warn("Could not record AI usage summary to DB:", err);
  }
}
