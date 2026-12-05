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
import { signInWithEmailAndPassword } from "firebase/auth";
import { loginSchema, type LoginInput } from "@smartstudy/shared";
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

export default function LoginPage() {
  const router = useRouter();
  const [authError, setAuthError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  useEffect(() => {
    router.prefetch("/dashboard");
    router.prefetch("/onboarding");
  }, [router]);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data: LoginInput) => {
    setAuthError(null);
    setLoading(true);

    try {
      // 1. Primary path: Firebase Authentication
      if (isFirebaseClientConfigured()) {
        try {
          const auth = getFirebaseAuth();
          const userCredential = await signInWithEmailAndPassword(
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

          if (
            errCode === "auth/user-not-found" ||
            errCode === "auth/invalid-credential" ||
            errCode === "auth/wrong-password"
          ) {
            setAuthError("Invalid email or password. Please check your credentials.");
          } else if (errCode === "auth/too-many-requests") {
            setAuthError("Too many failed attempts. Please try again later.");
          } else if (errCode === "auth/user-disabled") {
            setAuthError("This account has been disabled. Please contact support.");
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
            let message = rawMessage || "Failed to sign in. Please try again.";
            if (/Firebase:\s*Error/i.test(message)) {
              message = "Failed to sign in. Please try again.";
            }
            setAuthError(message);
          }
          setLoading(false);
          return;
        }
      }

      // 2. Compatibility path: Supabase Authentication (only if Firebase is not configured)
      const supabase = createSupabaseClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: data.email,
        password: data.password,
      });

      if (error) {
        setAuthError(error.message);
        setLoading(false);
        return;
      }

      router.replace("/dashboard");
      router.refresh();
    } catch (unexpectedErr) {
      setAuthError("An unexpected error occurred. Please try again.");
      setLoading(false);
    }
  };

  return (
    <AuthPageShell>
      <h2 className="text-headline-md font-semibold text-white mb-6">
        Welcome back
      </h2>

      {authError && <div className={AUTH_ERROR_CLASS}>{authError}</div>}

      <GoogleAuthSection
        onAuthError={setAuthError}
        disabled={loading}
        onLoadingChange={setGoogleLoading}
        mode="login"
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
          <div className="flex items-center justify-between">
            <label htmlFor="password" className={AUTH_LABEL_CLASS}>
              Password
            </label>
            <Link
              href="/forgot-password"
              className={`text-label-sm ${AUTH_LINK_CLASS}`}
            >
              Forgot password?
            </Link>
          </div>
          <input
            id="password"
            type="password"
            placeholder="••••••••"
            className={AUTH_INPUT_CLASS}
            {...register("password")}
          />
          {errors.password && (
            <p className={AUTH_FIELD_ERROR_CLASS}>
              {errors.password.message}
            </p>
          )}
        </div>

        <Button
          type="submit"
          disabled={loading || googleLoading}
          className="w-full h-12 text-label-md mt-6"
        >
          {loading ? "Signing in..." : "Sign In"}
        </Button>
      </form>

      <div className="mt-6 text-center text-body-sm text-slate-300">
        Don&apos;t have an account?{" "}
        <Link href="/signup" className={AUTH_LINK_CLASS}>
          Sign up
        </Link>
      </div>
    </AuthPageShell>
  );
}
