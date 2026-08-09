import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { calculateAdvancedAnalytics } from "@/lib/analytics-engine";
import { ProgressClient } from "./progress-client";

export default async function ProgressPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const analytics = await calculateAdvancedAnalytics(user.id);

  return <ProgressClient analytics={analytics} />;
}
