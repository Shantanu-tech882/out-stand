"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { createClient as createSupabaseClient } from "@/lib/supabase/client";
import {
  isFirebaseClientConfigured,
  getFirebaseAuth,
} from "@/lib/firebase/client";
import { createUserWithEmailAndPassword } from "firebase/auth";
import { signupSchema, type SignupInput, APP_NAME, APP_TAGLINE } from "@smartstudy/shared";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { GoogleAuthSection } from "@/components/auth/google-auth-button";

export default function SignupPage() {
  const router = useRouter();
  const [authError, setAuthError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    router.prefetch("/onboarding");
    router.prefetch("/dashboard");
    if (videoRef.current) {
      videoRef.current.defaultMuted = true;
      videoRef.current.muted = true;
      videoRef.current.play().catch(() => {});
    }
  }, [router]);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SignupInput>({
    resolver: zodResolver(signupSchema),
  });

  const onSubmit = async (data: SignupInput) => {
    setAuthError(null);
    setInfoMessage(null);
    setLoading(true);

    try {
      // 1. Primary path: Firebase Authentication
      if (isFirebaseClientConfigured()) {
        try {
          const auth = getFirebaseAuth();
          const userCredential = await createUserWithEmailAndPassword(
            auth,
            data.email,
            data.password
          );

          // Exchange ID token for secure HttpOnly __session cookie
          const idToken = await userCredential.user.getIdToken();
          const sessionRes = await fetch("/api/auth/session", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${idToken}`,
            },
          });

          if (!sessionRes.ok) {
            const errData = await sessionRes.json().catch(() => ({}));
            throw new Error(errData.error || "Failed to establish secure session");
          }

          const sessionData = await sessionRes.json().catch(() => ({}));
          if (sessionData.onboardingCompleted === false) {
            router.replace("/onboarding");
          } else {
            router.replace("/dashboard");
          }
          router.refresh();
          return;
        } catch (firebaseErr: unknown) {
          const errCode = (firebaseErr as { code?: string })?.code;
          const rawMessage = (firebaseErr as Error)?.message || "";

          if (errCode === "auth/email-already-in-use") {
            setAuthError("An account with this email address already exists.");
          } else if (errCode === "auth/weak-password") {
            setAuthError("Password is too weak. Please use at least 6 characters.");
          } else if (errCode === "auth/invalid-email") {
            setAuthError("Please enter a valid email address.");
          } else if (errCode === "auth/too-many-requests") {
            setAuthError("Too many attempts. Please try again later.");
          } else if (
            errCode === "auth/unauthorized-domain" ||
            rawMessage.includes("auth/unauthorized-domain")
          ) {
            setAuthError("Google Sign-In is not enabled for this domain/IP. Please sign in with email and password.");
          } else if (
            errCode === "auth/popup-closed-by-user" ||
            errCode === "auth/cancelled-popup-request"
          ) {
            setAuthError(null);
          } else {
            let message = rawMessage || "Failed to create account. Please try again.";
            if (/Firebase:\s*Error/i.test(message)) {
              message = "Failed to create account. Please try again.";
            }
            setAuthError(message);
          }
          setLoading(false);
          return;
        }
      }

      // 2. Compatibility path: Supabase Authentication (only if Firebase is not configured)
      const supabase = createSupabaseClient();
      const { data: signUpData, error } = await supabase.auth.signUp({
        email: data.email,
        password: data.password,
      });

      if (error) {
        setAuthError(error.message);
        setLoading(false);
        return;
      }

      // Distinguish between two Supabase states:
      // A) Email confirmation DISABLED -> session returned -> proceed to onboarding
      // B) Email confirmation ENABLED  -> session may be null -> prompt user to confirm email
      if (signUpData.session) {
        router.replace("/onboarding");
        router.refresh();
      } else {
        setInfoMessage(
          "Your account has been created. Please check your email to confirm your account before signing in."
        );
        setLoading(false);
      }
    } catch {
      setAuthError("An unexpected error occurred. Please try again.");
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen w-full flex flex-col justify-center items-center px-margin-mobile py-xl overflow-hidden bg-black">
      {/* Background Motion Video */}
      <video
        ref={videoRef}
        src="/videos/auth-motion-bg.mp4"
        autoPlay
        loop
        muted
        playsInline
        preload="auto"
        className="fixed inset-0 h-full w-full object-cover scale-105 z-0 pointer-events-none"
      />

      {/* Lightweight GPU-composited gradient overlay — NO backdrop-blur on full screen, light enough so the mountain sunrise is clearly visible */}
      <div className="fixed inset-0 bg-gradient-to-b from-black/25 via-black/35 to-black/60 z-[1] pointer-events-none" />

      <div className="relative z-10 w-full max-w-md space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex w-12 h-12 rounded-xl bg-primary items-center justify-center mb-2 shadow-lg shadow-primary/25">
            <span
              className="material-symbols-outlined text-primary-foreground text-2xl"
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              school
            </span>
          </div>
          <h1 className="text-headline-lg font-bold text-white drop-shadow-md">
            {APP_NAME}
          </h1>
          <p className="text-body-md text-zinc-300 drop-shadow">{APP_TAGLINE}</p>
        </div>

        {/* Signup Form Card */}
        <Card className="p-8 bg-card/90 backdrop-blur-md border-border/60 shadow-2xl">
          <h2 className="text-headline-md font-semibold text-foreground mb-6">
            Create your account
          </h2>

          {authError && (
            <div className="mb-6 p-4 rounded-lg bg-destructive-container/20 border border-destructive/30 text-destructive text-body-sm">
              {authError}
            </div>
          )}

          {infoMessage && (
            <div className="mb-6 p-4 rounded-lg bg-primary-container/20 border border-primary/30 text-foreground text-body-sm">
              {infoMessage}
            </div>
          )}

          <GoogleAuthSection
            onAuthError={setAuthError}
            disabled={loading}
            onLoadingChange={setGoogleLoading}
            mode="signup"
          />

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSubmit(onSubmit)(e);
            }}
            className="space-y-4"
          >
            <div className="space-y-1">
              <label
                htmlFor="email"
                className="block text-label-md text-foreground"
              >
                Email address
              </label>
              <input
                id="email"
                type="email"
                placeholder="student@university.edu"
                className="w-full px-4 py-3 rounded-lg bg-input border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                {...register("email")}
              />
              {errors.email && (
                <p className="text-label-sm text-destructive mt-1">
                  {errors.email.message}
                </p>
              )}
            </div>

            <div className="space-y-1">
              <label
                htmlFor="password"
                className="block text-label-md text-foreground"
              >
                Password
              </label>
              <input
                id="password"
                type="password"
                placeholder="Minimum 6 characters"
                className="w-full px-4 py-3 rounded-lg bg-input border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                {...register("password")}
              />
              {errors.password && (
                <p className="text-label-sm text-destructive mt-1">
                  {errors.password.message}
                </p>
              )}
            </div>

            <div className="space-y-1">
              <label
                htmlFor="confirmPassword"
                className="block text-label-md text-foreground"
              >
                Confirm password
              </label>
              <input
                id="confirmPassword"
                type="password"
                placeholder="Re-enter your password"
                className="w-full px-4 py-3 rounded-lg bg-input border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                {...register("confirmPassword")}
              />
              {errors.confirmPassword && (
                <p className="text-label-sm text-destructive mt-1">
                  {errors.confirmPassword.message}
                </p>
              )}
            </div>

            <Button
              type="submit"
              disabled={loading || googleLoading}
              className="w-full h-12 text-label-md mt-6"
            >
              {loading ? "Creating Account..." : "Create Account"}
            </Button>
          </form>

          <div className="mt-6 text-center text-body-sm text-muted-foreground">
            Already have an account?{" "}
            <Link
              href="/login"
              className="text-primary font-semibold hover:underline"
            >
              Sign in
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
