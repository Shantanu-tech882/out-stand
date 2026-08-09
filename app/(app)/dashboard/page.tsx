import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { calculateDailyMetrics } from "@/lib/daily-metrics";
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

  return <DashboardClient metrics={metrics} />;
}
