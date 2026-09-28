/**
 * hooks/useAuth.tsx
 *
 * Global React Native authentication context and hook.
 * Synchronizes with Supabase Auth state changes and manages session persistence.
 *
 * PASSWORD_RECOVERY:
 * When the user taps a recovery link, Supabase fires a PASSWORD_RECOVERY event.
 * We surface this as `isPasswordRecovery` so the AuthRouteGuard does NOT redirect
 * the user away from the reset-password screen before they set their new password.
 */

import React, { createContext, useContext, useEffect, useState } from "react";
import type { User, Session, AuthChangeEvent } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase/client";

interface AuthContextType {
  user: User | null;
  session: Session | null;
  isLoading: boolean;
  /** True while a Supabase PASSWORD_RECOVERY session is active. */
  isPasswordRecovery: boolean;
  signIn: (email: string, password: string) => Promise<{ error?: string }>;
  signUp: (email: string, password: string, fullName?: string) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState<boolean>(false);

  useEffect(() => {
    let isMounted = true;

    // 1. Fetch initial session from SecureStore
    supabase.auth
      .getSession()
      .then(({ data: { session } }) => {
        if (isMounted) {
          setSession(session);
          setUser(session?.user ?? null);
          setIsLoading(false);
        }
      })
      .catch((error) => {
        console.warn("[Auth] Failed to load session:", error);
        if (isMounted) {
          setIsLoading(false);
        }
      });

    // 2. Subscribe to auth state updates
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(
      (event: AuthChangeEvent, currentSession: Session | null) => {
        if (!isMounted) return;

        if (event === "PASSWORD_RECOVERY") {
          // A recovery link was tapped — do NOT update user/session yet.
          // The reset-password screen owns this state.
          setIsPasswordRecovery(true);
          setIsLoading(false);
          return;
        }

        // For all other events, clear recovery flag and update state normally.
        setIsPasswordRecovery(false);
        setSession(currentSession);
        setUser(currentSession?.user ?? null);
        setIsLoading(false);
      }
    );

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const signIn = async (email: string, password: string): Promise<{ error?: string }> => {
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        return { error: error.message };
      }
      return {};
    } catch (err: unknown) {
      return {
        error: err instanceof Error ? err.message : "Failed to sign in.",
      };
    }
  };

  const signUp = async (
    email: string,
    password: string,
    fullName?: string
  ): Promise<{ error?: string }> => {
    try {
      const { error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            full_name: fullName?.trim() || "",
          },
        },
      });

      if (error) {
        return { error: error.message };
      }
      return {};
    } catch (err: unknown) {
      return {
        error: err instanceof Error ? err.message : "Failed to create account.",
      };
    }
  };

  const signOut = async (): Promise<void> => {
    try {
      await supabase.auth.signOut();
    } catch (error) {
      console.warn("[Auth] Sign-out error:", error);
    } finally {
      setSession(null);
      setUser(null);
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
