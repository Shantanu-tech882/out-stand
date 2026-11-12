import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import { getUserSubscription } from "@/lib/ai/subscription-engine";
import { TutorClient } from "./tutor-client";

export default async function TutorPage() {
  const { user } = await getAuthenticatedUser();

  if (!user) {
    redirect("/login");
  }

  const subjects = await prisma.subject.findMany({
    where: { userId: user.id },
    include: { topics: true },
    orderBy: { name: "asc" },
  }).catch((err) => {
    console.warn("[Tutor] Non-fatal error loading subjects:", err);
    return [];
  });

  const subscription = await getUserSubscription(user.id, user.email, {
    isEmailVerified: user.emailVerified,
  }).catch((err) => {
    console.warn("[Tutor] Non-fatal error loading subscription:", err);
    return {
      tier: "FREE" as const,
      monthlyCredits: 100,
      extraCredits: 0,
      pendingCredits: 0,
      creditsUsed: 0,
      creditsRemaining: 100,
      billingCycleStart: new Date(),
      billingCycleEnd: new Date(Date.now() + 30 * 86400000),
      renewsAt: new Date(Date.now() + 30 * 86400000),
      activePaymentId: null,
      version: 1,
      isAdmin: false,
    };
  });

  return <TutorClient initialSubjects={subjects} initialSubscription={subscription} />;
}
