import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import { FIREBASE_SESSION_COOKIE_NAME } from "@/lib/firebase/auth-constants";
import { prisma } from "@/lib/prisma";
import { getActiveModels, isTierAuthorized } from "@/lib/ai/model-registry";
import { toClientSubscriptionDTO } from "@/lib/ai/subscription-engine";
import {
  getRequestSubjectsWithTopics,
  getRequestUserSubscription,
} from "@/lib/services/request-cache";
import { AppShell } from "@/components/layout/app-shell";

export default async function AppRouteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user } = await getAuthenticatedUser();

  if (!user) {
    const cookieStore = await cookies();
    const hasStaleCookie = Boolean(
      cookieStore.get(FIREBASE_SESSION_COOKIE_NAME)?.value
    );
    redirect(hasStaleCookie ? "/login?session_expired=1" : "/login");
  }

  // Fetch layout guard + shell hydration data in one parallel wave (reused via React.cache in child pages)
  const [profile, rawSubjects, subscription, rawModels] = await Promise.all([
    prisma.profile.findUnique({
      where: { userId: user.id },
      select: {
        name: true,
        university: true,
        onboardingCompleted: true,
      },
    }),
    getRequestSubjectsWithTopics(user.id),
    getRequestUserSubscription(user.id, user.email, user.emailVerified).catch(
      (err) => {
        console.warn("[AppRouteLayout] Non-fatal error loading subscription:", err);
        return null;
      }
    ),
    getActiveModels().catch((err) => {
      console.warn("[AppRouteLayout] Non-fatal error loading AI models:", err);
      return null;
    }),
  ]);

  const subjectCount = rawSubjects.length;
  const hasCompletedOnboarding =
    profile?.onboardingCompleted === true || subjectCount > 0;

  if (!hasCompletedOnboarding) {
    redirect("/onboarding");
  }

  // Auto-backfill legacy users who have subjects but onboardingCompleted === false
  if (!profile?.onboardingCompleted && subjectCount > 0) {
    prisma.profile
      .upsert({
        where: { userId: user.id },
        update: { onboardingCompleted: true },
        create: {
          userId: user.id,
          name: user.email?.split("@")[0] || "Student",
          university: "University",
          onboardingCompleted: true,
        },
      })
      .catch((err) =>
        console.warn("[AppRouteLayout] Onboarding backfill non-fatal error:", err)
      );
  }

  const initialSubjects = rawSubjects.map((s) => ({
    id: s.id,
    name: s.name,
    examDate: s.examDate.toISOString(),
    topics: s.topics.map((t) => ({
      id: t.id,
      status: t.status,
    })),
  }));

  const initialSubscription = subscription
    ? toClientSubscriptionDTO(subscription)
    : undefined;

  const initialModels =
    subscription && rawModels
      ? rawModels.map((m) => ({
          ...m,
          isAuthorized: isTierAuthorized(
            subscription.tier,
            m.requiredTier,
            subscription.isAdmin
          ),
        }))
      : undefined;

  return (
    <AppShell
      initialUserData={{
        userId: user.id,
        profile: profile
          ? {
              name: profile.name,
              university: profile.university,
              email: user.email,
            }
          : { email: user.email },
        subjects: initialSubjects,
        subscription: initialSubscription,
        models: initialModels,
      }}
    >
      {children}
    </AppShell>
  );
}
