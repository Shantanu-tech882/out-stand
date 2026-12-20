import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import { calculateDailyMetrics } from "@/lib/daily-metrics";
import { calculateAdvancedAnalytics } from "@/lib/analytics-engine";
import { generateSmartRecommendations } from "@/lib/smart-recommendations";
import { toClientSubscriptionDTO } from "@/lib/ai/subscription-engine";
import {
  getRequestSubjectsWithTopics,
  getRequestUserSubscription,
} from "@/lib/services/request-cache";
import { DashboardClient } from "./dashboard-client";

export default async function DashboardPage() {
  const { user } = await getAuthenticatedUser();

  if (!user) {
    redirect("/login");
  }

  // Reuse cached per-request subjects and subscription fetched by AppRouteLayout
  const [subjects, subscription] = await Promise.all([
    getRequestSubjectsWithTopics(user.id),
    getRequestUserSubscription(user.id, user.email || null, user.emailVerified).catch((err) => {
      console.warn("[Dashboard] Non-fatal error loading subscription:", err);
      return undefined;
    }),
  ]);

  const metrics = await calculateDailyMetrics(user.id, {
    preloadedSubjects: subjects,
  });

  if (!metrics.onboardingCompleted) {
    redirect("/onboarding");
  }

  const [analytics, recommendations] = await Promise.all([
    calculateAdvancedAnalytics(user.id, metrics, subjects),
    generateSmartRecommendations(user.id, subjects),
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
