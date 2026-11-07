import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import { calculateAdvancedAnalytics } from "@/lib/analytics-engine";
import { ProgressClient } from "./progress-client";

export default async function ProgressPage() {
  const { user } = await getAuthenticatedUser();

  if (!user) {
    redirect("/login");
  }

  const analytics = await calculateAdvancedAnalytics(user.id);

  return <ProgressClient analytics={analytics} />;
}
