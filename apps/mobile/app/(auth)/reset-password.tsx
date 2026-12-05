/**
 * app/(auth)/reset-password.tsx
 *
 * Password Reset screen for SmartStudy AI Mobile.
 *
 * Entry point for the Firebase password-recovery deep link:
 *   Expo Go:       exp://<lan-ip>:<port>/--/reset-password
 *   Standalone:    smartstudy://reset-password
 *
 * ── FLOW ──────────────────────────────────────────────────────────────────────
 *  1. Screen mounts in "waiting" state (spinner shown).
 *  2. Deep link arrives (cold-start via Linking.getInitialURL, or warm-start
 *     via Linking.addEventListener) with `?oobCode=...` or `?code=...`.
 *  3. verifyPasswordResetCode() checks the action code against Firebase Auth.
 *  4. On success → screen transitions to "ready" (password form shown).
 *  5. User enters and confirms a new password.
 *  6. confirmPasswordReset() completes the update cleanly.
 *  7. Success → router.replace("/(auth)/login").
 *
 * ── SECURITY NOTES ───────────────────────────────────────────────────────────
 *  - Passwords are NEVER logged.
 *  - Reset action codes are NEVER logged or displayed.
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
    // e.g. "smartstudy://reset-password?oobCode=abc" or
    //       "exp://192.168.1.1:8081/--/reset-password?oobCode=abc"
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
 * Inspect a deep-link URL and extract a Firebase password reset action code
 * (`?oobCode=...` or `?code=...`).
 */
function extractActionCode(url: string): string | null {
  const query = parseQueryParams(url);
  return query["oobCode"] || query["code"] || null;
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
   * Process an incoming deep-link URL and verify the Firebase oobCode.
   */
  const processRecoveryUrl = useCallback(async (url: string) => {
    if (!url) return;

    const actionCode = extractActionCode(url);
    if (!actionCode) {
      return;
    }

    if (!isFirebaseMobileConfigured()) {
      setApiError("Password reset is unavailable because authentication is not configured.");
      setScreenState("error");
      return;
    }

    try {
      const auth = getFirebaseMobileAuth();
      const email = await verifyPasswordResetCode(auth, actionCode);
      setAccountEmail(email);
      setFirebaseOobCode(actionCode);
      setScreenState("ready");
    } catch (firebaseErr: unknown) {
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

    return () => {
      isMounted = false;
      linkSubscription.remove();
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

    if (!firebaseOobCode || !isFirebaseMobileConfigured()) {
      setApiError("Missing or invalid password reset code. Please request a new link.");
      setScreenState("error");
      return;
    }

    setScreenState("loading");

    try {
      const auth = getFirebaseMobileAuth();
      await confirmPasswordReset(auth, firebaseOobCode, newPassword);
      setNewPassword("");
      setConfirmPassword("");
      setFirebaseOobCode(null);
      setScreenState("success");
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
