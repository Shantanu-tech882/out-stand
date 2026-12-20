import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import { FIREBASE_SESSION_COOKIE_NAME } from "@/lib/firebase/auth-constants";
import { prisma } from "@/lib/prisma";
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

  // Prevent direct URL bypass on all (app) routes (e.g. /tutor, /notes, /quizzes, /subjects):
  // Check user profile onboarding completion and subjects count
  const [profile, subjectCount] = await Promise.all([
    prisma.profile.findUnique({
      where: { userId: user.id },
      select: { onboardingCompleted: true },
    }),
    prisma.subject.count({
      where: { userId: user.id },
    }),
  ]);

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

  return <AppShell>{children}</AppShell>;
}
