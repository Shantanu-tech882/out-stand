/**
 * app/index.tsx
 *
 * Authenticated Home / Dashboard placeholder for SmartStudy Mobile Foundation.
 * Includes development-only diagnostics to verify:
 * 1. Supabase Bearer Auth
 * 2. GET /api/subjects connectivity
 * 3. @smartstudy/shared contract resolution
 */

import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  StyleSheet,
  Platform,
} from "react-native";
import { useAuth } from "../hooks/useAuth";
import { subjectService } from "../services/subject-service";
import { getApiBaseUrl } from "../lib/api/client";
import {
  XP_REWARDS,
  calculateNextReviewDate,
  type PriorityLevel,
} from "@smartstudy/shared";
import { colors, spacing, borderRadius, typography } from "../constants/theme";
import type { SubjectItem } from "../types";

export default function HomeScreen() {
  const { user, session, isLoading, signOut } = useAuth();
  const [isVerifyingApi, setIsVerifyingApi] = useState(false);
  const [apiResult, setApiResult] = useState<{
    success: boolean;
    data?: SubjectItem[];
    error?: string;
    timestamp?: string;
  } | null>(null);

  // If session is still loading or unauthenticated (redirecting), render loading spinner
  if (isLoading || !user) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  // Demonstrate shared package utility usage
  const nextReviewDemo = calculateNextReviewDate(new Date(), 2);
  const samplePriority: PriorityLevel = "HIGH";

  const handleTestApi = async () => {
    setIsVerifyingApi(true);
    setApiResult(null);

    try {
      const subjects = await subjectService.getSubjects();
      setApiResult({
        success: true,
        data: subjects,
        timestamp: new Date().toLocaleTimeString(),
      });
    } catch (err: unknown) {
      setApiResult({
        success: false,
        error: err instanceof Error ? err.message : "API request failed.",
        timestamp: new Date().toLocaleTimeString(),
      });
    } finally {
      setIsVerifyingApi(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* User Header */}
      <View style={styles.userCard}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {user?.email?.charAt(0).toUpperCase() || "S"}
          </Text>
        </View>
        <View style={styles.userInfo}>
          <Text style={styles.greeting}>Welcome back,</Text>
          <Text style={styles.userEmail}>{user?.email || "Student"}</Text>
          <Text style={styles.userId}>UID: {user?.id?.slice(0, 16)}...</Text>
        </View>
        <TouchableOpacity
          style={styles.signOutButton}
          onPress={signOut}
          activeOpacity={0.7}
        >
          <Text style={styles.signOutText}>Sign Out</Text>
        </TouchableOpacity>
      </View>

      {/* Production Placeholder Notice */}
      <View style={styles.placeholderCard}>
        <Text style={styles.cardHeader}>Mobile App Foundation Active</Text>
        <Text style={styles.bodyText}>
          Phase 3 mobile foundation is online. Full student screens (Notes, Quizzes,
          Flashcards, AI Tutor) will be populated in subsequent phases.
        </Text>
      </View>

      {/* Development-Only Verification Section */}
      {__DEV__ && (
        <View style={styles.devCard}>
          <View style={styles.devHeaderRow}>
            <Text style={styles.devBadge}>DEV DIAGNOSTICS</Text>
            <Text style={styles.devSub}>Phase 4 Mobile Verification</Text>
          </View>

          {/* Config & Shared Verification */}
          <View style={styles.diagGroup}>
            <Text style={styles.diagLabel}>API Base URL:</Text>
            <Text style={styles.diagValue}>{getApiBaseUrl()}</Text>
          </View>

          <View style={styles.diagGroup}>
            <Text style={styles.diagLabel}>Bearer Auth Token (Firebase):</Text>
            <Text style={styles.diagValue}>
              {session?.access_token ? "Bearer Token Present (Ready)" : "No Token"}
            </Text>
          </View>

          <View style={styles.diagGroup}>
            <Text style={styles.diagLabel}>@smartstudy/shared Contracts:</Text>
            <Text style={styles.diagValue}>
              Priority: {samplePriority} | Focus XP: {XP_REWARDS.FOCUS_SESSION} |
              Next Review: {nextReviewDemo ? nextReviewDemo.toISOString().split("T")[0] : "N/A"}
            </Text>
          </View>

          {/* Test GET /api/subjects action */}
          <TouchableOpacity
            style={[styles.testButton, isVerifyingApi && styles.buttonDisabled]}
            onPress={handleTestApi}
            disabled={isVerifyingApi}
            activeOpacity={0.8}
          >
            {isVerifyingApi ? (
              <ActivityIndicator color={colors.textPrimary} size="small" />
            ) : (
              <Text style={styles.testButtonText}>
                Verify API: GET /api/subjects
              </Text>
            )}
          </TouchableOpacity>

          {/* API Verification Result */}
          {apiResult && (
            <View
              style={[
                styles.resultBox,
                apiResult.success ? styles.resultSuccess : styles.resultError,
              ]}
            >
              <Text style={styles.resultTitle}>
                {apiResult.success
                  ? `Success (${apiResult.timestamp})`
                  : `Failed (${apiResult.timestamp})`}
              </Text>
              {apiResult.success ? (
                <Text style={styles.resultBody}>
                  Subjects loaded: {apiResult.data?.length ?? 0}
                  {"\n"}
                  {JSON.stringify(apiResult.data?.slice(0, 2), null, 2)}
                </Text>
              ) : (
                <Text style={styles.resultBody}>{apiResult.error}</Text>
              )}
            </View>
          )}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: "center",
    alignItems: "center",
  },
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.md,
  },
  userCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surfaceCard,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: borderRadius.full,
    backgroundColor: colors.primarySubtle,
    borderColor: colors.primary,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    marginRight: spacing.md,
  },
  avatarText: {
    color: colors.primary,
    fontWeight: "700",
    fontSize: 18,
  },
  userInfo: {
    flex: 1,
  },
  greeting: {
    ...typography.bodySmall,
  },
  userEmail: {
    ...typography.heading3,
    fontSize: 16,
  },
  userId: {
    ...typography.bodySmall,
    color: colors.textMuted,
    fontSize: 11,
  },
  signOutButton: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.sm,
    backgroundColor: colors.surfaceCardHover,
  },
  signOutText: {
    ...typography.bodySmall,
    color: colors.error,
    fontWeight: "600",
  },
  placeholderCard: {
    backgroundColor: colors.surfaceCard,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  cardHeader: {
    ...typography.heading3,
    marginBottom: spacing.xs,
  },
  bodyText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  devCard: {
    backgroundColor: colors.surface,
    borderColor: colors.borderSubtle,
    borderWidth: 1,
    borderRadius: borderRadius.md,
    padding: spacing.md,
  },
  devHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: spacing.md,
  },
  devBadge: {
    backgroundColor: colors.primarySubtle,
    color: colors.primary,
    fontSize: 11,
    fontWeight: "700",
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
    marginRight: spacing.sm,
  },
  devSub: {
    ...typography.bodySmall,
    color: colors.textMuted,
  },
  diagGroup: {
    marginBottom: spacing.sm,
  },
  diagLabel: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    fontWeight: "600",
  },
  diagValue: {
    ...typography.bodySmall,
    color: colors.textPrimary,
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
    fontSize: 12,
  },
  testButton: {
    backgroundColor: colors.primary,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.sm,
    alignItems: "center",
    justifyContent: "center",
    marginTop: spacing.md,
  },
  testButtonText: {
    ...typography.button,
    fontSize: 14,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  resultBox: {
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 1,
  },
  resultSuccess: {
    backgroundColor: "rgba(16, 185, 129, 0.1)",
    borderColor: colors.success,
  },
  resultError: {
    backgroundColor: colors.errorSubtle,
    borderColor: colors.error,
  },
  resultTitle: {
    fontWeight: "600",
    fontSize: 13,
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  resultBody: {
    fontSize: 12,
    color: colors.textSecondary,
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
  },
});
