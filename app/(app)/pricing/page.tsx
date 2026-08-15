import { createClient } from "@/lib/supabase/server";
import { getUserSubscription } from "@/lib/ai/subscription-engine";
import { SUBSCRIPTION_ENTITLEMENTS, CREDIT_PACKS } from "@/lib/ai/model-registry";
import { PricingClient } from "./pricing-client";

export default async function PricingPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const subscription = user
    ? await getUserSubscription(user.id, user.email)
    : null;

  return (
    <PricingClient
      subscription={subscription}
      entitlements={SUBSCRIPTION_ENTITLEMENTS}
      creditPacks={CREDIT_PACKS}
    />
  );
}
