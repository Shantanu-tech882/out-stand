import { prisma } from "@/lib/prisma";
import { Prisma, PrismaClient, SubscriptionTier } from "@prisma/client";
import { SUBSCRIPTION_ENTITLEMENTS } from "./model-registry";

export class SubscriptionDatabaseError extends Error {
  public readonly code = "DATABASE_UNAVAILABLE";
  constructor(message: string, public readonly cause?: unknown) {
    super(message);
    this.name = "SubscriptionDatabaseError";
  }
}

export interface UserEntitlementStatus {
  tier: SubscriptionTier;
  monthlyCredits: number;
  extraCredits: number;
  pendingCredits: number;
  creditsUsed: number;
  creditsRemaining: number;
  billingCycleStart: Date;
  billingCycleEnd: Date;
  renewsAt: Date;
  version: number;
  isAdmin?: boolean;
}

export type DbClientOrTx = PrismaClient | Prisma.TransactionClient;

/**
 * Server-only check to see if an email or userId has administrative/developer privileges.
 */
export function isUserAdmin(userEmail?: string | null, userId?: string | null): boolean {
  const adminList = (process.env.SMARTSTUDY_ADMIN_EMAILS || "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  if (userEmail && adminList.includes(userEmail.toLowerCase())) {
    return true;
  }
  if (userId && adminList.includes(userId.toLowerCase())) {
    return true;
  }
  return false;
}

/**
 * Derives current 30-day billing cycle boundaries from renewsAt date.
 */
export function getBillingCycleBoundaries(renewsAt: Date): {
  cycleStart: Date;
  cycleEnd: Date;
} {
  const cycleEnd = new Date(renewsAt.getTime());
  const cycleStart = new Date(renewsAt.getTime() - 30 * 24 * 60 * 60 * 1000);
  return { cycleStart, cycleEnd };
}

/**
 * Computes committed usage for a given billing cycle interval [cycleStart, cycleEnd).
 * Authoritative cross-cycle logic:
 * 1. Post-migration logs (reservationId != null): attributed via linked AICreditReservation's cycle boundaries.
 * 2. Legacy logs (reservationId == null): attributed via createdAt in [cycleStart, cycleEnd).
 * Fail closed: Throws SubscriptionDatabaseError if database query fails.
 */
export async function getCommittedUsageForCycle(
  userId: string,
  cycleStart: Date,
  cycleEnd: Date,
  dbClient: DbClientOrTx = prisma
): Promise<number> {
  try {
    const reservedUsage = await dbClient.aIUsageLog.aggregate({
      where: {
        userId,
        status: "SUCCESS",
        reservationId: { not: null },
        reservation: {
          billingCycleStart: cycleStart,
          billingCycleEnd: cycleEnd,
        },
      },
      _sum: { creditsUsed: true },
    });

    const legacyUsage = await dbClient.aIUsageLog.aggregate({
      where: {
        userId,
        status: "SUCCESS",
        reservationId: null,
        createdAt: {
          gte: cycleStart,
          lt: cycleEnd,
        },
      },
      _sum: { creditsUsed: true },
    });

    const reservedSum = reservedUsage._sum.creditsUsed || 0;
    const legacySum = legacyUsage._sum.creditsUsed || 0;
    return reservedSum + legacySum;
  } catch (err) {
    if (err instanceof SubscriptionDatabaseError) throw err;
    throw new SubscriptionDatabaseError(
      `Failed to query committed credit usage for cycle [${cycleStart.toISOString()}, ${cycleEnd.toISOString()}): ${err instanceof Error ? err.message : String(err)}`,
      err
    );
  }
}

/**
 * Computes global active pending reservations sum (PENDING or STALE_UNKNOWN) across all cycles.
 * Fail closed: Throws SubscriptionDatabaseError if database query fails.
 */
export async function getActivePendingReservationsSum(
  userId: string,
  dbClient: DbClientOrTx = prisma
): Promise<number> {
  try {
    const pendingAggregate = await dbClient.aICreditReservation.aggregate({
      where: {
        userId,
        status: {
          in: ["PENDING", "STALE_UNKNOWN"],
        },
      },
      _sum: { creditsReserved: true },
    });

    return pendingAggregate._sum.creditsReserved || 0;
  } catch (err) {
    if (err instanceof SubscriptionDatabaseError) throw err;
    throw new SubscriptionDatabaseError(
      `Failed to query active pending credit reservations: ${err instanceof Error ? err.message : String(err)}`,
      err
    );
  }
}

