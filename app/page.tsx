import type { Metadata } from "next";
import { cookies } from "next/headers";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import { FIREBASE_SESSION_COOKIE_NAME } from "@/lib/firebase/auth-constants";
import { isPaymentsEnabled } from "@/lib/billing/payments-config";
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

export default async function Home() {
  const cookieStore = await cookies();
  const hasSessionCookie = Boolean(
    cookieStore.get(FIREBASE_SESSION_COOKIE_NAME)?.value
  );

  let isAuthenticated = false;
  if (hasSessionCookie) {
    try {
      const { user } = await getAuthenticatedUser();
      isAuthenticated = Boolean(user);
    } catch {
      isAuthenticated = false;
    }
  }

  return (
    <LandingPage
      paymentsEnabled={isPaymentsEnabled()}
      isAuthenticated={isAuthenticated}
    />
  );
}
