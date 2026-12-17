/**
 * components/subjects/TopicRow.tsx
 *
 * Topic item row with status checkbox, confidence 1-5 rating pills, and actions.
 */

import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import type { TopicItem } from "../../types";
import { colors, spacing, borderRadius, typography } from "../../constants/theme";

interface TopicRowProps {
  topic: TopicItem;
  updating: boolean;
  onToggleStatus: (topic: TopicItem) => void;
  onConfidenceChange: (topic: TopicItem, newConfidence: number) => void;
  onEditPress: (topic: TopicItem) => void;
  onDeletePress: (topic: TopicItem) => void;
}

const CONFIDENCE_COLORS: Record<number, string> = {
  1: "#ef4444", // Red
  2: "#f59e0b", // Amber
  3: "#eab308", // Yellow
  4: "#84cc16", // Lime
  5: "#10b981", // Emerald
};

export function TopicRow({
  topic,
  updating,
  onToggleStatus,
  onConfidenceChange,
  onEditPress,
  onDeletePress,
}: TopicRowProps) {
  // Topic status mapping:
  // - PENDING   → In Progress
  // - WEAK      → Needs Review
  // - COMPLETED → Completed
  const isCompleted = topic.status === "COMPLETED";
  const isWeak = topic.status === "WEAK" || topic.confidence <= 2;

  return (
    <View style={styles.card}>
      {/* Top Row: Checkbox + Topic Name + Actions */}
      <View style={styles.topRow}>
        <TouchableOpacity
          style={[styles.checkbox, isCompleted && styles.checkboxCompleted]}
          onPress={() => onToggleStatus(topic)}
          disabled={updating}
          activeOpacity={0.7}
        >
          {isCompleted && <Text style={styles.checkmark}>✓</Text>}
        </TouchableOpacity>

        <View style={styles.nameContainer}>
          <Text
            style={[styles.topicName, isCompleted && styles.topicNameCompleted]}
            numberOfLines={2}
          >
            {topic.name}
          </Text>

          <View style={styles.statusRow}>
            {isCompleted ? (
              <View style={[styles.statusBadge, styles.badgeCompleted]}>
                <Text style={styles.statusTextCompleted}>Completed</Text>
              </View>
            ) : isWeak ? (
              <View style={[styles.statusBadge, styles.badgeWeak]}>
                <Text style={styles.statusTextWeak}>Needs Review</Text>
              </View>
            ) : (
              <View style={[styles.statusBadge, styles.badgePending]}>
                <Text style={styles.statusTextPending}>In Progress</Text>
              </View>
            )}
          </View>
        </View>

        <View style={styles.actions}>
          <TouchableOpacity
            style={styles.actionBtn}
            onPress={() => onEditPress(topic)}
            disabled={updating}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Text style={styles.actionIcon}>✏️</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionBtn}
            onPress={() => onDeletePress(topic)}
            disabled={updating}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Text style={styles.actionIcon}>🗑️</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Bottom Row: 1-5 Confidence Selector */}
      <View style={styles.confidenceRow}>
        <Text style={styles.confidenceLabel}>Confidence:</Text>

        <View style={styles.ratingGroup}>
          {[1, 2, 3, 4, 5].map((level) => {
            const isSelected = topic.confidence === level;
            const levelColor = CONFIDENCE_COLORS[level];

            return (
              <TouchableOpacity
                key={level}
                style={[
                  styles.ratingPill,
                  isSelected && {
                    backgroundColor: levelColor,
                    borderColor: levelColor,
                  },
                ]}
                onPress={() => onConfidenceChange(topic, level)}
                disabled={updating}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.ratingPillText,
                    isSelected && styles.ratingPillTextActive,
                  ]}
                >
                  {level}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surfaceCard,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.sm + 2,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: borderRadius.sm,
    borderWidth: 2,
    borderColor: colors.border,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 2,
    marginRight: spacing.md,
  },
  checkboxCompleted: {
    backgroundColor: colors.success,
    borderColor: colors.success,
  },
  checkmark: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "700",
  },
  nameContainer: {
    flex: 1,
    paddingRight: spacing.sm,
  },
  topicName: {
    ...typography.body,
    color: colors.textPrimary,
    fontWeight: "600",
  },
  topicNameCompleted: {
    color: colors.textMuted,
    textDecorationLine: "line-through",
  },
  statusRow: {
    flexDirection: "row",
    marginTop: 4,
  },
  statusBadge: {
    paddingHorizontal: spacing.xs + 2,
    paddingVertical: 2,
    borderRadius: borderRadius.sm - 2,
    borderWidth: 1,
  },
  badgeCompleted: {
    backgroundColor: "rgba(16, 185, 129, 0.12)",
    borderColor: colors.success,
  },
  statusTextCompleted: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.success,
  },
  badgeWeak: {
    backgroundColor: "rgba(245, 158, 11, 0.12)",
    borderColor: colors.warning,
  },
  statusTextWeak: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.warning,
  },
  badgePending: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
  },
  statusTextPending: {
    fontSize: 11,
    fontWeight: "600",
    color: colors.textMuted,
  },
  actions: {
    flexDirection: "row",
    gap: spacing.xs,
  },
  actionBtn: {
    width: 32,
    height: 32,
    borderRadius: borderRadius.sm,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  actionIcon: {
    fontSize: 13,
  },
  confidenceRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
  },
  confidenceLabel: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    fontSize: 12,
  },
  ratingGroup: {
    flexDirection: "row",
    gap: 6,
  },
  ratingPill: {
    width: 28,
    height: 28,
    borderRadius: borderRadius.full,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  ratingPillText: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.textSecondary,
  },
  ratingPillTextActive: {
    color: "#ffffff",
  },
});