/**
 * Retrieves the user's subscription entitlement status with authoritative balance calculation,
 * cross-cycle rollover handling, and optional deterministic clock injection.
 * Fail closed: Throws SubscriptionDatabaseError if database query fails.
 */
export async function getUserSubscription(
  userId: string,
  userEmail?: string | null,
  options?: {
    now?: Date;
    tx?: Prisma.TransactionClient;
  }
): Promise<UserEntitlementStatus> {
  const now = options?.now ?? new Date();
  const db = options?.tx ?? prisma;
  const isAdmin = isUserAdmin(userEmail, userId);
  const defaultRenewsAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  try {
    let sub = await db.userSubscription.findUnique({
      where: { userId },
    });

    if (!sub) {
      sub = await db.userSubscription.create({
        data: {
          userId,
          tier: "FREE",
          monthlyCredits: SUBSCRIPTION_ENTITLEMENTS.FREE.monthlyCredits,
          extraCredits: 0,
          pendingCredits: 0,
          version: 1,
          renewsAt: defaultRenewsAt,
        },
      });
    } else if (sub.renewsAt <= now) {
      let nextRenewsAt = new Date(sub.renewsAt.getTime());
      while (nextRenewsAt <= now) {
        nextRenewsAt = new Date(nextRenewsAt.getTime() + 30 * 24 * 60 * 60 * 1000);
      }

      const entitlement =
        SUBSCRIPTION_ENTITLEMENTS[sub.tier as SubscriptionTier] ||
        SUBSCRIPTION_ENTITLEMENTS.FREE;

      sub = await db.userSubscription.update({
        where: { userId },
        data: {
          monthlyCredits: entitlement.monthlyCredits,
          renewsAt: nextRenewsAt,
          version: { increment: 1 },
        },
      });
    }

    const { cycleStart, cycleEnd } = getBillingCycleBoundaries(sub.renewsAt);
    const creditsUsed = await getCommittedUsageForCycle(userId, cycleStart, cycleEnd, db);
    const activePending = await getActivePendingReservationsSum(userId, db);

    const totalAllowed = sub.monthlyCredits + sub.extraCredits;
    const creditsRemaining = Math.max(0, totalAllowed - creditsUsed - activePending);

    if (isAdmin) {
      return {
        tier: "ULTRA",
        monthlyCredits: 999999,
        extraCredits: sub.extraCredits,
        pendingCredits: activePending,
        creditsUsed,
        creditsRemaining: 999999,
        billingCycleStart: cycleStart,
        billingCycleEnd: cycleEnd,
        renewsAt: sub.renewsAt,
        version: sub.version,
        isAdmin: true,
      };
    }

    return {
      tier: sub.tier as SubscriptionTier,
      monthlyCredits: sub.monthlyCredits,
      extraCredits: sub.extraCredits,
      pendingCredits: activePending,
      creditsUsed,
      creditsRemaining,
      billingCycleStart: cycleStart,
      billingCycleEnd: cycleEnd,
      renewsAt: sub.renewsAt,
      version: sub.version,
      isAdmin: false,
    };
  } catch (error) {
    if (error instanceof SubscriptionDatabaseError) {
      throw error;
    }
    throw new SubscriptionDatabaseError(
      `Database unavailable: failed to fetch or sync authoritative user subscription for userId '${userId}': ${error instanceof Error ? error.message : String(error)}`,
      error
    );
  }
}

/**
 * Safely add purchased extra credits (retained across monthly subscription resets).
 * Fail closed: Throws SubscriptionDatabaseError if database operation fails.
 */
