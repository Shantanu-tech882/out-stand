import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import {
  getUserSubscription,
  toClientSubscriptionDTO,
} from "@/lib/ai/subscription-engine";
import { getUserPaymentHistory } from "@/lib/billing/payment-service";
import { prisma } from "@/lib/prisma";
import { SUBSCRIPTION_ENTITLEMENTS, CREDIT_PACKS } from "@/lib/ai/model-registry";
import { isPaymentsEnabled } from "@/lib/billing/payments-config";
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
    prisma.aIUsageSummary.aggregate({
      where: { userId: user.id },
      _sum: { creditsUsed: true, requestCount: true },
    }).catch(() => ({ _sum: { creditsUsed: 0, requestCount: 0 } })),
  ]);

  return (
    <BillingClient
      subscription={toClientSubscriptionDTO(subscription)}
      paymentHistory={paymentHistory}
      totalRequests={usageSummary._sum.requestCount || 0}
      totalCreditsConsumed={usageSummary._sum.creditsUsed || 0}
      entitlements={SUBSCRIPTION_ENTITLEMENTS}
      creditPacks={CREDIT_PACKS}
      paymentsEnabled={isPaymentsEnabled()}
      userEmail={user.email || null}
    />
  );
}
