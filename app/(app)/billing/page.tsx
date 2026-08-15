import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getUserSubscription } from "@/lib/ai/subscription-engine";
import { getUserPaymentHistory } from "@/lib/billing/payment-service";
import { prisma } from "@/lib/prisma";
import { SUBSCRIPTION_ENTITLEMENTS, CREDIT_PACKS } from "@/lib/ai/model-registry";
import { BillingClient } from "./billing-client";

export default async function BillingPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const [subscription, paymentHistory, usageSummary] = await Promise.all([
    getUserSubscription(user.id, user.email),
    getUserPaymentHistory(user.id),
    prisma.aIUsageLog.aggregate({
      where: { userId: user.id, status: "SUCCESS" },
      _sum: { creditsUsed: true },
      _count: { id: true },
    }),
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
