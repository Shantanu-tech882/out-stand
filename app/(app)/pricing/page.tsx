import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import {
  getUserSubscription,
  toClientSubscriptionDTO,
} from "@/lib/ai/subscription-engine";
import { SUBSCRIPTION_ENTITLEMENTS, CREDIT_PACKS } from "@/lib/ai/model-registry";
import { isPaymentsEnabled } from "@/lib/billing/payments-config";
import { PricingClient } from "./pricing-client";

export default async function PricingPage() {
  const { user } = await getAuthenticatedUser();

  const subscription = user
    ? await getUserSubscription(user.id, user.email || null, { isEmailVerified: user.emailVerified }).catch((err) => {
        console.warn("[Pricing] Non-fatal error loading subscription:", err);
        return null;
      })
    : null;

  return (
    <PricingClient
      subscription={subscription ? toClientSubscriptionDTO(subscription) : null}
      entitlements={SUBSCRIPTION_ENTITLEMENTS}
      creditPacks={CREDIT_PACKS}
      paymentsEnabled={isPaymentsEnabled()}
      userEmail={user?.email || null}
    />
  );
}
