import { prisma } from "@/lib/prisma";
import { Prisma, PrismaClient, SubscriptionTier } from "@prisma/client";
import { SUBSCRIPTION_ENTITLEMENTS } from "./model-registry";
import { isFirebaseAdminConfigured, getFirebaseUser } from "@/lib/firebase/admin";

export const SUBSCRIPTION_ERROR_CODES = {
  DATABASE_UNAVAILABLE: "DATABASE_UNAVAILABLE",
  ACTIVE_SUBSCRIPTION_EXISTS: "ACTIVE_SUBSCRIPTION_EXISTS",
} as const;

export type SubscriptionErrorCode =
  (typeof SUBSCRIPTION_ERROR_CODES)[keyof typeof SUBSCRIPTION_ERROR_CODES];

export class SubscriptionDatabaseError extends Error {
  public readonly code: string;
  constructor(
    message: string,
    public readonly cause?: unknown,
    code: string = SUBSCRIPTION_ERROR_CODES.DATABASE_UNAVAILABLE
  ) {
    super(message);
    this.name = "SubscriptionDatabaseError";
    this.code = code;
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
  activePaymentId?: string | null;
  version: number;
  isAdmin?: boolean;
}

export interface ClientSubscriptionDTO {
  tier: SubscriptionTier;
  monthlyCredits: number;
  extraCredits: number;
  creditsUsed: number;
  creditsRemaining: number;
  renewsAt: Date;
  isAdmin?: boolean;
}

export function toClientSubscriptionDTO(
  sub: Pick<
    UserEntitlementStatus,
    | "tier"
    | "monthlyCredits"
    | "extraCredits"
    | "creditsUsed"
    | "creditsRemaining"
    | "renewsAt"
    | "isAdmin"
  >
): ClientSubscriptionDTO {
  return {
    tier: sub.tier,
    monthlyCredits: sub.monthlyCredits,
    extraCredits: sub.extraCredits,
    creditsUsed: sub.creditsUsed,
    creditsRemaining: sub.creditsRemaining,
    renewsAt: sub.renewsAt,
    isAdmin: Boolean(sub.isAdmin),
  };
}

export type DbClientOrTx = PrismaClient | Prisma.TransactionClient;

export interface GetUserSubscriptionOptions {
  now?: Date;
  tx?: Prisma.TransactionClient;
  dbClient?: DbClientOrTx;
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
 * Computes calendar month forward anchored to the target date.
 * If the target month has fewer days (e.g. Jan 31 -> Feb), clamps to the month's last day.
 */
export function addOneMonth(date: Date): Date {
  const result = new Date(date.getTime());
  const originalDay = result.getDate();
  result.setDate(1);
  result.setMonth(result.getMonth() + 1);
  const daysInMonth = new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate();
  result.setDate(Math.min(originalDay, daysInMonth));
  return result;
}

/**
 * Computes calendar month backward anchored to the target date.
 * If the target month has fewer days, clamps to the month's last day.
 */
export function subtractOneMonth(date: Date): Date {
  const result = new Date(date.getTime());
  const originalDay = result.getDate();
  result.setDate(1);
  result.setMonth(result.getMonth() - 1);
  const daysInMonth = new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate();
  result.setDate(Math.min(originalDay, daysInMonth));
  return result;
}

/**
 * Derives current monthly billing cycle boundaries from renewsAt date.
 * When renewsAt is extended multiple months into the future (e.g. via repeat purchases),
 * steps backwards in 1-month intervals from renewsAt to identify the exact 1-month
 * billing interval containing `now`.
 */
export function getBillingCycleBoundaries(renewsAt: Date, now: Date = new Date()): {
  cycleStart: Date;
  cycleEnd: Date;
} {
  let cycleEnd = new Date(renewsAt.getTime());
  let cycleStart = subtractOneMonth(cycleEnd);

  if (now >= cycleEnd) {
    // Subscription is expired: cycle closed at renewsAt
    return { cycleStart, cycleEnd };
  }

  // Multi-month renewals: step back in 1-month blocks until cycleStart <= now < cycleEnd
  while (now < cycleStart && cycleStart.getTime() > 0) {
    cycleEnd = new Date(cycleStart.getTime());
    cycleStart = subtractOneMonth(cycleEnd);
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
    const [settledReservations, legacyUnreservedUsage] = await Promise.all([
      dbClient.aICreditReservation.aggregate({
        where: {
          userId,
          status: "SETTLED",
          billingCycleStart: cycleStart,
          billingCycleEnd: cycleEnd,
        },
        _sum: { creditsReserved: true },
      }),
      dbClient.aIUsageLog?.aggregate
        ? dbClient.aIUsageLog.aggregate({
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
          })
        : Promise.resolve({ _sum: { creditsUsed: 0 } }),
    ]);

    const settledSum = settledReservations._sum.creditsReserved || 0;
    const legacySum = legacyUnreservedUsage._sum.creditsUsed || 0;
    return settledSum + legacySum;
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
  const db = options?.tx ?? options?.dbClient ?? prisma;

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

  const defaultRenewsAt = addOneMonth(now);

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
    } else {
      // Auto-clamp/migrate existing FREE users storing legacy 100 credits to 10
      if (sub.tier === "FREE" && sub.monthlyCredits > SUBSCRIPTION_ENTITLEMENTS.FREE.monthlyCredits) {
        await db.userSubscription.update({
          where: { userId },
          data: {
            monthlyCredits: SUBSCRIPTION_ENTITLEMENTS.FREE.monthlyCredits,
            version: { increment: 1 },
          },
        });
        sub.monthlyCredits = SUBSCRIPTION_ENTITLEMENTS.FREE.monthlyCredits;
        sub.version += 1;
      }

      if (sub.renewsAt <= now) {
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
              renewsAt: addOneMonth(now),
              activePaymentId: null,
              version: { increment: 1 },
            },
          });

