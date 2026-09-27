/**
 * app/(auth)/reset-password.tsx
 *
 * Password Reset screen for SmartStudy AI Mobile.
 *
 * Entry point for the Supabase password-recovery deep link:
 *   Expo Go:       exp://<lan-ip>:<port>/--/reset-password
 *   Standalone:    smartstudy://reset-password
 *
 * ── URL FORMAT SUPPORT ───────────────────────────────────────────────────────
 *
 * Supabase issues recovery links in two possible formats:
 *
 * A) PKCE / Authorization-Code flow (current default for new Supabase projects):
 *      https://<project>.supabase.co/auth/v1/verify?
 *        token=<otp>&type=recovery&redirect_to=<appLink>
 *    After Supabase verifies the OTP, it issues a *second* redirect to:
 *      <appLink>?code=<pkce-code>
 *    → We extract the `code` query parameter and pass it to:
 *        supabase.auth.exchangeCodeForSession(code)
 *
 * B) Implicit / hash-token flow (older Supabase projects or explicit config):
 *      <appLink>#access_token=<t>&refresh_token=<t>&type=recovery&...
 *    → We extract `access_token` and `refresh_token` from the URL hash and
 *      call:
 *        supabase.auth.setSession({ access_token, refresh_token })
 *
 * C) PASSWORD_RECOVERY auth event:
 *    If the Supabase JS SDK processes the token automatically (e.g. on Web),
 *    it emits a PASSWORD_RECOVERY event.  We listen for this in both
 *    useAuth.tsx (global) and locally, and transition to the "ready" state.
 *
 * ── FLOW ──────────────────────────────────────────────────────────────────────
 *  1. Screen mounts in "waiting" state (spinner shown).
 *  2. Deep link arrives (cold-start via Linking.getInitialURL, or warm-start
 *     via Linking.addEventListener, or PASSWORD_RECOVERY auth event).
 *  3. extractRecoveryToken() parses the URL for code/hash tokens.
 *  4. We call exchangeCodeForSession(code) or setSession(tokens).
 *  5. On success → screen transitions to "ready" (password form shown).
 *  6. User enters and confirms a new password.
 *  7. supabase.auth.updateUser({ password }) is called.
 *  8. Success → router.replace("/(auth)/login").
 *
 * ── SECURITY NOTES ───────────────────────────────────────────────────────────
 *  - Passwords are NEVER logged.
 *  - Access / refresh tokens are NEVER logged or displayed.
 *  - Recovery tokens are consumed by the Supabase SDK internally.
 */

import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";
import { useRouter } from "expo-router";
import * as Linking from "expo-linking";
import {
  isFirebaseMobileConfigured,
  getFirebaseMobileAuth,
} from "../../lib/firebase/client";
import {
  verifyPasswordResetCode,
  confirmPasswordReset,
} from "firebase/auth";
import { supabase } from "../../lib/supabase/client";
import { colors, spacing, borderRadius, typography } from "../../constants/theme";

const MIN_PASSWORD_LENGTH = 6;

type ScreenState = "waiting" | "ready" | "loading" | "success" | "error";

// ── URL Parsing Helpers ───────────────────────────────────────────────────────

/**
 * Safely parse query parameters from a URL string.
 * Works with both standard HTTP URLs and custom-scheme URLs.
 */
