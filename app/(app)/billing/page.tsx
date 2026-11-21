import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import { getUserSubscription } from "@/lib/ai/subscription-engine";
import { getUserPaymentHistory } from "@/lib/billing/payment-service";
import { prisma } from "@/lib/prisma";
import { SUBSCRIPTION_ENTITLEMENTS, CREDIT_PACKS } from "@/lib/ai/model-registry";
import { BillingClient } from "./billing-client";

export default async function BillingPage() {
  const { user } = await getAuthenticatedUser();

  if (!user) {
    redirect("/login");
  }

  const [subscription, paymentHistory, usageSummary] = await Promise.all([
    getUserSubscription(user.id, user.email || null, { isEmailVerified: user.emailVerified }).catch((err) => {
      console.warn("[Billing] Non-fatal error loading subscription:", err);
      return {
        tier: "FREE" as const,
        monthlyCredits: SUBSCRIPTION_ENTITLEMENTS.FREE.monthlyCredits,
        extraCredits: 0,
        pendingCredits: 0,
        creditsUsed: 0,
        creditsRemaining: SUBSCRIPTION_ENTITLEMENTS.FREE.monthlyCredits,
        billingCycleStart: new Date(),
        billingCycleEnd: new Date(Date.now() + 30 * 86400000),
        renewsAt: new Date(Date.now() + 30 * 86400000),
        activePaymentId: null,
        version: 1,
        isAdmin: false,
      };
    }),
    getUserPaymentHistory(user.id).catch((err) => {
      console.warn("[Billing] Non-fatal error loading payment history:", err);
      return [];
    }),
    prisma.aIUsageLog.aggregate({
      where: { userId: user.id, status: "SUCCESS" },
      _sum: { creditsUsed: true },
      _count: { id: true },
    }).catch(() => ({ _sum: { creditsUsed: 0 }, _count: { id: 0 } })),
  ]);

  return (
    <BillingClient
      subscription={subscription}
      paymentHistory={paymentHistory}
      totalRequests={usageSummary._count.id}
      totalCreditsConsumed={usageSummary._sum.creditsUsed || 0}
      entitlements={SUBSCRIPTION_ENTITLEMENTS}
      creditPacks={CREDIT_PACKS}
    />
  );
}
