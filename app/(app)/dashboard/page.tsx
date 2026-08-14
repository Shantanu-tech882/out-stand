import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { calculateDailyMetrics } from "@/lib/daily-metrics";
import { calculateAdvancedAnalytics } from "@/lib/analytics-engine";
import { generateSmartRecommendations } from "@/lib/smart-recommendations";
import { getOrCreateGamificationProfile } from "@/lib/gamification";
import { getUserSubscription } from "@/lib/ai/subscription-engine";
import { DashboardClient } from "./dashboard-client";

export default async function DashboardPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const metrics = await calculateDailyMetrics(user.id);

  if (!metrics.onboardingCompleted) {
    redirect("/onboarding");
  }

  const analytics = await calculateAdvancedAnalytics(user.id);
  const recommendations = await generateSmartRecommendations(user.id);
  const gamification = await getOrCreateGamificationProfile(user.id);
  const subscription = await getUserSubscription(user.id);

  return (
    <DashboardClient
      metrics={metrics}
      analytics={analytics}
      recommendations={recommendations}
      gamification={gamification}
      subscription={subscription}
    />
  );
}
