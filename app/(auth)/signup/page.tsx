"use client";

import { useState, useEffect } from "react";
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
import { signupSchema, type SignupInput } from "@smartstudy/shared";
import { Button } from "@/components/ui/button";
import { GoogleAuthSection } from "@/components/auth/google-auth-button";
import {
  AuthPageShell,
  AUTH_ERROR_CLASS,
  AUTH_FIELD_ERROR_CLASS,
  AUTH_INPUT_CLASS,
  AUTH_LABEL_CLASS,
  AUTH_LINK_CLASS,
} from "@/components/auth/auth-shell";

export default function SignupPage() {
  const router = useRouter();
  const [authError, setAuthError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  useEffect(() => {
    router.prefetch("/onboarding");
    router.prefetch("/dashboard");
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
    <AuthPageShell>
      <h2 className="text-headline-md font-semibold text-white mb-6">
        Create your account
      </h2>

      {authError && <div className={AUTH_ERROR_CLASS}>{authError}</div>}

      {infoMessage && (
        <div className="mb-6 p-4 rounded-lg bg-blue-500/15 border border-blue-400/30 text-blue-100 text-body-sm">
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
          <label htmlFor="email" className={AUTH_LABEL_CLASS}>
            Email address
          </label>
          <input
            id="email"
            type="email"
            placeholder="student@university.edu"
            className={AUTH_INPUT_CLASS}
            {...register("email")}
          />
          {errors.email && (
            <p className={AUTH_FIELD_ERROR_CLASS}>{errors.email.message}</p>
          )}
        </div>

        <div className="space-y-1">
          <label htmlFor="password" className={AUTH_LABEL_CLASS}>
            Password
          </label>
          <input
            id="password"
            type="password"
            placeholder="Minimum 6 characters"
            className={AUTH_INPUT_CLASS}
            {...register("password")}
          />
          {errors.password && (
            <p className={AUTH_FIELD_ERROR_CLASS}>
              {errors.password.message}
            </p>
          )}
        </div>

        <div className="space-y-1">
          <label htmlFor="confirmPassword" className={AUTH_LABEL_CLASS}>
            Confirm password
          </label>
          <input
            id="confirmPassword"
            type="password"
            placeholder="Re-enter your password"
            className={AUTH_INPUT_CLASS}
            {...register("confirmPassword")}
          />
          {errors.confirmPassword && (
            <p className={AUTH_FIELD_ERROR_CLASS}>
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

      <div className="mt-6 text-center text-body-sm text-slate-300">
        Already have an account?{" "}
        <Link href="/login" className={AUTH_LINK_CLASS}>
          Sign in
        </Link>
      </div>
    </AuthPageShell>
  );
}
