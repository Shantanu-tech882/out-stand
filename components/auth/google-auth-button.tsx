"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import type { AuthCredential } from "firebase/auth";
import {
  isFirebaseClientConfigured,
  getFirebaseAuth,
} from "@/lib/firebase/client";
import {
  getGoogleAuthProvider,
  signInWithPopup,
  getAdditionalUserInfo,
  parseGoogleAuthError,
  syncSessionWithServer,
  determinePostAuthDestination,
  linkPendingGoogleAccount,
} from "@/lib/firebase/google-auth-client";
import { Button } from "@/components/ui/button";

export function GoogleIcon({ className = "w-5 h-5" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
        fill="#4285F4"
      />
      <path
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        fill="#34A853"
      />
      <path
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
        fill="#FBBC05"
      />
      <path
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
        fill="#EA4335"
      />
    </svg>
  );
}

interface GoogleAuthSectionProps {
  onAuthError: (message: string | null) => void;
  disabled?: boolean;
  onLoadingChange?: (loading: boolean) => void;
  mode?: "login" | "signup";
}

interface PendingLinkState {
  email: string;
  credential: AuthCredential;
}

export function GoogleAuthSection({
  onAuthError,
  disabled = false,
  onLoadingChange,
  mode = "login",
}: GoogleAuthSectionProps) {
  const router = useRouter();
  const [googleLoading, setGoogleLoading] = useState(false);
  const [pendingLink, setPendingLink] = useState<PendingLinkState | null>(null);
  const [linkPassword, setLinkPassword] = useState("");
  const [linkLoading, setLinkLoading] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);

  const updateLoading = (val: boolean) => {
    setGoogleLoading(val);
    onLoadingChange?.(val);
  };

  const handleGoogleSignIn = async () => {
    onAuthError(null);
    setPendingLink(null);
    setLinkError(null);

    if (!isFirebaseClientConfigured()) {
      onAuthError("Google Sign-In is not configured. Please ensure Firebase client environment variables are set.");
      return;
    }

    updateLoading(true);

    try {
      const auth = getFirebaseAuth();
      const provider = getGoogleAuthProvider();
      const userCredential = await signInWithPopup(auth, provider);

      // Check if user is newly created according to Firebase
      const isNewUserHint = Boolean(getAdditionalUserInfo(userCredential)?.isNewUser);

      // Exchange ID token for secure HttpOnly session cookie
      const idToken = await userCredential.user.getIdToken();
      const sessionResult = await syncSessionWithServer(idToken);

      if (!sessionResult.success) {
        onAuthError(sessionResult.error || "Failed to establish secure session.");
        updateLoading(false);
        return;
      }

      // Route based on actual server onboarding status
      if (sessionResult.onboardingCompleted === false) {
        router.replace("/onboarding");
      } else if (sessionResult.onboardingCompleted === true) {
        router.replace("/dashboard");
      } else {
        const destination = await determinePostAuthDestination(isNewUserHint);
        router.replace(destination);
      }
      router.refresh();
    } catch (error: unknown) {
      const parsed = parseGoogleAuthError(error);

      if (parsed.code === "auth/account-exists-with-different-credential" && parsed.pendingCredential) {
        setPendingLink({
          email: parsed.email || "",
          credential: parsed.pendingCredential,
        });
      } else if (!parsed.isCancelled) {
        onAuthError(parsed.message);
      }
      updateLoading(false);
    }
  };

  const handleLinkAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingLink || !linkPassword) return;

    setLinkLoading(true);
    setLinkError(null);

    try {
      const auth = getFirebaseAuth();
      const linkedUser = await linkPendingGoogleAccount(
        auth,
        pendingLink.email,
        linkPassword,
        pendingLink.credential
      );

      // Exchange ID token for secure session cookie
      const idToken = await linkedUser.getIdToken();
      const sessionResult = await syncSessionWithServer(idToken);

      if (!sessionResult.success) {
        setLinkError(sessionResult.error || "Failed to establish secure session after linking.");
        setLinkLoading(false);
        return;
      }

      // Destination resolution for linked returning user
      if (sessionResult.onboardingCompleted === false) {
        router.replace("/onboarding");
      } else if (sessionResult.onboardingCompleted === true) {
        router.replace("/dashboard");
      } else {
        const destination = await determinePostAuthDestination(false);
        router.replace(destination);
      }
      router.refresh();
    } catch (err: unknown) {
      const errCode = (err as { code?: string })?.code;
      if (errCode === "auth/wrong-password" || errCode === "auth/invalid-credential") {
        setLinkError("Incorrect password. Please verify your password or use forgot password.");
      } else {
        setLinkError((err as Error)?.message || "Failed to link your account. Please try again.");
      }
      setLinkLoading(false);
    }
  };

  const buttonText = googleLoading
    ? "Connecting to Google..."
    : mode === "signup"
    ? "Sign up with Google"
    : "Continue with Google";

  return (
    <div className="w-full space-y-4">
      {/* Account collision resolution panel */}
      {pendingLink && (
        <div className="p-4 rounded-xl bg-white/10 border border-white/15 space-y-3 animate-in fade-in duration-200">
          <div className="flex items-center gap-2 text-white font-semibold text-body-sm">
            <span
              className="material-symbols-outlined text-blue-400 text-xl"
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              link
            </span>
            <span>Link Google to Existing Account</span>
          </div>

          <p className="text-body-sm text-slate-300">
            An account for <strong className="text-white">{pendingLink.email}</strong> was previously registered with a password. Enter your password to securely link your Google account.
          </p>

          {linkError && (
            <div className="p-2.5 rounded-lg bg-red-500/15 border border-red-400/30 text-red-200 text-body-sm">
              {linkError}
            </div>
          )}

          <form onSubmit={handleLinkAccount} className="space-y-3">
            <div>
              <input
                id="link-account-password"
                type="password"
                placeholder="Enter your current password"
                value={linkPassword}
                onChange={(e) => setLinkPassword(e.target.value)}
                autoFocus
                className="w-full px-3.5 py-2.5 rounded-lg bg-slate-900/60 border border-white/15 text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-400/70 focus:border-blue-400/50 text-body-sm"
              />
            </div>

            <div className="flex gap-2">
              <Button
                type="submit"
                size="sm"
                disabled={linkLoading || !linkPassword}
                className="flex-1 text-label-sm"
              >
                {linkLoading ? "Verifying..." : "Link & Continue"}
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={linkLoading}
                onClick={() => {
                  setPendingLink(null);
                  setLinkPassword("");
                  setLinkError(null);
                }}
                className="border-white/20 text-slate-200 hover:bg-white/10 text-label-sm"
              >
                Cancel
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Main Google Sign-In Button */}
      <Button
        type="button"
        variant="secondary"
        disabled={disabled || googleLoading || linkLoading}
        onClick={handleGoogleSignIn}
        className="w-full h-12 flex items-center justify-center gap-3 bg-white/10 border-white/20 hover:bg-white/15 text-white transition-all"
      >
        <GoogleIcon className="w-5 h-5 shrink-0" />
        <span className="font-medium text-label-md">{buttonText}</span>
      </Button>

      {/* Visual divider */}
      <div className="flex items-center gap-3 my-4">
        <div className="h-px flex-1 bg-white/15" />
        <span className="text-label-sm text-slate-300">
          or continue with email
        </span>
        <div className="h-px flex-1 bg-white/15" />
      </div>
    </div>
  );
}
