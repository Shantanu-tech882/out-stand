/**
 * components/dashboard/SubjectProgressSection.tsx
 *
 * Subject curriculum progress section for the student dashboard.
 * Strictly separates API errors from genuine empty database results.
 */

import React from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import type { SubjectItem } from "../../types";
import type { Analytics } from "../../services/analytics-service";
import { SectionErrorCard } from "./SectionErrorCard";
import { colors, spacing, borderRadius, typography } from "../../constants/theme";

interface SubjectProgressSectionProps {
  subjects: SubjectItem[] | null;
  analytics: Analytics | null;
  loading: boolean;
  error: string | null;
  onRetry?: () => void;
}

function formatExamDate(date: string): string {
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) {
    return "Exam date unavailable";
  }
  return parsed.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function SubjectProgressSection({
  subjects,
  analytics,
  loading,
  error,
  onRetry,
}: SubjectProgressSectionProps) {
  return (
    <View style={styles.sectionContainer}>
      {/* Section Header */}
      <View style={styles.sectionHeader}>
        <View>
          <Text style={styles.sectionTitle}>Your Subjects</Text>
          {subjects !== null && !error && (
            <Text style={styles.sectionSubtitle}>
              {subjects.length} active subject{subjects.length === 1 ? "" : "s"}
            </Text>
          )}
        </View>
      </View>

      {/* 1. Loading State (initial fetch) */}
      {loading && subjects === null && (
        <View style={styles.stateCard}>
          <ActivityIndicator size="small" color={colors.primary} />
          <Text style={styles.loadingText}>Loading enrolled subjects…</Text>
        </View>
      )}

      {/* 2. Error State (API failure when no cached subjects exist) */}
      {error && subjects === null && (
        <SectionErrorCard
          title="Could not load your subjects"
          message={error}
          onRetry={onRetry}
        />
      )}

      {/* 3. Background Refresh Error (cached subjects exist) */}
      {error && subjects !== null && (
        <SectionErrorCard
          title="Could not refresh subjects"
          message={error}
          onRetry={onRetry}
        />
      )}

      {/* 4. Genuine Empty State (API succeeded with 0 subjects) */}
      {!loading && !error && subjects !== null && subjects.length === 0 && (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyIcon}>🎓</Text>
          <Text style={styles.emptyTitle}>No subjects yet</Text>
          <Text style={styles.emptyText}>
            Add your subjects and topics to start building your study plan.
          </Text>
        </View>
      )}

      {/* 5. Successful Data State */}
      {subjects !== null &&
        subjects.map((subject) => {
          const analyticsSubject = analytics?.subjectAnalytics.find(
            (item) => item.id === subject.id
          );

          const topicCount =
            analyticsSubject?.totalTopics ??
            subject.topicsCount ??
            subject.topics?.length ??
            0;

          const completion = analyticsSubject?.completionPercent ?? 0;

          return (
            <View key={subject.id} style={styles.subjectCard}>
              <View style={styles.subjectTop}>
                <View style={styles.subjectIcon}>
                  <Text style={styles.subjectIconText}>
                    {subject.name.charAt(0).toUpperCase()}
                  </Text>
                </View>

                <View style={styles.subjectInfo}>
                  <Text style={styles.subjectName} numberOfLines={1}>
                    {subject.name}
                  </Text>
                  <Text style={styles.subjectMeta}>
                    {topicCount} topic{topicCount === 1 ? "" : "s"}
                  </Text>
                </View>

                <Text style={styles.completionText}>{completion}%</Text>
              </View>

              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    { width: `${Math.min(100, completion)}%` },
                  ]}
                />
              </View>

              <Text style={styles.examText}>
                Exam: {formatExamDate(subject.examDate)}
              </Text>
            </View>
          );
        })}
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
  emptyCard: {
    backgroundColor: colors.surfaceCard,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    alignItems: "center",
  },
  emptyIcon: {
    fontSize: 28,
    marginBottom: spacing.xs,
  },
  emptyTitle: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: "700",
    textAlign: "center",
  },
  emptyText: {
    ...typography.bodySmall,
    textAlign: "center",
    marginTop: 4,
    lineHeight: 18,
  },
  subjectCard: {
    backgroundColor: colors.surfaceCard,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  subjectTop: {
    flexDirection: "row",
    alignItems: "center",
  },
  subjectIcon: {
    width: 38,
    height: 38,
    borderRadius: borderRadius.md,
    backgroundColor: colors.accentSubtle,
    justifyContent: "center",
    alignItems: "center",
    marginRight: spacing.sm,
  },
  subjectIconText: {
    color: colors.accent,
    fontSize: 15,
    fontWeight: "700",
  },
  subjectInfo: {
    flex: 1,
    paddingRight: spacing.sm,
  },
  subjectName: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: "600",
  },
  subjectMeta: {
    ...typography.bodySmall,
    marginTop: 2,
  },
  completionText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: "700",
  },
  progressTrack: {
    height: 4,
    backgroundColor: colors.border,
    borderRadius: borderRadius.full,
    marginTop: spacing.sm,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    backgroundColor: colors.primary,
    borderRadius: borderRadius.full,
  },
  examText: {
    ...typography.bodySmall,
    marginTop: spacing.xs,
  },
});