export async function addPurchasedCredits(
  userId: string,
  extraCredits: number,
  options?: {
    now?: Date;
    tx?: Prisma.TransactionClient;
  }
): Promise<UserEntitlementStatus> {
  const db = options?.tx ?? prisma;
  const now = options?.now ?? new Date();
  const defaultRenewsAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  try {
    await db.userSubscription.upsert({
      where: { userId },
      update: {
        extraCredits: { increment: extraCredits },
        version: { increment: 1 },
      },
      create: {
        userId,
        tier: "FREE",
        monthlyCredits: SUBSCRIPTION_ENTITLEMENTS.FREE.monthlyCredits,
        extraCredits,
        pendingCredits: 0,
        version: 1,
        renewsAt: defaultRenewsAt,
      },
    });
  } catch (err) {
    if (err instanceof SubscriptionDatabaseError) throw err;
    throw new SubscriptionDatabaseError(
      `Failed to add purchased extra credits to database for userId '${userId}': ${err instanceof Error ? err.message : String(err)}`,
      err
    );
  }

  return getUserSubscription(userId, null, options);
}

/**
 * Safely remove purchased extra credits (e.g., on refund).
 * Fail closed: Throws SubscriptionDatabaseError if database operation fails.
 */
export async function removePurchasedCredits(
  userId: string,
  creditsToRemove: number,
  options?: {
    tx?: Prisma.TransactionClient;
  }
): Promise<UserEntitlementStatus> {
  const db = options?.tx ?? prisma;

  try {
    await db.userSubscription.update({
      where: { userId },
      data: {
        extraCredits: {
          decrement: creditsToRemove,
        },
        version: { increment: 1 },
      },
    });
  } catch (err) {
    if (err instanceof SubscriptionDatabaseError) throw err;
    throw new SubscriptionDatabaseError(
      `Failed to remove purchased extra credits from database for userId '${userId}': ${err instanceof Error ? err.message : String(err)}`,
      err
    );
  }

  return getUserSubscription(userId, null, options);
}

/**
 * Safely downgrade subscription tier to FREE (e.g., on refund).
 * Fail closed: Throws SubscriptionDatabaseError if database operation fails.
 */
export async function downgradeSubscriptionToFree(
  userId: string,
  options?: {
    tx?: Prisma.TransactionClient;
  }
): Promise<UserEntitlementStatus> {
  const db = options?.tx ?? prisma;

  try {
    await db.userSubscription.update({
      where: { userId },
      data: {
        tier: "FREE",
        monthlyCredits: SUBSCRIPTION_ENTITLEMENTS.FREE.monthlyCredits,
        version: { increment: 1 },
      },
    });
  } catch (err) {
    if (err instanceof SubscriptionDatabaseError) throw err;
    throw new SubscriptionDatabaseError(
      `Failed to downgrade subscription to FREE for userId '${userId}': ${err instanceof Error ? err.message : String(err)}`,
      err
    );
  }

  return getUserSubscription(userId, null, options);
}

/**
 * Dev/Admin mechanism to safely set subscription tier for testing or tier upgrades.
 * Fail closed: Throws SubscriptionDatabaseError if database operation fails.
 */
export async function setUserSubscriptionTier(
  userId: string,
  tier: SubscriptionTier,
  options?: {
    now?: Date;
    tx?: Prisma.TransactionClient;
  }
): Promise<UserEntitlementStatus> {
  const db = options?.tx ?? prisma;
  const now = options?.now ?? new Date();
  const entitlement = SUBSCRIPTION_ENTITLEMENTS[tier] || SUBSCRIPTION_ENTITLEMENTS.FREE;
  const defaultRenewsAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  try {
    await db.userSubscription.upsert({
      where: { userId },
      update: {
        tier,
        monthlyCredits: entitlement.monthlyCredits,
        renewsAt: defaultRenewsAt,
        version: { increment: 1 },
      },
      create: {
        userId,
        tier,
        monthlyCredits: entitlement.monthlyCredits,
        extraCredits: 0,
        pendingCredits: 0,
        version: 1,
        renewsAt: defaultRenewsAt,
      },
    });
  } catch (err) {
    if (err instanceof SubscriptionDatabaseError) throw err;
    throw new SubscriptionDatabaseError(
      `Failed to update subscription tier in database for userId '${userId}': ${err instanceof Error ? err.message : String(err)}`,
      err
    );
  }

  return getUserSubscription(userId, null, options);
}
