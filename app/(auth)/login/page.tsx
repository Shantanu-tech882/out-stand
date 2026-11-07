"use client";

import { useState } from "react";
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
import { loginSchema, type LoginInput, APP_NAME, APP_TAGLINE } from "@smartstudy/shared";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { GoogleAuthSection } from "@/components/auth/google-auth-button";

export default function LoginPage() {
  const router = useRouter();
  const [authError, setAuthError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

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
    console.log("[LOGIN DEBUG] onSubmit started with email:", data.email);
    console.log("[LOGIN DEBUG] isFirebaseClientConfigured:", isFirebaseClientConfigured());

    try {
      // 1. Primary path: Firebase Authentication
      if (isFirebaseClientConfigured()) {
        try {
          const auth = getFirebaseAuth();
          console.log("[LOGIN DEBUG] calling signInWithEmailAndPassword");
          const userCredential = await signInWithEmailAndPassword(
            auth,
            data.email,
            data.password
          );
          console.log("[LOGIN DEBUG] signInWithEmailAndPassword succeeded, user:", userCredential.user.uid);

          // Exchange ID token for secure HttpOnly __session cookie
          const idToken = await userCredential.user.getIdToken();
          console.log("[LOGIN DEBUG] got idToken, fetching /api/auth/session");
          const sessionRes = await fetch("/api/auth/session", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${idToken}`,
            },
          });
          console.log("[LOGIN DEBUG] sessionRes status:", sessionRes.status);

          if (!sessionRes.ok) {
            const errData = await sessionRes.json().catch(() => ({}));
            throw new Error(errData.error || "Failed to establish secure session");
          }

          console.log("[LOGIN DEBUG] Navigating to /dashboard");
          router.push("/dashboard");
          router.refresh();
          return;
        } catch (firebaseErr: unknown) {
          console.error("[LOGIN DEBUG] Caught in Firebase block:", firebaseErr);
          const errCode = (firebaseErr as { code?: string })?.code;

          // If credential is unknown to Firebase, attempt Supabase compatibility fallback
          const isUnknownAccount =
            errCode === "auth/user-not-found" ||
            errCode === "auth/invalid-credential" ||
            errCode === "auth/wrong-password";

          console.log("[LOGIN DEBUG] isUnknownAccount:", isUnknownAccount, "code:", errCode);

          if (!isUnknownAccount) {
            // Definite Firebase error (e.g. rate-limit, network)
            const message = (firebaseErr as Error)?.message || "Failed to sign in";
            setAuthError(message);
            setLoading(false);
            return;
          }
        }
      }

      // 2. Compatibility path: Supabase Authentication
      console.log("[LOGIN DEBUG] Entering Supabase compatibility path");
      const supabase = createSupabaseClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: data.email,
        password: data.password,
      });
      console.log("[LOGIN DEBUG] Supabase signIn returned error:", error);

      if (error) {
        setAuthError(error.message);
        setLoading(false);
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch (unexpectedErr) {
      console.error("[LOGIN DEBUG] Caught in outer unexpected block:", unexpectedErr);
      setAuthError("An unexpected error occurred. Please try again.");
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

        {/* Login Form Card */}
        <Card className="p-8">
          <h2 className="text-headline-md font-semibold text-foreground mb-6">
            Welcome back
          </h2>

          {authError && (
            <div className="mb-6 p-4 rounded-lg bg-destructive-container/20 border border-destructive/30 text-destructive text-body-sm">
              {authError}
            </div>
          )}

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
              <div className="flex items-center justify-between">
                <label
                  htmlFor="password"
                  className="block text-label-md text-foreground"
                >
                  Password
                </label>
                <Link
                  href="/forgot-password"
                  className="text-label-sm text-primary hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <input
                id="password"
                type="password"
                placeholder="••••••••"
                className="w-full px-4 py-3 rounded-lg bg-input border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                {...register("password")}
              />
              {errors.password && (
                <p className="text-label-sm text-destructive mt-1">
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

          <div className="mt-6 text-center text-body-sm text-muted-foreground">
            Don&apos;t have an account?{" "}
            <Link
              href="/signup"
              className="text-primary font-semibold hover:underline"
            >
              Sign up
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
