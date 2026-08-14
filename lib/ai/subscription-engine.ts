import { prisma } from "@/lib/prisma";
import { SUBSCRIPTION_ENTITLEMENTS, SubscriptionTier } from "./model-registry";

export interface UserEntitlementStatus {
  tier: SubscriptionTier;
  monthlyCredits: number;
  extraCredits: number;
  creditsUsed: number;
  creditsRemaining: number;
  renewsAt: Date;
}

export async function getUserSubscription(userId: string): Promise<UserEntitlementStatus> {
  const now = new Date();
  const defaultRenewsAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  try {
    let sub = await prisma.userSubscription.findUnique({
      where: { userId },
    });

    if (!sub) {
      sub = await prisma.userSubscription.create({
        data: {
          userId,
          tier: "FREE",
          monthlyCredits: SUBSCRIPTION_ENTITLEMENTS.FREE.monthlyCredits,
          extraCredits: 0,
          renewsAt: defaultRenewsAt,
        },
      });
    } else if (sub.renewsAt <= now) {
      // Monthly reset
      const entitlement = SUBSCRIPTION_ENTITLEMENTS[sub.tier as SubscriptionTier] || SUBSCRIPTION_ENTITLEMENTS.FREE;
      sub = await prisma.userSubscription.update({
        where: { userId },
        data: {
          monthlyCredits: entitlement.monthlyCredits,
          renewsAt: defaultRenewsAt,
        },
      });
    }

    // Calculate credits consumed in current billing cycle
    const startOfPeriod = new Date(sub.renewsAt.getTime() - 30 * 24 * 60 * 60 * 1000);
    const usageLogs = await prisma.aIUsageLog.aggregate({
      where: {
        userId,
        status: "SUCCESS",
        createdAt: { gte: startOfPeriod },
      },
      _sum: { creditsUsed: true },
    });

    const creditsUsed = usageLogs._sum.creditsUsed || 0;
    const totalAllowed = sub.monthlyCredits + sub.extraCredits;
    const creditsRemaining = Math.max(0, totalAllowed - creditsUsed);

    return {
      tier: sub.tier as SubscriptionTier,
      monthlyCredits: sub.monthlyCredits,
      extraCredits: sub.extraCredits,
      creditsUsed,
      creditsRemaining,
      renewsAt: sub.renewsAt,
    };
  } catch (error) {
    // In-memory fallback if DB tables are unavailable
    return {
      tier: "FREE",
      monthlyCredits: 100,
      extraCredits: 0,
      creditsUsed: 0,
      creditsRemaining: 100,
      renewsAt: defaultRenewsAt,
    };
  }
}

/**
 * Dev/Admin mechanism to safely set subscription tier for testing without payment bypass.
 */
export async function setUserSubscriptionTier(
  userId: string,
  tier: SubscriptionTier
): Promise<UserEntitlementStatus> {
  const entitlement = SUBSCRIPTION_ENTITLEMENTS[tier];
  const renewsAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  try {
    await prisma.userSubscription.upsert({
      where: { userId },
      update: {
        tier,
        monthlyCredits: entitlement.monthlyCredits,
        renewsAt,
      },
      create: {
        userId,
        tier,
        monthlyCredits: entitlement.monthlyCredits,
        extraCredits: 0,
        renewsAt,
      },
    });
  } catch (err) {
    console.warn("Could not set subscription tier in DB:", err);
  }

  return getUserSubscription(userId);
}
