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
  APP_NAME,
  APP_TAGLINE,
} from "@smartstudy/shared";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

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
    <div className="min-h-screen w-full flex flex-col justify-center items-center px-margin-mobile py-xl bg-background">
      <div className="w-full max-w-md space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex w-12 h-12 rounded-xl bg-primary items-center justify-center mb-2">
            <span
              className="material-symbols-outlined text-primary-foreground text-2xl"
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              school
            </span>
          </div>
          <h1 className="text-headline-lg font-bold text-foreground">
            {APP_NAME}
          </h1>
          <p className="text-body-md text-muted-foreground">{APP_TAGLINE}</p>
        </div>

        {/* Card */}
        <Card className="p-8">
          {submitted ? (
            <div className="space-y-4 text-center">
              <div className="inline-flex w-12 h-12 rounded-full bg-primary/10 text-primary items-center justify-center mb-1">
                <span className="material-symbols-outlined text-2xl">
                  mark_email_read
                </span>
              </div>
              <h2 className="text-headline-md font-semibold text-foreground">
                Check your email
              </h2>
              <p className="text-body-sm text-muted-foreground">
                If an account exists for that email address, we have sent a password
                reset link. Please check your inbox and spam folder.
              </p>
              <div className="pt-4">
                <Link href="/login">
                  <Button variant="secondary" className="w-full h-12">
                    Back to Sign In
                  </Button>
                </Link>
              </div>
            </div>
          ) : (
            <>
              <h2 className="text-headline-md font-semibold text-foreground mb-2">
                Forgot password?
              </h2>
              <p className="text-body-sm text-muted-foreground mb-6">
                Enter your account email and we&apos;ll send you a link to reset your password.
              </p>

              {authError && (
                <div className="mb-6 p-4 rounded-lg bg-destructive-container/20 border border-destructive/30 text-destructive text-body-sm">
                  {authError}
                </div>
              )}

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

                <Button
                  type="submit"
                  disabled={loading}
                  className="w-full h-12 text-label-md mt-6"
                >
                  {loading ? "Sending link..." : "Send Reset Link"}
                </Button>
              </form>

              <div className="mt-6 text-center text-body-sm text-muted-foreground">
                Remember your password?{" "}
                <Link
                  href="/login"
                  className="text-primary font-semibold hover:underline"
                >
                  Sign in
                </Link>
              </div>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
