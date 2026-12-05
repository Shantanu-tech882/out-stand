"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  isFirebaseClientConfigured,
  getFirebaseAuth,
} from "@/lib/firebase/client";
import { sendPasswordResetEmail } from "firebase/auth";
import { createClient as createSupabaseClient } from "@/lib/supabase/client";
import {
  forgotPasswordSchema,
  type ForgotPasswordInput,
} from "@smartstudy/shared";
import { Button } from "@/components/ui/button";
import {
  AuthPageShell,
  AUTH_ERROR_CLASS,
  AUTH_FIELD_ERROR_CLASS,
  AUTH_INPUT_CLASS,
  AUTH_LABEL_CLASS,
  AUTH_LINK_CLASS,
} from "@/components/auth/auth-shell";

export default function ForgotPasswordPage() {
  const [authError, setAuthError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
  });

  const onSubmit = async (data: ForgotPasswordInput) => {
    setAuthError(null);
    setLoading(true);

    try {
      const email = data.email.trim();

      // 1. Primary path: Firebase Authentication
      if (isFirebaseClientConfigured()) {
        try {
          const auth = getFirebaseAuth();
          await sendPasswordResetEmail(auth, email);
          setSubmitted(true);
          setLoading(false);
          return;
        } catch (firebaseErr: unknown) {
          const errCode = (firebaseErr as { code?: string })?.code;

          // Prevent user enumeration: treat "user not found" as generic success
          if (
            errCode === "auth/user-not-found" ||
            errCode === "auth/invalid-email"
          ) {
            setSubmitted(true);
            setLoading(false);
            return;
          }

          if (errCode === "auth/too-many-requests") {
            setAuthError("Too many attempts. Please try again later.");
            setLoading(false);
            return;
          }

          if (errCode === "auth/network-request-failed") {
            setAuthError("Network error. Please check your internet connection.");
            setLoading(false);
            return;
          }

          setAuthError(
            (firebaseErr as Error)?.message ||
              "Failed to send password reset email. Please try again."
          );
          setLoading(false);
          return;
        }
      }

      // 2. Compatibility path: Supabase Authentication (ONLY when Firebase is NOT configured)
      try {
        const supabase = createSupabaseClient();
        await supabase.auth.resetPasswordForEmail(email);
      } catch {
        // Ignored to prevent enumeration
      }

      // Always show generic success for unconfigured Firebase (Supabase compatibility)
      setSubmitted(true);
      setLoading(false);
    } catch {
      // Generic error handling
      setSubmitted(true);
      setLoading(false);
    }
  };

  return (
    <AuthPageShell>
      {submitted ? (
        <div className="space-y-4 text-center">
          <div className="inline-flex w-12 h-12 rounded-full bg-blue-500/15 text-blue-400 items-center justify-center mb-1">
            <span className="material-symbols-outlined text-2xl">
              mark_email_read
            </span>
          </div>
          <h2 className="text-headline-md font-semibold text-white">
            Check your email
          </h2>
          <p className="text-body-sm text-slate-300">
            If an account exists for that email address, we have sent a password
            reset link. Please check your inbox and spam folder.
          </p>
          <div className="pt-4">
            <Link href="/login" className="block">
              <Button
                variant="secondary"
                className="w-full h-12 bg-white/10 border-white/20 hover:bg-white/15 text-white"
              >
                Back to Sign In
              </Button>
            </Link>
          </div>
        </div>
      ) : (
        <>
          <h2 className="text-headline-md font-semibold text-white mb-2">
            Forgot password?
          </h2>
          <p className="text-body-sm text-slate-300 mb-6">
            Enter your account email and we&apos;ll send you a link to reset your password.
          </p>

          {authError && <div className={AUTH_ERROR_CLASS}>{authError}</div>}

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
                <p className={AUTH_FIELD_ERROR_CLASS}>
                  {errors.email.message}
                </p>
              )}
            </div>

            <Button
              type="submit"
              disabled={loading}
              className="w-full h-12 text-label-md mt-6"
            >
              {loading ? "Sending link..." : "Send Reset Link"}
            </Button>
          </form>

          <div className="mt-6 text-center text-body-sm text-slate-300">
            Remember your password?{" "}
            <Link href="/login" className={AUTH_LINK_CLASS}>
              Sign in
            </Link>
          </div>
        </>
      )}
    </AuthPageShell>
  );
}
