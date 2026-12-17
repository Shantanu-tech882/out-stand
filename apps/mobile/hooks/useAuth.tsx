/**
 * hooks/useAuth.tsx
 *
 * Global React Native authentication context and hook for SmartStudy Mobile.
 * Synchronizes with Firebase Authentication state changes and manages session persistence
 * via hardware-backed SecureStore.
 *
 * - Primary Auth: Firebase Authentication (createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut)
 * - Session: Firebase currentUser & ID token (auto-refreshed by Firebase SDK)
 */

import React, { createContext, useContext, useEffect, useState } from "react";
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut as firebaseSignOut,
  sendPasswordResetEmail,
  updateProfile,
  onAuthStateChanged,
  type User as FirebaseUser,
} from "firebase/auth";
import {
  getFirebaseMobileAuth,
  isFirebaseMobileConfigured,
} from "../lib/firebase/client";
import type { MobileAuthUser, MobileAuthSession } from "../types";

export interface AuthContextType {
  user: MobileAuthUser | null;
  session: MobileAuthSession | null;
  isLoading: boolean;
  /** Retained for route-guard parity while a recovery screen is active. */
  isPasswordRecovery: boolean;
  signIn: (email: string, password: string) => Promise<{ error?: string }>;
  signUp: (email: string, password: string, fullName?: string) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<{ error?: string }>;
}

export function mapFirebaseErrorMessage(err: unknown): string {
  if (!err || typeof err !== "object") {
    return "An unexpected error occurred.";
  }

  const code = "code" in err ? String((err as { code: unknown }).code) : "";
  const rawMessage = "message" in err ? String((err as { message: unknown }).message) : "";

  switch (code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Invalid email or password.";
    case "auth/invalid-email":
      return "Please enter a valid email address.";
    case "auth/email-already-in-use":
      return "An account with this email already exists.";
    case "auth/weak-password":
      return "Password must be at least 6 characters.";
    case "auth/user-disabled":
      return "This account has been disabled. Please contact support.";
    case "auth/too-many-requests":
      return "Too many failed attempts. Please try again later.";
    case "auth/network-request-failed":
      return "Network error. Please check your internet connection.";
    case "auth/expired-action-code":
      return "This password reset link has expired. Please request a new one.";
    case "auth/invalid-action-code":
      return "This password reset link is invalid or has already been used.";
    default:
      if (rawMessage.includes("auth/invalid-credential")) {
        return "Invalid email or password.";
      }
      return rawMessage || "Authentication failed. Please try again.";
  }
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<MobileAuthUser | null>(null);
  const [session, setSession] = useState<MobileAuthSession | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const isPasswordRecovery = false;

  useEffect(() => {
    let isMounted = true;

    // 1. Verify mobile Firebase configuration
    if (!isFirebaseMobileConfigured()) {
      console.warn(
        "[Auth] Firebase Mobile is not configured. Check EXPO_PUBLIC_FIREBASE_* in apps/mobile/.env"
      );
      setIsLoading(false);
      return;
    }

    let unsubscribeFirebase: (() => void) | null = null;

    try {
      const auth = getFirebaseMobileAuth();

      // 2. Subscribe to Firebase auth state updates
      unsubscribeFirebase = onAuthStateChanged(auth, async (firebaseUser: FirebaseUser | null) => {
        if (!isMounted) return;

        if (firebaseUser) {
          try {
            const idToken = await firebaseUser.getIdToken();
            if (!isMounted) return;

            const mappedUser: MobileAuthUser = {
              id: firebaseUser.uid,
              uid: firebaseUser.uid,
              email: firebaseUser.email,
              displayName: firebaseUser.displayName,
              emailVerified: firebaseUser.emailVerified,
            };

            setUser(mappedUser);
            setSession({
              access_token: idToken,
              user: mappedUser,
            });
          } catch (tokenErr) {
            console.warn("[Auth] Failed to load ID token on auth change:", tokenErr);
            if (isMounted) {
              const mappedUser: MobileAuthUser = {
                id: firebaseUser.uid,
                uid: firebaseUser.uid,
                email: firebaseUser.email,
                displayName: firebaseUser.displayName,
                emailVerified: firebaseUser.emailVerified,
              };
              setUser(mappedUser);
            }
          }
        } else {
          setUser(null);
          setSession(null);
        }

        setIsLoading(false);
      });
    } catch (err) {
      console.warn("[Auth] Error setting up Firebase auth listener:", err);
      if (isMounted) {
        setIsLoading(false);
      }
    }

    return () => {
      isMounted = false;
      if (unsubscribeFirebase) unsubscribeFirebase();
    };
  }, []);

  const signIn = async (email: string, password: string): Promise<{ error?: string }> => {
    try {
      const auth = getFirebaseMobileAuth();
      const userCredential = await signInWithEmailAndPassword(
        auth,
        email.trim(),
        password
      );

      const idToken = await userCredential.user.getIdToken();
      const mappedUser: MobileAuthUser = {
        id: userCredential.user.uid,
        uid: userCredential.user.uid,
        email: userCredential.user.email,
        displayName: userCredential.user.displayName,
      };

      setUser(mappedUser);
      setSession({
        access_token: idToken,
        user: mappedUser,
      });

      return {};
    } catch (err: unknown) {
      const message = mapFirebaseErrorMessage(err);
      return { error: message };
    }
  };

  const signUp = async (
    email: string,
    password: string,
    fullName?: string
  ): Promise<{ error?: string }> => {
    try {
      const auth = getFirebaseMobileAuth();
      const userCredential = await createUserWithEmailAndPassword(
        auth,
        email.trim(),
        password
      );

      if (fullName && fullName.trim()) {
        try {
          await updateProfile(userCredential.user, {
            displayName: fullName.trim(),
          });
        } catch {
          // Non-blocking profile update failure
        }
      }

      const idToken = await userCredential.user.getIdToken();
      const mappedUser: MobileAuthUser = {
        id: userCredential.user.uid,
        uid: userCredential.user.uid,
        email: userCredential.user.email,
        displayName: fullName?.trim() || userCredential.user.displayName,
      };

      setUser(mappedUser);
      setSession({
        access_token: idToken,
        user: mappedUser,
      });

      return {};
    } catch (err: unknown) {
      const message = mapFirebaseErrorMessage(err);
      return { error: message };
    }
  };

  const signOut = async (): Promise<void> => {
    try {
      if (isFirebaseMobileConfigured()) {
        const auth = getFirebaseMobileAuth();
        await firebaseSignOut(auth);
      }
    } catch (error) {
      console.warn("[Auth] Firebase sign-out error:", error);
    } finally {
      setSession(null);
      setUser(null);
    }
  };

  const resetPassword = async (email: string): Promise<{ error?: string }> => {
    const trimmed = email.trim();
    if (!trimmed) {
      return { error: "Please enter your email address." };
    }

    if (!isFirebaseMobileConfigured()) {
      return { error: "Password reset is unavailable because authentication is not configured." };
    }

    try {
      const auth = getFirebaseMobileAuth();
      await sendPasswordResetEmail(auth, trimmed);
      return {};
    } catch (err: unknown) {
      const errCode = (err as { code?: string })?.code;
      // User enumeration defense: treat "user not found" as success
      if (
        errCode === "auth/user-not-found" ||
        errCode === "auth/invalid-email"
      ) {
        return {};
      }
      const message = mapFirebaseErrorMessage(err);
      return { error: message };
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        isLoading,
        isPasswordRecovery,
        signIn,
        signUp,
        signOut,
        resetPassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
