import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import { calculateDailyMetrics } from "@/lib/daily-metrics";
import { calculateAdvancedAnalytics } from "@/lib/analytics-engine";
import { generateSmartRecommendations } from "@/lib/smart-recommendations";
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

  const [analytics, recommendations, subscription] = await Promise.all([
    calculateAdvancedAnalytics(user.id, metrics),
    generateSmartRecommendations(user.id),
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
      subscription={subscription ? toClientSubscriptionDTO(subscription) : undefined}
    />
  );
}
