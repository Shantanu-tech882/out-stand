"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  isFirebaseClientConfigured,
  getFirebaseAuth,
} from "@/lib/firebase/client";
import {
  verifyPasswordResetCode,
  confirmPasswordReset,
} from "firebase/auth";
import { createClient as createSupabaseClient } from "@/lib/supabase/client";
import {
  resetPasswordSchema,
  type ResetPasswordInput,
  APP_NAME,
  APP_TAGLINE,
} from "@smartstudy/shared";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

function ResetPasswordContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  // Extract reset action code from URL query parameters (oobCode or code)
  const oobCode = searchParams.get("oobCode") || searchParams.get("code");

  const [verifying, setVerifying] = useState(true);
  const [accountEmail, setAccountEmail] = useState<string | null>(null);
  const [codeValid, setCodeValid] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [resetSuccess, setResetSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const [isSupabaseRecovery, setIsSupabaseRecovery] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
  });

  useEffect(() => {
    let isMounted = true;

    async function verifyCode() {
      if (!oobCode) {
        // Check if there is an active Supabase recovery session
        try {
          const supabase = createSupabaseClient();
          const { data } = await supabase.auth.getSession();
          if (data.session) {
            if (isMounted) {
              setIsSupabaseRecovery(true);
              setCodeValid(true);
              setVerifying(false);
            }
            return;
          }
        } catch {}

        if (isMounted) {
          setVerifying(false);
          setCodeValid(false);
          setAuthError("No reset code found in URL. Please request a new password reset link.");
        }
        return;
      }

      // Verify Firebase reset code
      if (isFirebaseClientConfigured()) {
        try {
          const auth = getFirebaseAuth();
          const email = await verifyPasswordResetCode(auth, oobCode);
          if (isMounted) {
            setAccountEmail(email);
            setCodeValid(true);
            setVerifying(false);
          }
          return;
        } catch (err: unknown) {
          const errCode = (err as { code?: string })?.code;
          let msg = "Invalid or expired password reset link. Please request a new one.";
          if (errCode === "auth/expired-action-code") {
            msg = "This password reset link has expired. Please request a new one.";
          } else if (errCode === "auth/invalid-action-code") {
            msg = "This password reset link is invalid or has already been used.";
          } else if (errCode === "auth/user-disabled") {
            msg = "This user account has been disabled. Please contact support.";
          }

          // Fall back to check Supabase recovery
          try {
            const supabase = createSupabaseClient();
            const { error: sbError } = await supabase.auth.exchangeCodeForSession(oobCode);
            if (!sbError && isMounted) {
              setIsSupabaseRecovery(true);
              setCodeValid(true);
              setVerifying(false);
              return;
            }
          } catch {}

          if (isMounted) {
            setAuthError(msg);
            setCodeValid(false);
            setVerifying(false);
          }
          return;
        }
      }

      // Supabase-only verification fallback
      try {
        const supabase = createSupabaseClient();
        const { error } = await supabase.auth.exchangeCodeForSession(oobCode);
        if (!error && isMounted) {
          setIsSupabaseRecovery(true);
          setCodeValid(true);
          setVerifying(false);
          return;
        }
      } catch {}

      if (isMounted) {
        setAuthError("Unable to verify reset link. Please request a new one.");
        setCodeValid(false);
        setVerifying(false);
      }
    }

    verifyCode();

    return () => {
      isMounted = false;
    };
  }, [oobCode]);

  const onSubmit = async (data: ResetPasswordInput) => {
    setAuthError(null);
    setLoading(true);

    try {
      if (isSupabaseRecovery) {
        // Supabase recovery path
        const supabase = createSupabaseClient();
        const { error } = await supabase.auth.updateUser({
          password: data.password,
        });

        if (error) {
          setAuthError(error.message);
          setLoading(false);
          return;
        }

        // Sign out Supabase recovery session so user signs in cleanly
        await supabase.auth.signOut();
        setResetSuccess(true);
        setLoading(false);
        return;
      }

      // Firebase recovery path
      if (!oobCode) {
        setAuthError("Missing action code. Please request a new reset link.");
        setLoading(false);
        return;
      }

      const auth = getFirebaseAuth();
      await confirmPasswordReset(auth, oobCode, data.password);

      setResetSuccess(true);
      setLoading(false);
    } catch (err: unknown) {
      const errCode = (err as { code?: string })?.code;
      if (errCode === "auth/weak-password") {
        setAuthError("Password is too weak. Please use at least 6 characters.");
      } else if (errCode === "auth/expired-action-code") {
        setAuthError("This reset code has expired. Please request a new one.");
      } else if (errCode === "auth/invalid-action-code") {
        setAuthError("This reset code is invalid. Please request a new one.");
      } else {
        const message = (err as Error)?.message || "Failed to reset password. Please try again.";
        setAuthError(message);
      }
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
          {verifying ? (
            <div className="py-12 text-center space-y-3">
              <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
              <p className="text-body-sm text-muted-foreground">
                Verifying password reset link...
              </p>
            </div>
          ) : resetSuccess ? (
            <div className="space-y-4 text-center">
              <div className="inline-flex w-12 h-12 rounded-full bg-primary/10 text-primary items-center justify-center mb-1">
                <span className="material-symbols-outlined text-2xl">
                  check_circle
                </span>
              </div>
              <h2 className="text-headline-md font-semibold text-foreground">
                Password Reset Successfully
              </h2>
              <p className="text-body-sm text-muted-foreground">
                Your password has been updated. You can now sign in with your new
                credentials.
              </p>
              <div className="pt-4">
                <Button
                  variant="primary"
                  className="w-full h-12 text-label-md"
                  onClick={() => router.push("/login")}
                >
                  Sign In
                </Button>
              </div>
            </div>
          ) : !codeValid ? (
            <div className="space-y-4 text-center">
              <div className="inline-flex w-12 h-12 rounded-full bg-destructive/10 text-destructive items-center justify-center mb-1">
                <span className="material-symbols-outlined text-2xl">
                  error
                </span>
              </div>
              <h2 className="text-headline-md font-semibold text-foreground">
                Reset Link Invalid
              </h2>
              <p className="text-body-sm text-muted-foreground">
                {authError ||
                  "This reset link is invalid or has expired. Please request a new one."}
              </p>
              <div className="pt-4 space-y-2">
                <Link href="/forgot-password">
                  <Button variant="primary" className="w-full h-12">
                    Request New Link
                  </Button>
                </Link>
                <Link href="/login">
                  <Button variant="secondary" className="w-full h-12">
                    Back to Sign In
                  </Button>
                </Link>
              </div>
            </div>
          ) : (
            <>
              <h2 className="text-headline-md font-semibold text-foreground mb-1">
                Choose a new password
              </h2>
              <p className="text-body-sm text-muted-foreground mb-6">
                {accountEmail
                  ? `Setting a new password for ${accountEmail}`
                  : "Enter and confirm your new password below."}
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
                    htmlFor="password"
                    className="block text-label-md text-foreground"
                  >
                    New password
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
                    Confirm new password
                  </label>
                  <input
                    id="confirmPassword"
                    type="password"
                    placeholder="Re-enter your new password"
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
                  disabled={loading}
                  className="w-full h-12 text-label-md mt-6"
                >
                  {loading ? "Updating password..." : "Reset Password"}
                </Button>
              </form>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen w-full flex items-center justify-center bg-background">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      }
    >
      <ResetPasswordContent />
    </Suspense>
  );
}
