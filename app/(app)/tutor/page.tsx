import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import { toClientSubscriptionDTO } from "@/lib/ai/subscription-engine";
import { listUserTutorSessions } from "@/lib/ai/tutor-sessions";
import {
  getRequestSubjectsWithTopics,
  getRequestUserSubscription,
} from "@/lib/services/request-cache";
import { TutorClient } from "./tutor-client";

export default async function TutorPage() {
  const { user } = await getAuthenticatedUser();

  if (!user) {
    redirect("/login");
  }

  const [rawSubjects, subscription, initialSessions] = await Promise.all([
    getRequestSubjectsWithTopics(user.id).catch((err) => {
      console.warn("[Tutor] Non-fatal error loading subjects:", err);
      return [];
    }),
    getRequestUserSubscription(user.id, user.email, user.emailVerified).catch((err) => {
      console.warn("[Tutor] Non-fatal error loading subscription:", err);
      return {
        tier: "FREE" as const,
        monthlyCredits: 10,
        extraCredits: 0,
        pendingCredits: 0,
        creditsUsed: 0,
        creditsRemaining: 10,
        billingCycleStart: new Date(),
        billingCycleEnd: new Date(Date.now() + 30 * 86400000),
        renewsAt: new Date(Date.now() + 30 * 86400000),
        activePaymentId: null,
        version: 1,
        isAdmin: false,
      };
    }),
    listUserTutorSessions(prisma, user.id, 30).catch((err) => {
      console.warn("[Tutor] Non-fatal error loading tutor history:", err);
      return [];
    }),
  ]);

  const subjects = [...rawSubjects].sort((a, b) => a.name.localeCompare(b.name));

  return (
    <TutorClient
      userId={user.id}
      initialSubjects={subjects}
      initialSubscription={toClientSubscriptionDTO(subscription)}
      initialSessions={initialSessions}
    />
  );
}
