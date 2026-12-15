import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import { prisma } from "@/lib/prisma";
import { OnboardingClient } from "./onboarding-client";

interface OnboardingPageProps {
  searchParams?: Promise<{
    edit?: string;
    from?: string;
    mode?: string;
    [key: string]: string | string[] | undefined;
  }>;
}

export default async function OnboardingPage({ searchParams }: OnboardingPageProps) {
  const { user } = await getAuthenticatedUser();

  if (!user) {
    redirect("/login");
  }

  const resolvedSearchParams = searchParams ? await searchParams : {};
  const isEditMode =
    resolvedSearchParams?.edit === "true" ||
    resolvedSearchParams?.from === "settings" ||
    resolvedSearchParams?.mode === "edit";

  // Reverse guard: If already onboarded, redirect straight to dashboard UNLESS explicitly editing from settings
  if (!isEditMode) {
    const profile = await prisma.profile.findUnique({
      where: { userId: user.id },
      select: { onboardingCompleted: true },
    });

    if (profile?.onboardingCompleted) {
      redirect("/dashboard");
    }
  }

  return <OnboardingClient isEditMode={isEditMode} />;
}
