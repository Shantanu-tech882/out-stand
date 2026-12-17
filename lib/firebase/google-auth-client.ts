import {
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  linkWithCredential,
  getAdditionalUserInfo,
  type Auth,
  type AuthCredential,
  type User,
} from "firebase/auth";

export interface GoogleAuthErrorResult {
  message: string;
  isCancelled: boolean;
  code?: string;
  pendingCredential: AuthCredential | null;
  email: string | null;
}

/**
 * Creates and configures the Firebase GoogleAuthProvider.
 */
export function getGoogleAuthProvider(): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  return provider;
}

/**
 * Translates Firebase errors during Google sign-in into friendly messages,
 * detecting popup cancellation/blocking and account collisions.
 */
export function parseGoogleAuthError(error: unknown): GoogleAuthErrorResult {
  const err = error as {
    code?: string;
    message?: string;
    customData?: { email?: string };
    email?: string;
  };
  const code = err.code || "";
  let pendingCredential: AuthCredential | null = null;
  try {
    pendingCredential = GoogleAuthProvider.credentialFromError(error as any);
  } catch {
    pendingCredential = null;
  }
  const email = err.customData?.email || err.email || null;

  if (code === "auth/popup-closed-by-user") {
    return {
      message: "Sign in was cancelled.",
      isCancelled: true,
      code,
      pendingCredential: null,
      email: null,
    };
  }

  if (code === "auth/popup-blocked") {
    return {
      message: "The sign-in popup was blocked by your browser. Please allow popups for this site and try again.",
      isCancelled: false,
      code,
      pendingCredential: null,
      email: null,
    };
  }

  if (code === "auth/cancelled-popup-request") {
    return {
      message: "Another sign-in request is already in progress. Please complete or close it.",
      isCancelled: true,
      code,
      pendingCredential: null,
      email: null,
    };
  }

  if (code === "auth/account-exists-with-different-credential") {
    return {
      message: "An account already exists with this email address using password sign-in.",
      isCancelled: false,
      code,
      pendingCredential,
      email,
    };
  }

  if (code === "auth/network-request-failed") {
    return {
      message: "A network error occurred. Please check your internet connection and try again.",
      isCancelled: false,
      code,
      pendingCredential: null,
      email: null,
    };
  }

  if (
    code === "auth/unauthorized-domain" ||
    (typeof err.message === "string" && err.message.includes("auth/unauthorized-domain"))
  ) {
    return {
      message:
        "Google Sign-In is not enabled for this domain/IP. Please sign in with email and password.",
      isCancelled: false,
      code: "auth/unauthorized-domain",
      pendingCredential: null,
      email: null,
    };
  }

  let rawMessage = err.message || "Failed to authenticate with Google. Please try again.";
  if (rawMessage.includes("auth/unauthorized-domain")) {
    rawMessage =
      "Google Sign-In is not enabled for this domain/IP. Please sign in with email and password.";
  } else if (/Firebase:\s*Error/i.test(rawMessage)) {
    rawMessage = "Failed to authenticate with Google. Please try again.";
  }

  return {
    message: rawMessage,
    isCancelled: false,
    code,
    pendingCredential,
    email,
  };
}

/**
 * Exchanges a verified Firebase ID token for a secure HttpOnly server session cookie (__session).
 */
export async function syncSessionWithServer(
  idToken: string
): Promise<{ success: boolean; onboardingCompleted?: boolean; error?: string }> {
  try {
    const res = await fetch("/api/auth/session", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${idToken}`,
      },
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      return {
        success: false,
        error: errData.error || "Failed to establish secure session on server.",
      };
    }

    const data = await res.json().catch(() => ({}));
    return {
      success: true,
      onboardingCompleted: data?.onboardingCompleted,
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Network error establishing session.",
    };
  }
}

/**
 * Checks the user's actual server-side onboarding status to determine
 * whether they should be routed to /onboarding or /dashboard.
 */
export async function determinePostAuthDestination(isNewUserHint?: boolean): Promise<string> {
  try {
    const onboardingRes = await fetch("/api/onboarding");
    if (onboardingRes.ok) {
      const data = await onboardingRes.json();
      const hasCompleted = Boolean(
        data?.onboardingCompleted ?? (data?.profile && Array.isArray(data?.subjects) && data.subjects.length > 0)
      );
      return hasCompleted ? "/dashboard" : "/onboarding";
    }
  } catch {
    // If onboarding check endpoint fails, fall back to isNewUserHint
  }

  return isNewUserHint ? "/onboarding" : "/dashboard";
}

/**
 * Explicit, secure account linking when a user already has an email/password account
 * and encounters auth/account-exists-with-different-credential.
 *
 * Verifies existing ownership with password before linking Google credential.
 */
export async function linkPendingGoogleAccount(
  auth: Auth,
  email: string,
  password: string,
  pendingCredential: AuthCredential
): Promise<User> {
  const userCredential = await signInWithEmailAndPassword(auth, email, password);
  const linkResult = await linkWithCredential(userCredential.user, pendingCredential);
  return linkResult.user;
}

export { signInWithPopup, getAdditionalUserInfo };
