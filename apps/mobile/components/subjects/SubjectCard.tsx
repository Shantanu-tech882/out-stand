/**
 * components/subjects/SubjectCard.tsx
 *
 * Subject curriculum card displaying exam countdown, topic metrics, and actions.
 */

import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import type { SubjectItem } from "../../types";
import { colors, spacing, borderRadius, typography, layout } from "../../constants/theme";

interface SubjectCardProps {
  subject: SubjectItem;
  onPress: () => void;
  onEditPress: () => void;
  onDeletePress: () => void;
}

function formatExamDate(dateStr: string): string {
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) {
    return "Date unavailable";
  }
  return parsed.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function calculateDaysRemaining(dateStr: string): number {
  const exam = new Date(dateStr).getTime();
  const now = new Date().getTime();
  const diffTime = exam - now;
  return Math.max(0, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));
}

export function SubjectCard({
  subject,
  onPress,
  onEditPress,
  onDeletePress,
}: SubjectCardProps) {
  const daysUntil = calculateDaysRemaining(subject.examDate);
  const topics = subject.topics || [];
  const topicCount = subject.topicsCount ?? topics.length;

  const weakTopics = topics.filter(
    (t) => t.status === "WEAK" || t.confidence <= 2
  ).length;

  const initial = subject.name.charAt(0).toUpperCase() || "S";

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={onPress}
      activeOpacity={0.8}
    >
      {/* Top Header Row */}
      <View style={styles.headerRow}>
        <View style={styles.iconCircle}>
          <Text style={styles.iconText}>{initial}</Text>
        </View>

        <View style={styles.titleContainer}>
          <Text style={styles.subjectName} numberOfLines={1}>
            {subject.name}
          </Text>
          <Text style={styles.examDateText}>
            Exam: {formatExamDate(subject.examDate)}
          </Text>
        </View>

        {/* Action icons */}
        <View style={styles.actionsRow}>
          <TouchableOpacity
            style={styles.actionButton}
            onPress={onEditPress}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            activeOpacity={0.7}
          >
            <Text style={styles.actionIcon}>✏️</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionButton}
            onPress={onDeletePress}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            activeOpacity={0.7}
          >
            <Text style={styles.actionIcon}>🗑️</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Middle Countdown & Topic Meta Row */}
      <View style={styles.metaRow}>
        <View style={[styles.badge, daysUntil <= 7 ? styles.badgeUrgent : styles.badgeNormal]}>
          <Text style={[styles.badgeText, daysUntil <= 7 ? styles.badgeTextUrgent : styles.badgeTextNormal]}>
            ⏳ {daysUntil} day{daysUntil === 1 ? "" : "s"} left
          </Text>
        </View>

        <View style={styles.topicBadge}>
          <Text style={styles.topicBadgeText}>
            📚 {topicCount} topic{topicCount === 1 ? "" : "s"}
          </Text>
        </View>
      </View>

      {/* Weak Topics Warning Alert (if applicable) */}
      {weakTopics > 0 && (
        <View style={styles.weakAlert}>
          <Text style={styles.weakAlertIcon}>⚠️</Text>
          <Text style={styles.weakAlertText}>
            {weakTopics} weak topic{weakTopics === 1 ? "" : "s"} need review
          </Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surfaceCard,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: borderRadius.lg,
    padding: layout.cardPadding,
    marginBottom: layout.cardMarginBottom,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: spacing.md,
  },
  iconCircle: {
    width: 42,
    height: 42,
    borderRadius: borderRadius.md,
    backgroundColor: colors.primarySubtle,
    borderWidth: 1,
    borderColor: colors.primary,
    justifyContent: "center",
    alignItems: "center",
    marginRight: spacing.md,
  },
  iconText: {
    color: colors.primary,
    fontSize: 18,
    fontWeight: "700",
  },
  titleContainer: {
    flex: 1,
    paddingRight: spacing.xs,
  },
  subjectName: {
    ...typography.heading3,
    fontSize: 17,
    color: colors.textPrimary,
  },
  examDateText: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    marginTop: 2,
  },
  actionsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  actionButton: {
    width: 36,
    height: 36,
    borderRadius: borderRadius.sm,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  actionIcon: {
    fontSize: 14,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    flexWrap: "wrap",
  },
  badge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
  },
  badgeNormal: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
  },
  badgeUrgent: {
    backgroundColor: "rgba(245, 158, 11, 0.12)",
    borderColor: colors.warning,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: "600",
  },
  badgeTextNormal: {
    color: colors.textSecondary,
  },
  badgeTextUrgent: {
    color: colors.warning,
  },
  topicBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: borderRadius.sm,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
  },
  topicBadgeText: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.textSecondary,
  },
  weakAlert: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(245, 158, 11, 0.1)",
    borderColor: "rgba(245, 158, 11, 0.3)",
    borderWidth: 1,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginTop: spacing.md,
  },
  weakAlertIcon: {
    fontSize: 14,
    marginRight: spacing.sm,
  },
  weakAlertText: {
    ...typography.bodySmall,
    color: colors.warning,
    fontWeight: "600",
  },
});