function parseQueryParams(url: string): Record<string, string> {
  try {
    // Normalize: replace custom scheme so URL constructor can parse it
    // e.g. "smartstudy://reset-password?code=abc" or
    //       "exp://192.168.1.1:8081/--/reset-password?code=abc"
    const normalized = url.replace(/^[^:]+:\/\/[^?#]*/, "https://placeholder.invalid/path");
    const parsed = new URL(normalized);
    const params: Record<string, string> = {};
    parsed.searchParams.forEach((value, key) => {
      params[key] = value;
    });
    return params;
  } catch {
    // Fallback: manual regex extraction
    const params: Record<string, string> = {};
    const queryMatch = url.match(/[?&]([^#=&]+)=([^#&]*)/g);
    if (queryMatch) {
      for (const pair of queryMatch) {
        const [k, v] = pair.replace(/^[?&]/, "").split("=");
        if (k) params[decodeURIComponent(k)] = decodeURIComponent(v ?? "");
      }
    }
    return params;
  }
}

/**
 * Safely parse hash fragment parameters from a URL string.
 */
function parseHashParams(url: string): Record<string, string> {
  const params: Record<string, string> = {};
  const hashIndex = url.indexOf("#");
  if (hashIndex === -1) return params;

  const hash = url.slice(hashIndex + 1);
  const pairs = hash.split("&");
  for (const pair of pairs) {
    const eqIndex = pair.indexOf("=");
    if (eqIndex === -1) continue;
    const key = decodeURIComponent(pair.slice(0, eqIndex));
    const value = decodeURIComponent(pair.slice(eqIndex + 1));
    if (key) params[key] = value;
  }
  return params;
}

/**
 * Result of attempting to extract recovery tokens from a URL.
 */
type RecoveryTokenResult =
  | { type: "firebase"; oobCode: string }
  | { type: "code"; code: string }
  | { type: "hash"; accessToken: string; refreshToken: string }
  | { type: "none" };

/**
 * Inspect a deep-link URL and extract recovery token format.
 *
 * Priority:
 *   1. Query param  ?oobCode=…        → Firebase Auth flow
 *   2. Query param  ?code=…           → Firebase / Supabase PKCE flow
 *   3. Hash param   #access_token=…   → Implicit/hash flow (type must be "recovery")
 */
function extractRecoveryToken(url: string): RecoveryTokenResult {
  const query = parseQueryParams(url);

  // 1. Firebase explicit oobCode parameter
  if (query["oobCode"]) {
    return { type: "firebase", oobCode: query["oobCode"] };
  }

  // 2. Query code (could be Firebase or Supabase PKCE)
  if (query["code"]) {
    return { type: "code", code: query["code"] };
  }

  // 3. Hash-based tokens
  const hash = parseHashParams(url);
  if (hash["access_token"] && hash["refresh_token"]) {
    const tokenType = hash["type"];
    if (!tokenType || tokenType === "recovery") {
      return {
        type: "hash",
        accessToken: hash["access_token"],
        refreshToken: hash["refresh_token"],
      };
    }
  }

  return { type: "none" };
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function ResetPasswordScreen() {
  const router = useRouter();
  const [screenState, setScreenState] = useState<ScreenState>("waiting");
  const [firebaseOobCode, setFirebaseOobCode] = useState<string | null>(null);
  const [accountEmail, setAccountEmail] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);

  /**
   * Process an incoming deep-link URL and attempt to verify the recovery token.
   * Supports both Firebase oobCode and Supabase tokens.
   */
  const processRecoveryUrl = useCallback(async (url: string) => {
    // Ignore empty URLs
    if (!url) return;

    const token = extractRecoveryToken(url);

    if (token.type === "none") {
      return;
    }

    try {
      if (token.type === "firebase" || token.type === "code") {
        const actionCode = token.type === "firebase" ? token.oobCode : token.code;

        // Try Firebase verification first if configured
        if (isFirebaseMobileConfigured()) {
          try {
            const auth = getFirebaseMobileAuth();
            const email = await verifyPasswordResetCode(auth, actionCode);
            setAccountEmail(email);
            setFirebaseOobCode(actionCode);
            setScreenState("ready");
            return;
          } catch (firebaseErr: unknown) {
            // If code was passed and Firebase rejected it, try Supabase PKCE fallback
            if (token.type === "code") {
              try {
                const { error: sbError } = await supabase.auth.exchangeCodeForSession(actionCode);
                if (!sbError) {
                  setScreenState("ready");
                  return;
                }
              } catch {}
            }

            const errCode = (firebaseErr as { code?: string })?.code;
            if (errCode === "auth/expired-action-code") {
              setApiError("This password reset link has expired. Please request a new one.");
            } else if (errCode === "auth/invalid-action-code") {
              setApiError("This password reset link is invalid or has already been used.");
            } else if (errCode === "auth/user-disabled") {
              setApiError("This user account has been disabled. Please contact support.");
            } else {
              setApiError("Unable to verify reset link. Please request a new one.");
            }
            setScreenState("error");
            return;
          }
        }

        // Supabase-only verification fallback
        if (token.type === "code") {
          const { error: sbError } = await supabase.auth.exchangeCodeForSession(actionCode);
          if (sbError) {
            setApiError("This recovery link has expired or already been used. Please request a new one.");
            setScreenState("error");
            return;
          }
          setScreenState("ready");
          return;
        }
      } else if (token.type === "hash") {
        const { error } = await supabase.auth.setSession({
          access_token: token.accessToken,
          refresh_token: token.refreshToken,
        });
        if (error) {
          setApiError(
            "This recovery link has expired or already been used. Please request a new one."
          );
          setScreenState("error");
          return;
        }
        setScreenState("ready");
      }
    } catch {
      setApiError("Failed to process recovery link. Please request a new one.");
      setScreenState("error");
    }
  }, []);

  useEffect(() => {
    let isMounted = true;

    // ── 1. Cold-start: app was launched directly by tapping the link ───────
    Linking.getInitialURL().then((url) => {
      if (isMounted && url) {
        processRecoveryUrl(url);
      }
    });

    // ── 2. Warm-start: link opened while app was already running ───────────
    const linkSubscription = Linking.addEventListener("url", ({ url }) => {
      if (isMounted) {
        processRecoveryUrl(url);
      }
    });

    // ── 3. Supabase PASSWORD_RECOVERY auth event ───────────────────────────
    // Fires when the Supabase SDK detects a recovery session (e.g. after
    // exchangeCodeForSession or if detectSessionInUrl is true on Web).
    const {
      data: { subscription: authSubscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (!isMounted) return;
      if (event === "PASSWORD_RECOVERY") {
        setScreenState((current) =>
          current === "waiting" ? "ready" : current
        );
      }
    });

    return () => {
      isMounted = false;
      linkSubscription.remove();
      authSubscription.unsubscribe();
    };
  }, [processRecoveryUrl]);

  // ── Password Validation ───────────────────────────────────────────────────

  const validate = (): boolean => {
    if (!newPassword) {
      setValidationError("Please enter a new password.");
      return false;
    }
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      setValidationError(
        `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`
      );
      return false;
    }
    if (!confirmPassword) {
      setValidationError("Please confirm your new password.");
      return false;
    }
    if (newPassword !== confirmPassword) {
      setValidationError("Passwords do not match.");
      return false;
    }
    return true;
  };

  const handleUpdatePassword = async () => {
    setValidationError(null);
    setApiError(null);

    if (!validate()) return;

    setScreenState("loading");

    try {
      // 1. Firebase password reset
      if (firebaseOobCode) {
        try {
          const auth = getFirebaseMobileAuth();
          await confirmPasswordReset(auth, firebaseOobCode, newPassword);
          setNewPassword("");
          setConfirmPassword("");
          setFirebaseOobCode(null);
          setScreenState("success");
          return;
        } catch (err: unknown) {
          const errCode = (err as { code?: string })?.code;
          if (errCode === "auth/weak-password") {
            setApiError("Password must be at least 6 characters.");
          } else if (errCode === "auth/expired-action-code") {
            setApiError("This reset code has expired. Please request a new one.");
          } else if (errCode === "auth/invalid-action-code") {
            setApiError("This reset code is invalid. Please request a new one.");
          } else {
            setApiError((err as Error)?.message || "Failed to update password. Please try again.");
          }
          setScreenState("ready");
          return;
        }
      }

      // 2. Supabase password reset fallback
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (error) {
        setApiError(
          error.message.includes("same password")
            ? "Your new password must be different from your current password."
            : "Failed to update password. The recovery session may have expired."
        );
        setScreenState("ready");
        return;
      }

      // Clear sensitive state immediately after successful update
      setNewPassword("");
      setConfirmPassword("");
      await supabase.auth.signOut().catch(() => {});
      setScreenState("success");
    } catch {
      setApiError("A network error occurred. Please try again.");
      setScreenState("ready");
    }
  };

  // ── Success State ─────────────────────────────────────────────────────────
  if (screenState === "success") {
    return (
      <View style={styles.container}>
        <View style={styles.centeredContent}>
          <View style={[styles.iconContainer, styles.successIconBg]}>
            <Text style={styles.icon}>✓</Text>
          </View>
          <Text style={styles.successTitle}>Password Updated</Text>
          <Text style={styles.successBody}>
            Your password has been changed successfully. You can now sign in
            with your new password.
          </Text>
          <TouchableOpacity
            style={styles.button}
            onPress={() => router.replace("/(auth)/login")}
            activeOpacity={0.8}
          >
            <Text style={styles.buttonText}>Back to Login</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // ── Error State (expired/invalid link) ────────────────────────────────────
  if (screenState === "error") {
    return (
      <View style={styles.container}>
        <View style={styles.centeredContent}>
          <View style={[styles.iconContainer, styles.errorIconBg]}>
            <Text style={styles.icon}>!</Text>
          </View>
          <Text style={styles.errorTitle}>Link Expired</Text>
          <Text style={styles.errorBody}>
            {apiError ??
              "This recovery link is invalid or has expired. Please request a new one."}
          </Text>
          <TouchableOpacity
            style={styles.button}
            onPress={() => router.replace("/(auth)/forgot-password")}
            activeOpacity={0.8}
          >
            <Text style={styles.buttonText}>Request New Link</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={() => router.replace("/(auth)/login")}
            activeOpacity={0.7}
          >
            <Text style={styles.secondaryButtonText}>Back to Login</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // ── Waiting State ─────────────────────────────────────────────────────────
  if (screenState === "waiting") {
    return (
      <View style={[styles.container, styles.centeredContent]}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[styles.subtitle, { marginTop: spacing.md }]}>
          Verifying recovery link…
        </Text>
      </View>
    );
  }

  // ── Password Form (screenState === "ready" | "loading") ───────────────────
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={styles.container}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.brandTitle}>SmartStudy AI</Text>
          <Text style={styles.screenTitle}>Set New Password</Text>
          <Text style={styles.subtitle}>
            {accountEmail
              ? `Setting a new password for ${accountEmail}`
              : `Choose a strong password. It must be at least ${MIN_PASSWORD_LENGTH} characters.`}
          </Text>
        </View>

        {/* API Error */}
        {apiError && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{apiError}</Text>
          </View>
        )}

        {/* Validation Error */}
        {validationError && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{validationError}</Text>
          </View>
        )}

        {/* Form */}
        <View style={styles.form}>
          {/* New Password */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>New Password</Text>
            <View style={styles.inputRow}>
              <TextInput
                style={styles.inputFlex}
                placeholder="Min. 8 characters"
                placeholderTextColor={colors.inputPlaceholder}
                secureTextEntry={!showNewPassword}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="new-password"
                textContentType="newPassword"
                returnKeyType="next"
                value={newPassword}
                onChangeText={(v) => {
                  setNewPassword(v);
                  if (validationError) setValidationError(null);
                }}
                editable={screenState !== "loading"}
              />
              <TouchableOpacity
                style={styles.eyeButton}
                onPress={() => setShowNewPassword((p) => !p)}
                activeOpacity={0.7}
                accessibilityLabel={
                  showNewPassword ? "Hide password" : "Show password"
                }
              >
                <Text style={styles.eyeIcon}>{showNewPassword ? "🙈" : "👁"}</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Confirm Password */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Confirm New Password</Text>
            <View style={styles.inputRow}>
              <TextInput
                style={styles.inputFlex}
                placeholder="Re-enter your password"
                placeholderTextColor={colors.inputPlaceholder}
                secureTextEntry={!showConfirmPassword}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="new-password"
                textContentType="newPassword"
                returnKeyType="done"
                value={confirmPassword}
                onChangeText={(v) => {
                  setConfirmPassword(v);
                  if (validationError) setValidationError(null);
                }}
                onSubmitEditing={handleUpdatePassword}
                editable={screenState !== "loading"}
              />
              <TouchableOpacity
                style={styles.eyeButton}
                onPress={() => setShowConfirmPassword((p) => !p)}
                activeOpacity={0.7}
                accessibilityLabel={
                  showConfirmPassword
                    ? "Hide confirm password"
                    : "Show confirm password"
                }
              >
                <Text style={styles.eyeIcon}>
                  {showConfirmPassword ? "🙈" : "👁"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Password match indicator */}
          {newPassword.length > 0 && confirmPassword.length > 0 && (
            <View style={styles.matchRow}>
              <Text
                style={[
                  styles.matchText,
                  newPassword === confirmPassword
                    ? styles.matchOk
                    : styles.matchMismatch,
                ]}
              >
                {newPassword === confirmPassword
                  ? "✓ Passwords match"
                  : "✗ Passwords do not match"}
              </Text>
            </View>
          )}

          <TouchableOpacity
            style={[
              styles.button,
              screenState === "loading" && styles.buttonDisabled,
            ]}
            onPress={handleUpdatePassword}
            disabled={screenState === "loading"}
            activeOpacity={0.8}
          >
            {screenState === "loading" ? (
              <ActivityIndicator color={colors.textPrimary} />
            ) : (
              <Text style={styles.buttonText}>Update Password</Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    flexGrow: 1,
    padding: spacing.lg,
  },
  centeredContent: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.lg,
  },
  header: {
    marginBottom: spacing.xl,
    marginTop: spacing.lg,
  },
  brandTitle: {
    ...typography.bodySmall,
    color: colors.primary,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 1.2,
    marginBottom: spacing.xs,
  },
  screenTitle: {
    ...typography.heading1,
    marginBottom: spacing.sm,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
    lineHeight: 22,
  },
  errorBox: {
    backgroundColor: colors.errorSubtle,
    borderColor: colors.error,
    borderWidth: 1,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  errorText: {
    color: colors.error,
    fontSize: 14,
    lineHeight: 20,
  },
  form: {
    width: "100%",
  },
  inputGroup: {
    marginBottom: spacing.md,
  },
  label: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    marginBottom: spacing.xs,
    fontWeight: "500",
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.inputBackground,
    borderColor: colors.inputBorder,
    borderWidth: 1,
    borderRadius: borderRadius.md,
  },
  inputFlex: {
    flex: 1,
    padding: spacing.md,
    color: colors.textPrimary,
    fontSize: 15,
  },
  eyeButton: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    justifyContent: "center",
    alignItems: "center",
  },
  eyeIcon: {
    fontSize: 18,
  },
  matchRow: {
    marginBottom: spacing.md,
  },
  matchText: {
    fontSize: 13,
    fontWeight: "500",
  },
  matchOk: {
    color: colors.success,
  },
  matchMismatch: {
    color: colors.error,
  },
  button: {
    backgroundColor: colors.primary,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.md,
    alignItems: "center",
    justifyContent: "center",
    marginTop: spacing.sm,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    ...typography.button,
  },
  secondaryButton: {
    paddingVertical: spacing.md,
    alignItems: "center",
    justifyContent: "center",
    marginTop: spacing.sm,
  },
  secondaryButtonText: {
    ...typography.body,
    color: colors.primary,
    fontWeight: "500",
  },
  // Icon states
  iconContainer: {
    width: 72,
    height: 72,
    borderRadius: borderRadius.full,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.lg,
  },
  successIconBg: {
    backgroundColor: "rgba(16, 185, 129, 0.12)",
    borderColor: colors.success,
    borderWidth: 1,
  },
  errorIconBg: {
    backgroundColor: colors.errorSubtle,
    borderColor: colors.error,
    borderWidth: 1,
  },
  icon: {
    fontSize: 28,
    color: colors.textPrimary,
    fontWeight: "700",
  },
  successTitle: {
    ...typography.heading2,
    textAlign: "center",
    marginBottom: spacing.md,
  },
  successBody: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: "center",
    lineHeight: 22,
    marginBottom: spacing.xl,
  },
  errorTitle: {
    ...typography.heading2,
    textAlign: "center",
    marginBottom: spacing.md,
  },
  errorBody: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: "center",
    lineHeight: 22,
    marginBottom: spacing.xl,
  },
});
