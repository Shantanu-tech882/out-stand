import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import { FIREBASE_SESSION_COOKIE_NAME } from "@/lib/firebase/auth-constants";
import { isPaymentsEnabled } from "@/lib/billing/payments-config";
import {
  getDailyRatingSnapshot,
  toPublicRatingSummary,
} from "@/lib/ratings/rating-snapshot";
import type { PublicRatingSummary } from "@/lib/ratings/validation";
import { LandingPage } from "@/components/landing/landing-page";

export const metadata: Metadata = {
  title: {
    absolute: "OUT-STAND — Study Workspace Built Around Your Coursework",
  },
  description:
    "Explore OUT-STAND before signing in: organize subjects and notes, attach PDFs or Google Drive files to an adaptive AI Tutor, preview Read-Aloud Listen narration, flashcards, quizzes, and focus timers.",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    url: "/",
    title: "OUT-STAND — Study Workspace Built Around Your Coursework",
    description:
      "Organize subjects, attach PDFs or Drive files to an adaptive AI Tutor, and lock concepts in with flashcards, quizzes, and focus sessions.",
    siteName: "OUT-STAND",
    type: "website",
    images: [
      {
        url: "/opengraph-image",
        width: 1200,
        height: 630,
        alt: "OUT-STAND — Personalized Study Planner",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "OUT-STAND — Study Workspace Built Around Your Coursework",
    description:
      "Adaptive AI Tutor, flashcards, quizzes, notes, and focus timers built around your coursework.",
    images: ["/twitter-image"],
  },
};

interface HomePageProps {
  searchParams: Promise<{ home?: string | string[] }>;
}

export default async function Home({ searchParams }: HomePageProps) {
  const [cookieStore, resolvedSearchParams] = await Promise.all([
    cookies(),
    searchParams,
  ]);
  const hasSessionCookie = Boolean(
    cookieStore.get(FIREBASE_SESSION_COOKIE_NAME)?.value
  );
  const rawHome = resolvedSearchParams?.home;
  const homeValue = Array.isArray(rawHome) ? rawHome[0] : rawHome;
  const bypassToLanding = homeValue === "1" || homeValue === "true";

  // Redirect verified signed-in users immediately (skipping rating snapshot DB work)
  // unless they explicitly pass ?home=1 (or ?home=true) to view the landing page.
  let isAuthenticated = false;
  if (hasSessionCookie && !bypassToLanding) {
    try {
      const { user } = await getAuthenticatedUser();
      isAuthenticated = Boolean(user);
    } catch {
      isAuthenticated = false;
    }

    if (isAuthenticated) {
      redirect("/dashboard");
    }
  }

  const [authResult, ratingResult] = await Promise.allSettled([
    hasSessionCookie && bypassToLanding
      ? getAuthenticatedUser()
      : Promise.resolve({ user: null }),
    getDailyRatingSnapshot().then((snapshot) => toPublicRatingSummary(snapshot)),
  ]);

  if (
    bypassToLanding &&
    authResult.status === "fulfilled" &&
    authResult.value.user
  ) {
    isAuthenticated = true;
  }

  const ratingSummary: PublicRatingSummary | null =
    ratingResult.status === "fulfilled" ? ratingResult.value : null;

  return (
    <LandingPage
      paymentsEnabled={isPaymentsEnabled()}
      isAuthenticated={isAuthenticated}
      ratingSummary={ratingSummary}
    />
  );
}
