import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import { calculateDailyMetrics } from "@/lib/daily-metrics";
import { calculateAdvancedAnalytics } from "@/lib/analytics-engine";
import { generateSmartRecommendations } from "@/lib/smart-recommendations";
import { getOrCreateGamificationProfile } from "@/lib/gamification";
import { getUserSubscription } from "@/lib/ai/subscription-engine";
import { DashboardClient } from "./dashboard-client";

export default async function DashboardPage() {
  const { user } = await getAuthenticatedUser();

  if (!user) {
    redirect("/login");
  }

  const metricsPromise = calculateDailyMetrics(user.id);
  const analyticsPromise = metricsPromise.then((m) =>
    calculateAdvancedAnalytics(user.id, m)
  );

  const [metrics, analytics, recommendations, gamification, subscription] =
    await Promise.all([
      metricsPromise,
      analyticsPromise,
      generateSmartRecommendations(user.id),
      getOrCreateGamificationProfile(user.id),
      getUserSubscription(user.id, user.email || null, { isEmailVerified: user.emailVerified }).catch((err) => {
        console.warn("[Dashboard] Non-fatal error loading subscription:", err);
        return undefined;
      }),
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
