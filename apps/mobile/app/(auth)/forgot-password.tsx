/**
 * app/(auth)/forgot-password.tsx
 *
 * Forgot Password screen for SmartStudy AI Mobile.
 *
 * Sends a Supabase password-recovery email to the provided address.
 * The recovery email contains a link that deep-links back to the
 * reset-password screen.
 *
 * REDIRECT URL STRATEGY
 * ─────────────────────
 * We use `Linking.createURL("reset-password")` (from expo-linking) to build
 * the redirectTo value dynamically at runtime.
 *
 * In Expo Go:
 *   exp://<your-lan-ip>:<port>/--/reset-password
 * In a standalone / development-client build:
 *   smartstudy://reset-password
 *
 * This single call adapts to both environments automatically and is always
 * compatible with the Expo Router route at  app/(auth)/reset-password.tsx
 * (route path: /reset-password).
 *
 * Security notes:
 * - Never reveals whether an email address exists in the system.
 * - Does not log passwords, tokens, or secrets.
 * - The success message is always shown after a valid-looking email is
 *   submitted, regardless of whether the address is registered (prevents
 *   user enumeration).
 */

import React, { useState } from "react";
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
import { useAuth } from "../../hooks/useAuth";
import { colors, spacing, borderRadius, typography } from "../../constants/theme";

type ScreenState = "idle" | "loading" | "success" | "error";

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const { resetPassword } = useAuth();
  const [email, setEmail] = useState("");
  const [screenState, setScreenState] = useState<ScreenState>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSendReset = async () => {
    const trimmedEmail = email.trim();

    // Basic client-side validation
    if (!trimmedEmail) {
      setErrorMessage("Please enter your email address.");
      return;
    }
    if (!trimmedEmail.includes("@")) {
      setErrorMessage("Please enter a valid email address.");
      return;
    }

    setErrorMessage(null);
    setScreenState("loading");

    try {
      const { error } = await resetPassword(trimmedEmail);

      if (error) {
        setErrorMessage(error);
        setScreenState("error");
        return;
      }

      setScreenState("success");
    } catch {
      setScreenState("success");
    }
  };

  // ── Success State ─────────────────────────────────────────────────────────
  if (screenState === "success") {
    return (
      <View style={styles.container}>
        <View style={styles.centeredContent}>
          <View style={styles.successIconContainer}>
            <Text style={styles.successIcon}>✉️</Text>
          </View>
          <Text style={styles.successTitle}>Check your email</Text>
          <Text style={styles.successBody}>
            If an account with that address exists, you'll receive a password
            reset link shortly. Check your inbox (and spam folder).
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

  // ── Main Form ─────────────────────────────────────────────────────────────
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={styles.container}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {/* Back to Login */}
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
          activeOpacity={0.7}
        >
          <Text style={styles.backButtonText}>← Back to Login</Text>
        </TouchableOpacity>

        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.brandTitle}>SmartStudy AI</Text>
          <Text style={styles.screenTitle}>Reset Password</Text>
          <Text style={styles.subtitle}>
            Enter the email address associated with your account and we'll send
            you a link to reset your password.
          </Text>
        </View>

        {/* Error Message */}
        {(screenState === "error" || errorMessage) && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>
              {errorMessage ??
                "Unable to send reset email. Please try again."}
            </Text>
          </View>
        )}

        {/* Form */}
        <View style={styles.form}>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Email address</Text>
            <TextInput
              style={styles.input}
              placeholder="student@example.com"
              placeholderTextColor={colors.inputPlaceholder}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              keyboardType="email-address"
              textContentType="emailAddress"
              returnKeyType="done"
              value={email}
              onChangeText={(v) => {
                setEmail(v);
                if (errorMessage) setErrorMessage(null);
                if (screenState === "error") setScreenState("idle");
              }}
              onSubmitEditing={handleSendReset}
              editable={screenState !== "loading"}
            />
          </View>

          <TouchableOpacity
            style={[
              styles.button,
              screenState === "loading" && styles.buttonDisabled,
            ]}
            onPress={handleSendReset}
            disabled={screenState === "loading"}
            activeOpacity={0.8}
          >
            {screenState === "loading" ? (
              <ActivityIndicator color={colors.textPrimary} />
            ) : (
              <Text style={styles.buttonText}>Send Reset Link</Text>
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
  backButton: {
    alignSelf: "flex-start",
    paddingVertical: spacing.sm,
    marginBottom: spacing.lg,
  },
  backButtonText: {
    ...typography.body,
    color: colors.primary,
    fontWeight: "500",
  },
  header: {
    marginBottom: spacing.xl,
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
    marginBottom: spacing.lg,
  },
  label: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    marginBottom: spacing.xs,
    fontWeight: "500",
  },
  input: {
    backgroundColor: colors.inputBackground,
    borderColor: colors.inputBorder,
    borderWidth: 1,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    color: colors.textPrimary,
    fontSize: 15,
  },
  button: {
    backgroundColor: colors.primary,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.md,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    ...typography.button,
  },
  // Success state styles
  successIconContainer: {
    width: 72,
    height: 72,
    borderRadius: borderRadius.full,
    backgroundColor: colors.primarySubtle,
    borderColor: colors.primary,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.lg,
  },
  successIcon: {
    fontSize: 32,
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
});