          if (downgradeResult.count > 0) {
            sub.tier = "FREE";
            sub.monthlyCredits = SUBSCRIPTION_ENTITLEMENTS.FREE.monthlyCredits;
            sub.renewsAt = addOneMonth(now);
            sub.activePaymentId = null;
            sub.version += 1;
          } else {
            // Concurrent renewal committed! Re-fetch authoritative fresh record
            const freshSub = await db.userSubscription.findUnique({ where: { userId } });
            if (freshSub) sub = freshSub;
          }
        } else {
          // Free tier: roll forward 1 calendar month and reset free monthly credits
          let nextRenewsAt = new Date(sub.renewsAt.getTime());
          while (nextRenewsAt <= now) {
            nextRenewsAt = addOneMonth(nextRenewsAt);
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
    }

    const { cycleStart, cycleEnd } = getBillingCycleBoundaries(sub.renewsAt, now);
    const [creditsUsed, activePending] = await Promise.all([
      getCommittedUsageForCycle(userId, cycleStart, cycleEnd, db),
      getActivePendingReservationsSum(userId, db),
    ]);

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
        activePaymentId: sub.activePaymentId,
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
      activePaymentId: sub.activePaymentId,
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
    dbClient?: DbClientOrTx;
  }
): Promise<UserEntitlementStatus> {
  const db = options?.tx ?? options?.dbClient ?? prisma;
  const now = options?.now ?? new Date();
  const defaultRenewsAt = addOneMonth(now);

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
    dbClient?: DbClientOrTx;
  }
): Promise<UserEntitlementStatus> {
  const db = options?.tx ?? options?.dbClient ?? prisma;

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
    dbClient?: DbClientOrTx;
  }
): Promise<UserEntitlementStatus> {
  const db = options?.tx ?? options?.dbClient ?? prisma;

  try {
    await db.userSubscription.update({
      where: { userId },
      data: {
        tier: "FREE",
        monthlyCredits: SUBSCRIPTION_ENTITLEMENTS.FREE.monthlyCredits,
        activePaymentId: null,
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
 * Safely set subscription tier for testing, admin, or payment fulfillment.
 * Strict Single-Active Subscription Policy:
 * - Brand new subscription creation (race-safe)
 * - Expiration re-activation starting fresh 30-day window from `now`
 * - Strict single-active subscription enforcement: active paid subscriptions cannot be renewed, stacked, upgraded, or downgraded
 * - Tracks originating payment ID in `activePaymentId` during activation
 * - Explicit reset to FREE clears `activePaymentId` to null
 * - Concurrency safety via optimistic concurrency control (OCC) against record version
 * Fail closed: Throws SubscriptionDatabaseError if database operation fails or policy violated.
 */
export async function setUserSubscriptionTier(
  userId: string,
  tier: SubscriptionTier,
  options?: {
    now?: Date;
    tx?: Prisma.TransactionClient;
    dbClient?: DbClientOrTx;
    paymentId?: string | null;
  }
): Promise<UserEntitlementStatus> {
  const db = options?.tx ?? options?.dbClient ?? prisma;
  const now = options?.now ?? new Date();
  const entitlement = SUBSCRIPTION_ENTITLEMENTS[tier] || SUBSCRIPTION_ENTITLEMENTS.FREE;
  const defaultRenewsAt = addOneMonth(now);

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
              activePaymentId: tier === "FREE" ? null : (options?.paymentId ?? null),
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
        let targetActivePaymentId: string | null = null;

        const isCurrentActive = currentSub.renewsAt > now;
        const isCurrentPaid = currentSub.tier !== "FREE";

        if (tier === "FREE") {
          // Explicit reset/downgrade to FREE (admin/testing)
          targetRenewsAt = defaultRenewsAt;
          targetTier = "FREE";
          targetMonthlyCredits = SUBSCRIPTION_ENTITLEMENTS.FREE.monthlyCredits;
          targetActivePaymentId = null;
        } else if (isCurrentActive && isCurrentPaid) {
          // Strict policy: active paid subscription cannot be renewed, stacked, upgraded, or downgraded
          throw new SubscriptionDatabaseError(
            `User '${userId}' already has an active ${currentSub.tier} subscription through ${currentSub.renewsAt.toISOString()}. Subscriptions cannot be renewed, stacked, upgraded, or downgraded while active.`,
            undefined,
            SUBSCRIPTION_ERROR_CODES.ACTIVE_SUBSCRIPTION_EXISTS
          );
        } else {
          // Expired subscription or user was on FREE: start fresh 30-day paid cycle from `now`
          targetRenewsAt = defaultRenewsAt;
          targetTier = tier;
          targetMonthlyCredits = entitlement.monthlyCredits;
          targetActivePaymentId = options?.paymentId ?? null;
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
            activePaymentId: targetActivePaymentId,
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
