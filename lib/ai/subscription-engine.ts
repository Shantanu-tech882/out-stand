import { prisma } from "@/lib/prisma";
import { Prisma, PrismaClient, SubscriptionTier } from "@prisma/client";
import { SUBSCRIPTION_ENTITLEMENTS } from "./model-registry";
import { isFirebaseAdminConfigured, getFirebaseUser } from "@/lib/firebase/admin";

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

export interface GetUserSubscriptionOptions {
  now?: Date;
  tx?: Prisma.TransactionClient;
  isEmailVerified?: boolean;
  checkFreshness?: boolean;
  fetchFreshUserRecord?: (uid: string) => Promise<{ email?: string | null; emailVerified?: boolean } | null>;
}

/**
 * Server-only authoritative check to see if an identity has administrative privileges.
 *
 * Rules:
 * 1. UID matching checks exclusively against SMARTSTUDY_ADMIN_UIDS.
 * 2. Email matching checks exclusively against SMARTSTUDY_ADMIN_EMAILS and requires isEmailVerified === true.
 * 3. Never compare a UID against the email allowlist.
 * 4. Never print environment variable values.
 * 5. Fails closed (returns false) if identity or verification requirements are not satisfied.
 */
export function isUserAdmin(
  userEmail?: string | null,
  userId?: string | null,
  isEmailVerified: boolean = false
): boolean {
  // 1. Authoritative UID matching against dedicated SMARTSTUDY_ADMIN_UIDS
  if (userId && typeof userId === "string") {
    const adminUids = (process.env.SMARTSTUDY_ADMIN_UIDS || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (adminUids.includes(userId.trim())) {
      return true;
    }
  }

  // 2. Authoritative email matching against SMARTSTUDY_ADMIN_EMAILS strictly requiring verified ownership
  if (isEmailVerified && userEmail && typeof userEmail === "string") {
    const adminEmails = (process.env.SMARTSTUDY_ADMIN_EMAILS || "")
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    if (adminEmails.includes(userEmail.trim().toLowerCase())) {
      return true;
    }
  }

  return false;
}

/**
 * Derives current 30-day billing cycle boundaries from renewsAt date.
 * When renewsAt is extended multiple months into the future (e.g. via repeat purchases),
 * steps backwards in 30-day intervals from renewsAt to identify the exact 30-day
 * billing interval containing `now`.
 */
export function getBillingCycleBoundaries(renewsAt: Date, now: Date = new Date()): {
  cycleStart: Date;
  cycleEnd: Date;
} {
  const CYCLE_MS = 30 * 24 * 60 * 60 * 1000;
  let cycleEnd = new Date(renewsAt.getTime());
  let cycleStart = new Date(cycleEnd.getTime() - CYCLE_MS);

  if (now >= cycleEnd) {
    // Subscription is expired: cycle closed at renewsAt
    return { cycleStart, cycleEnd };
  }

  // Multi-month stacked renewals: step back in 30-day blocks until cycleStart <= now < cycleEnd
  while (now < cycleStart && cycleStart.getTime() - CYCLE_MS >= 0) {
    cycleEnd = new Date(cycleStart.getTime());
    cycleStart = new Date(cycleEnd.getTime() - CYCLE_MS);
  }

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
  options?: GetUserSubscriptionOptions
): Promise<UserEntitlementStatus> {
  const now = options?.now ?? new Date();
  const db = options?.tx ?? prisma;

  let isAdmin = false;
  // 1. Authoritative UID match (does not rely on mutable email or claims)
  if (isUserAdmin(null, userId, false)) {
    isAdmin = true;
  } else if (
    options?.isEmailVerified &&
    userEmail &&
    isUserAdmin(userEmail, null, true)
  ) {
    // 2. Email candidate: verify freshness before granting administrative privileges
    // to prevent privilege escalation via stale session cookies or token claims.
    if (options?.fetchFreshUserRecord) {
      try {
        const freshRecord = await options.fetchFreshUserRecord(userId);
        if (
          freshRecord &&
          freshRecord.email &&
          freshRecord.emailVerified === true &&
          freshRecord.email.trim().toLowerCase() === userEmail.trim().toLowerCase() &&
          isUserAdmin(freshRecord.email, null, true)
        ) {
          isAdmin = true;
        } else {
          isAdmin = false;
        }
      } catch {
        isAdmin = false;
      }
    } else if (isFirebaseAdminConfigured()) {
      try {
        const freshRecord = await getFirebaseUser(userId);
        if (
          freshRecord &&
          freshRecord.email &&
          freshRecord.emailVerified === true &&
          freshRecord.email.trim().toLowerCase() === userEmail.trim().toLowerCase() &&
          isUserAdmin(freshRecord.email, null, true)
        ) {
          isAdmin = true;
        } else {
          isAdmin = false;
        }
      } catch {
        isAdmin = false;
      }
    } else {
      // Fail closed if freshness check is explicitly required but neither custom fetcher
      // nor Firebase Admin is available. Otherwise accept authoritative verification.
      isAdmin = options?.checkFreshness ? false : true;
    }
  }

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
      if (sub.tier !== "FREE") {
        // Paid subscription expired without renewal: conditionally downgrade to FREE tier
        // Guards against race conditions: only downgrades if version and expired renewsAt still match
        const downgradeResult = await db.userSubscription.updateMany({
          where: {
            userId,
            version: sub.version,
            renewsAt: { lte: now },
            tier: { not: "FREE" },
          },
          data: {
            tier: "FREE",
            monthlyCredits: SUBSCRIPTION_ENTITLEMENTS.FREE.monthlyCredits,
            renewsAt: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000),
            version: { increment: 1 },
          },
        });

        if (downgradeResult.count > 0) {
          sub.tier = "FREE";
          sub.monthlyCredits = SUBSCRIPTION_ENTITLEMENTS.FREE.monthlyCredits;
          sub.renewsAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
          sub.version += 1;
        } else {
          // Concurrent renewal committed! Re-fetch authoritative fresh record
          const freshSub = await db.userSubscription.findUnique({ where: { userId } });
          if (freshSub) sub = freshSub;
        }
      } else {
        // Free tier: roll forward 30 days and reset free monthly credits
        let nextRenewsAt = new Date(sub.renewsAt.getTime());
        while (nextRenewsAt <= now) {
          nextRenewsAt = new Date(nextRenewsAt.getTime() + 30 * 24 * 60 * 60 * 1000);
        }

        const rolloverResult = await db.userSubscription.updateMany({
          where: {
            userId,
            version: sub.version,
            renewsAt: { lte: now },
            tier: "FREE",
          },
          data: {
            monthlyCredits: SUBSCRIPTION_ENTITLEMENTS.FREE.monthlyCredits,
            renewsAt: nextRenewsAt,
            version: { increment: 1 },
          },
        });

        if (rolloverResult.count > 0) {
          sub.monthlyCredits = SUBSCRIPTION_ENTITLEMENTS.FREE.monthlyCredits;
          sub.renewsAt = nextRenewsAt;
          sub.version += 1;
        } else {
          const freshSub = await db.userSubscription.findUnique({ where: { userId } });
          if (freshSub) sub = freshSub;
        }
      }
    }

    const { cycleStart, cycleEnd } = getBillingCycleBoundaries(sub.renewsAt, now);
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
/**
 * Safely deducts purchased extra credits from a user's subscription balance (e.g. on refund).
 *
 * Concurrency & Atomicity:
 * - Uses optimistic concurrency control against `version` to prevent lost updates
 *   from concurrent credit purchases or usage settlements.
 * - When running in an active transaction (`options.tx`), a version conflict throws
 *   `SubscriptionDatabaseError` immediately to allow clean transaction rollback and retry.
 * - In standalone mode, re-fetches and retries up to 3 times before failing closed.
 *
 * Balance Floor Guard & Accounting Limitations:
 * - Clamps `extraCredits` to a floor of 0 via `Math.max(0, current - creditsToRemove)`.
 * - IMPORTANT ACCOUNTING LIMITATION: Clamping prevents integer underflow in the database column,
 *   but DOES NOT provide full double-entry accounting or reconciliation for credits that were
 *   already consumed prior to the refund ("clawback deficit").
 * - Fully solving consumed-credit recovery requires a product policy decision (e.g. allowing
 *   negative balances, deducting from future monthly renewal credits, or disallowing refunds
 *   on partially consumed packs) and a dedicated ledger schema. Clamping is solely a defensive
 *   integrity guard, not a complete accounting reconciliation policy.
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
    const MAX_RETRIES = 10;
    let attempt = 0;
    let updated = false;

    while (attempt < MAX_RETRIES && !updated) {
      attempt++;
      const currentSub = await db.userSubscription.findUnique({
        where: { userId },
      });

      if (!currentSub) {
        break;
      }

      // Defensive floor: guarantee balance never drops below zero
      const newExtraCredits = Math.max(0, currentSub.extraCredits - creditsToRemove);

      // Optimistic concurrency control against record version
      const result = await db.userSubscription.updateMany({
        where: {
          userId,
          version: currentSub.version,
        },
        data: {
          extraCredits: newExtraCredits,
          version: { increment: 1 },
        },
      });

      if (result.count > 0) {
        updated = true;
      } else if (options?.tx) {
        // Under an active interactive transaction, fail immediately to trigger transaction rollback/retry
        throw new SubscriptionDatabaseError(
          `Concurrent modification detected on user subscription for userId '${userId}'.`
        );
      } else {
        // Standalone call: exponential backoff with randomized jitter to disperse contention
        const jitter = Math.floor(Math.random() * 20);
        await new Promise((resolve) => setTimeout(resolve, 15 * attempt + jitter));
      }
    }

    if (!updated && attempt >= MAX_RETRIES) {
      throw new SubscriptionDatabaseError(
        `Failed to update extra credits for userId '${userId}' due to concurrent update conflict.`
      );
    }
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
 * Safely set or renew subscription tier for testing, admin, or payment fulfillment.
 * Supports:
 * - Brand new subscription creation (race-safe)
 * - Expiration re-activation starting fresh from `now`
 * - Same-tier renewal / extension stacking 30 days onto existing active expiry (capped at 365d)
 * - Tier upgrades (e.g. PRO -> ULTRA) starting fresh higher tier from `now` (Policy 1A)
 * - Mid-cycle downgrade prevention (e.g. ULTRA -> PRO) while higher tier is active
 * - Concurrency safety via optimistic concurrency control (OCC) against record version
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
  const MAX_STACKING_HORIZON_MS = 365 * 24 * 60 * 60 * 1000;

  try {
    const MAX_RETRIES = options?.tx ? 1 : 5;
    let attempt = 0;
    let updated = false;

    while (attempt < MAX_RETRIES && !updated) {
      attempt++;
      const currentSub = await db.userSubscription.findUnique({
        where: { userId },
      });

      if (!currentSub) {
        try {
          await db.userSubscription.create({
            data: {
              userId,
              tier,
              monthlyCredits: entitlement.monthlyCredits,
              extraCredits: 0,
              pendingCredits: 0,
              version: 1,
              renewsAt: defaultRenewsAt,
            },
          });
          updated = true;
        } catch (createErr: any) {
          const isUniqueConstraint =
            createErr?.code === "P2002" ||
            String(createErr?.message || "").includes("Unique constraint");

          if (isUniqueConstraint) {
            // If running under interactive transaction, abort immediately to let caller retry fresh
            if (options?.tx) {
              throw new SubscriptionDatabaseError(
                `Concurrent initial subscription creation race detected for userId '${userId}'.`,
                createErr
              );
            }
            if (attempt >= MAX_RETRIES) throw createErr;
            continue;
          }
          throw createErr;
        }
      } else {
        let targetTier: SubscriptionTier = tier;
        let targetRenewsAt: Date;
        let targetMonthlyCredits: number = entitlement.monthlyCredits;

        const isCurrentActive = currentSub.renewsAt > now;
        const isCurrentPaid = currentSub.tier !== "FREE";

        if (tier === "FREE") {
          // Explicit reset/downgrade to FREE (admin/testing)
          targetRenewsAt = defaultRenewsAt;
          targetTier = "FREE";
          targetMonthlyCredits = SUBSCRIPTION_ENTITLEMENTS.FREE.monthlyCredits;
        } else if (!isCurrentActive || !isCurrentPaid) {
          // Expired subscription or user was on FREE: start fresh 30-day paid cycle from `now`
          targetRenewsAt = defaultRenewsAt;
          targetTier = tier;
          targetMonthlyCredits = entitlement.monthlyCredits;
        } else if (currentSub.tier === tier) {
          // Same-tier renewal / extension: stack 30 days onto existing active expiration date
          const stackedTime = currentSub.renewsAt.getTime() + 30 * 24 * 60 * 60 * 1000;
          const maxAllowedTime = now.getTime() + MAX_STACKING_HORIZON_MS;
          if (stackedTime > maxAllowedTime) {
            throw new SubscriptionDatabaseError(
              "Subscription stacking limit (365 days) reached. Extension cannot be processed without truncating paid access."
            );
          }
          targetRenewsAt = new Date(stackedTime);
          targetTier = tier;
          targetMonthlyCredits = entitlement.monthlyCredits;
        } else if (tier === "ULTRA" && currentSub.tier === "PRO") {
          // Immediate upgrade from PRO to ULTRA: starts fresh 30-day ULTRA cycle from `now` (Policy 1A)
          targetRenewsAt = defaultRenewsAt;
          targetTier = "ULTRA";
          targetMonthlyCredits = entitlement.monthlyCredits;
        } else if (tier === "PRO" && currentSub.tier === "ULTRA") {
          // Active ULTRA attempting downgrade to PRO mid-cycle:
          // Protect active ULTRA privileges until expiration date
          targetRenewsAt = currentSub.renewsAt;
          targetTier = "ULTRA";
          targetMonthlyCredits = currentSub.monthlyCredits;
        } else {
          targetRenewsAt = defaultRenewsAt;
          targetTier = tier;
          targetMonthlyCredits = entitlement.monthlyCredits;
        }

        // Atomic OCC update checking record version
        const result = await db.userSubscription.updateMany({
          where: {
            userId,
            version: currentSub.version,
          },
          data: {
            tier: targetTier,
            monthlyCredits: targetMonthlyCredits,
            renewsAt: targetRenewsAt,
            version: { increment: 1 },
          },
        });

        if (result.count > 0) {
          updated = true;
        } else if (options?.tx) {
          // Under an active interactive transaction, fail immediately to trigger transaction rollback/retry
          throw new SubscriptionDatabaseError(
            `Concurrent modification detected on user subscription for userId '${userId}'.`
          );
        } else {
          // Standalone call: exponential jitter backoff
          const jitter = Math.floor(Math.random() * 15);
          await new Promise((resolve) => setTimeout(resolve, 10 * attempt + jitter));
        }
      }
    }

    if (!updated && attempt >= MAX_RETRIES) {
      throw new SubscriptionDatabaseError(
        `Failed to update subscription tier for userId '${userId}' due to concurrent update conflict.`
      );
    }
  } catch (err) {
    if (err instanceof SubscriptionDatabaseError) throw err;
    throw new SubscriptionDatabaseError(
      `Failed to update subscription tier in database for userId '${userId}': ${err instanceof Error ? err.message : String(err)}`,
      err
    );
  }

  return getUserSubscription(userId, null, options);
}
