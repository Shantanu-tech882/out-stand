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

  const [metrics, analytics, recommendations, gamification, subscription] =
    await Promise.all([
      calculateDailyMetrics(user.id),
      calculateAdvancedAnalytics(user.id),
      generateSmartRecommendations(user.id),
      getOrCreateGamificationProfile(user.id),
      getUserSubscription(user.id, user.email),
    ]);

  if (!metrics.onboardingCompleted) {
    redirect("/onboarding");
  }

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
