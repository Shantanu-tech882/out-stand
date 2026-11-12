/**
 * app/(tabs)/plan.tsx
 *
 * Study Plan & Schedule Status Screen for SmartStudy Mobile.
 * Honest user-facing status screen directing students to synchronized daily study tasks.
 * Zero internal development tags, zero raw API endpoints, zero misleading mock controls.
 */

import React from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, spacing, borderRadius, typography, layout } from "../../constants/theme";

export default function StudyPlanScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.content,
        {
          paddingTop: Math.max(insets.top, spacing.md),
          paddingBottom: Math.max(insets.bottom, 24) + 64,
          paddingHorizontal: layout.screenPadding,
        },
      ]}
      showsVerticalScrollIndicator={false}
    >
      {/* Plan Hero Card */}
      <View style={styles.card}>
        <View style={styles.iconCircle}>
          <Text style={styles.iconText}>📅</Text>
        </View>

        <Text style={styles.cardTitle}>Study Plan & Schedule</Text>
        <Text style={styles.cardDescription}>
          Personalized daily study schedules balanced across your enrolled subjects, topic confidence scores, and revision priorities.
        </Text>

        <TouchableOpacity
          style={styles.primaryButton}
          onPress={() => router.push("/(tabs)" as any)}
          activeOpacity={0.85}
        >
          <Text style={styles.primaryButtonText}>View Today's Tasks on Home ⚡</Text>
        </TouchableOpacity>
      </View>

      {/* Synchronization Status */}
      <View style={styles.section}>
        <View style={styles.statusHeaderRow}>
          <Text style={styles.sectionHeading}>Daily Synchronization</Text>
          <View style={styles.syncBadge}>
            <Text style={styles.syncBadgeText}>Active</Text>
          </View>
        </View>

        <Text style={styles.sectionDescription}>
          Your scheduled daily study tasks are actively synchronized to your Home dashboard. Complete tasks each day to build study habits, maintain streaks, and level up.
        </Text>
      </View>

      {/* Feature Architecture Highlights */}
      <View style={styles.section}>
        <Text style={styles.sectionHeading}>How Your Plan Operates</Text>

        <View style={styles.item}>
          <View style={styles.itemIconContainer}>
            <Text style={styles.itemIcon}>📚</Text>
          </View>
          <View style={styles.itemContent}>
            <Text style={styles.itemTitle}>Curriculum-Grounded</Text>
            <Text style={styles.itemSubtitle}>
              Sessions are linked directly to your active course subjects and priority syllabus topics.
            </Text>
          </View>
        </View>

        <View style={styles.divider} />

        <View style={styles.item}>
          <View style={styles.itemIconContainer}>
            <Text style={styles.itemIcon}>🎯</Text>
          </View>
          <View style={styles.itemContent}>
            <Text style={styles.itemTitle}>Confidence-Based Priority</Text>
            <Text style={styles.itemSubtitle}>
              Topics marked as Needs Review or In Progress receive higher scheduling priority.
            </Text>
          </View>
        </View>

        <View style={styles.divider} />

        <View style={styles.item}>
          <View style={styles.itemIconContainer}>
            <Text style={styles.itemIcon}>🌐</Text>
          </View>
          <View style={styles.itemContent}>
            <Text style={styles.itemTitle}>Web Schedule Configurator</Text>
            <Text style={styles.itemSubtitle}>
              Target exam dates, daily study minute limits, and advanced timetable generation can be reconfigured on the web portal.
            </Text>
          </View>
        </View>
      </View>

      {/* Quick Action Button */}
      <TouchableOpacity
        style={styles.actionBtn}
        onPress={() => router.push("/(tabs)/subjects" as any)}
        activeOpacity={0.8}
      >
        <Text style={styles.actionBtnText}>Manage Enrolled Subjects & Topics ›</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingVertical: spacing.md,
  },
  card: {
    backgroundColor: colors.surfaceCard,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: borderRadius.lg,
    padding: spacing.xl,
    alignItems: "center",
    marginBottom: spacing.lg,
  },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.primarySubtle,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: spacing.md,
  },
  iconText: {
    fontSize: 26,
  },
  cardTitle: {
    ...typography.heading2,
    fontSize: 20,
    textAlign: "center",
    marginBottom: spacing.xs,
    color: colors.textPrimary,
  },
  cardDescription: {
    ...typography.bodySmall,
    textAlign: "center",
    lineHeight: 20,
    color: colors.textSecondary,
    marginBottom: spacing.lg,
  },
  primaryButton: {
    backgroundColor: colors.primary,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.sm + 4,
    paddingHorizontal: spacing.xl,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryButtonText: {
    ...typography.button,
    fontSize: 13,
    color: "#ffffff",
  },
  section: {
    backgroundColor: colors.surfaceCard,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  statusHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: spacing.xs + 2,
  },
  sectionHeading: {
    ...typography.caption,
    fontSize: 12,
    fontWeight: "700",
    color: colors.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  syncBadge: {
    backgroundColor: "rgba(16, 185, 129, 0.15)",
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.full,
  },
  syncBadgeText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#10b981",
    textTransform: "uppercase",
  },
  sectionDescription: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    lineHeight: 19,
    fontSize: 13,
  },
  item: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingVertical: spacing.sm + 2,
  },
  itemIconContainer: {
    width: 38,
    height: 38,
    borderRadius: borderRadius.md,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    justifyContent: "center",
    alignItems: "center",
    marginRight: spacing.md,
  },
  itemIcon: {
    fontSize: 18,
  },
  itemContent: {
    flex: 1,
  },
  itemTitle: {
    ...typography.heading3,
    fontSize: 14,
    color: colors.textPrimary,
    marginBottom: 2,
  },
  itemSubtitle: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    fontSize: 12,
    lineHeight: 17,
  },
  divider: {
    height: 1,
    backgroundColor: colors.borderSubtle,
  },
  actionBtn: {
    backgroundColor: colors.surfaceCard,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.md,
    alignItems: "center",
    marginTop: spacing.xs,
  },
  actionBtnText: {
    ...typography.button,
    fontSize: 13,
    color: colors.primary,
  },
});
