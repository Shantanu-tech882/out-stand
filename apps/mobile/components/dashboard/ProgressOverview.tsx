/**
 * components/dashboard/ProgressOverview.tsx
 *
 * Progress and analytics summary bento card for the student dashboard.
 * Displays 30-day consistency, weekly focus minutes, and diagnosed weak topics.
 */

import React from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import type { Analytics } from "../../services/analytics-service";
import { SectionErrorCard } from "./SectionErrorCard";
import { colors, spacing, borderRadius, typography } from "../../constants/theme";

interface ProgressOverviewProps {
  analytics: Analytics | null;
  loading: boolean;
  error: string | null;
  onRetry?: () => void;
}

function formatMinutes(minutes: number): string {
  if (minutes < 60) {
    return `${minutes} min`;
  }
  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;
  return remaining > 0 ? `${hours}h ${remaining}m` : `${hours}h`;
}

export function ProgressOverview({
  analytics,
  loading,
  error,
  onRetry,
}: ProgressOverviewProps) {
  // If no error, not loading, and analytics is null (unconfigured), don't render
  if (!loading && !error && analytics === null) {
    return null;
  }

  return (
    <View style={styles.sectionContainer}>
      <View style={styles.sectionHeader}>
        <View>
          <Text style={styles.sectionTitle}>Your Progress</Text>
          <Text style={styles.sectionSubtitle}>Last 30 days</Text>
        </View>
      </View>

      {/* 1. Loading State */}
      {loading && analytics === null && (
        <View style={styles.stateCard}>
          <ActivityIndicator size="small" color={colors.primary} />
          <Text style={styles.loadingText}>Loading progress analytics…</Text>
        </View>
      )}

      {/* 2. Error State */}
      {error && analytics === null && (
        <SectionErrorCard
          title="Could not load progress metrics"
          message={error}
          onRetry={onRetry}
        />
      )}

      {/* 3. Successful Data State */}
      {analytics !== null && (
        <View style={styles.progressCard}>
          <View style={styles.progressMetric}>
            <Text style={styles.progressValue}>
              {analytics.consistencyScorePercent}%
            </Text>
            <Text style={styles.progressLabel}>Consistency</Text>
          </View>

          <View style={styles.metricDivider} />

          <View style={styles.progressMetric}>
            <Text style={styles.progressValue}>
              {formatMinutes(analytics.weeklyActualMinutes)}
            </Text>
            <Text style={styles.progressLabel}>This week</Text>
          </View>

          <View style={styles.metricDivider} />

          <View style={styles.progressMetric}>
            <Text style={styles.progressValue}>
              {analytics.weakTopics.length}
            </Text>
            <Text style={styles.progressLabel}>Weak topics</Text>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  sectionContainer: {
    marginBottom: spacing.lg,
  },
  sectionHeader: {
    marginBottom: spacing.sm,
  },
  sectionTitle: {
    ...typography.heading2,
  },
  sectionSubtitle: {
    ...typography.bodySmall,
    marginTop: 2,
  },
  stateCard: {
    backgroundColor: colors.surfaceCard,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    alignItems: "center",
    justifyContent: "center",
  },
  loadingText: {
    ...typography.bodySmall,
    marginTop: spacing.sm,
  },
  progressCard: {
    flexDirection: "row",
    backgroundColor: colors.surfaceCard,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: borderRadius.lg,
    paddingVertical: spacing.md,
    alignItems: "center",
  },
  progressMetric: {
    flex: 1,
    alignItems: "center",
    paddingHorizontal: 4,
  },
  metricDivider: {
    width: 1,
    height: 32,
    backgroundColor: colors.border,
  },
  progressValue: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: "700",
  },
  progressLabel: {
    ...typography.bodySmall,
    fontSize: 11,
    marginTop: 2,
    textAlign: "center",
  },
});

