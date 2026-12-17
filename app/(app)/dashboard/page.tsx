import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import { calculateDailyMetrics } from "@/lib/daily-metrics";
import { calculateAdvancedAnalytics } from "@/lib/analytics-engine";
import { generateSmartRecommendations } from "@/lib/smart-recommendations";
import { getOrCreateGamificationProfile } from "@/lib/gamification";
import {
  getUserSubscription,
  toClientSubscriptionDTO,
} from "@/lib/ai/subscription-engine";
import { DashboardClient } from "./dashboard-client";

export default async function DashboardPage() {
  const { user } = await getAuthenticatedUser();

  if (!user) {
    redirect("/login");
  }

  const metrics = await calculateDailyMetrics(user.id);

  if (!metrics.onboardingCompleted) {
    redirect("/onboarding");
  }

  const [analytics, recommendations, gamification, subscription] =
    await Promise.all([
      calculateAdvancedAnalytics(user.id, metrics),
      generateSmartRecommendations(user.id),
      getOrCreateGamificationProfile(user.id),
      getUserSubscription(user.id, user.email || null, { isEmailVerified: user.emailVerified }).catch((err) => {
        console.warn("[Dashboard] Non-fatal error loading subscription:", err);
        return undefined;
      }),
    ]);

  return (
    <DashboardClient
      metrics={metrics}
      analytics={analytics}
      recommendations={recommendations}
      streakDays={gamification.streakDays}
      subscription={subscription ? toClientSubscriptionDTO(subscription) : undefined}
    />
  );
}
