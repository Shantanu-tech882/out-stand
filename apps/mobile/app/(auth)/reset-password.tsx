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
import { supabase } from "../../lib/supabase/client";
import { colors, spacing, borderRadius, typography } from "../../constants/theme";

const MIN_PASSWORD_LENGTH = 8;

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
  | { type: "pkce"; code: string }
  | { type: "hash"; accessToken: string; refreshToken: string }
  | { type: "none" };

/**
 * Inspect a deep-link URL and extract whichever recovery token format
 * Supabase has embedded.
 *
 * Priority:
 *   1. Query param  ?code=…           → PKCE flow
 *   2. Hash param   #access_token=…   → Implicit/hash flow (type must be "recovery")
 */
function extractRecoveryToken(url: string): RecoveryTokenResult {
  // 1. PKCE code in query params
  const query = parseQueryParams(url);
  if (query["code"]) {
    return { type: "pkce", code: query["code"] };
  }

  // 2. Hash-based tokens
  const hash = parseHashParams(url);
  if (hash["access_token"] && hash["refresh_token"]) {
    // We check `type === "recovery"` when present to ensure this is a
    // password-recovery link, not a general sign-in link.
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
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);

  /**
   * Process an incoming deep-link URL and attempt to establish a Supabase
   * recovery session.  This is called for both cold-start and warm-start links.
   *
   * PKCE flow: exchangeCodeForSession(code)
   * Hash flow: setSession({ access_token, refresh_token })
   */
  const processRecoveryUrl = useCallback(async (url: string) => {
    // Ignore URLs that are not recovery deep-links for this app
    if (!url) return;

    const token = extractRecoveryToken(url);

    if (token.type === "none") {
      // URL matched our screen but carried no recognisable token.
      // The SDK may have already processed it and will fire PASSWORD_RECOVERY.
      // Stay in "waiting" state.
      return;
    }

    try {
      if (token.type === "pkce") {
        // ── PKCE / Authorization-Code flow ───────────────────────────────
        // Only the code value is passed — never the full URL.
        const { error } = await supabase.auth.exchangeCodeForSession(token.code);
        if (error) {
          setApiError(
            "This recovery link has expired or already been used. Please request a new one."
          );
          setScreenState("error");
          return;
        }
        setScreenState("ready");
      } else if (token.type === "hash") {
        // ── Implicit / hash-token flow ────────────────────────────────────
        // Tokens are consumed by setSession and are never logged.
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
            Choose a strong password. It must be at least{" "}
            {MIN_PASSWORD_LENGTH} characters.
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
