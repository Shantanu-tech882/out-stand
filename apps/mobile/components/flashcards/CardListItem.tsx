/**
 * components/flashcards/CardListItem.tsx
 *
 * Card row display component for the deck card list view.
 * Features question title, answer preview, stage indicator, and edit/delete actions.
 */

import React, { useState } from "react";
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { colors, spacing, borderRadius, typography } from "../../constants/theme";
import type { FlashcardItem } from "../../types";

interface CardListItemProps {
  card: FlashcardItem;
  index: number;
  onEdit: (card: FlashcardItem) => void;
  onDelete: (card: FlashcardItem) => void;
}

const STAGE_LABELS: Record<number, { text: string; color: string; bg: string }> = {
  0: { text: "New", color: colors.textMuted, bg: "rgba(100, 116, 139, 0.15)" },
  1: { text: "Stage 1 (1d)", color: "#ef4444", bg: "rgba(239, 68, 68, 0.15)" },
  2: { text: "Stage 2 (3d)", color: "#f59e0b", bg: "rgba(245, 158, 11, 0.15)" },
  3: { text: "Stage 3 (7d)", color: colors.primary, bg: "rgba(99, 102, 241, 0.15)" },
  4: { text: "Stage 4 (14d)", color: "#38bdf8", bg: "rgba(56, 189, 248, 0.15)" },
  5: { text: "Mastered", color: "#10b981", bg: "rgba(16, 185, 129, 0.15)" },
};

export function CardListItem({
  card,
  index,
  onEdit,
  onDelete,
}: CardListItemProps) {
  const [expanded, setExpanded] = useState(false);
  const stage = STAGE_LABELS[card.reviewStage] || STAGE_LABELS[0];

  return (
    <View style={styles.cardContainer}>
      {/* Top Meta Bar */}
      <View style={styles.metaRow}>
        <View style={styles.badgeGroup}>
          <Text style={styles.indexNumber}>#{index + 1}</Text>
          <View style={[styles.stageBadge, { backgroundColor: stage.bg }]}>
            <Text style={[styles.stageText, { color: stage.color }]}>
              {stage.text}
            </Text>
          </View>
        </View>

        {/* Action Buttons */}
        <View style={styles.actionGroup}>
          <TouchableOpacity
            style={styles.actionBtn}
            onPress={() => onEdit(card)}
            activeOpacity={0.7}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Text style={styles.editIcon}>✏️</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionBtn}
            onPress={() => onDelete(card)}
            activeOpacity={0.7}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Text style={styles.deleteIcon}>🗑️</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Front / Question */}
      <View style={styles.questionSection}>
        <Text style={styles.sectionLabel}>QUESTION</Text>
        <Text style={styles.questionText}>{card.front}</Text>
      </View>

      {/* Back / Answer (Expandable) */}
      <TouchableOpacity
        style={styles.answerSection}
        onPress={() => setExpanded(!expanded)}
        activeOpacity={0.8}
      >
        <View style={styles.answerHeader}>
          <Text style={styles.sectionLabel}>ANSWER</Text>
          <Text style={styles.toggleText}>
            {expanded ? "Collapse ▲" : "Tap to reveal answer ▼"}
          </Text>
        </View>

        {expanded ? (
          <Text style={styles.answerText}>{card.back}</Text>
        ) : (
          <Text style={styles.answerPreview} numberOfLines={1}>
            {card.back}
          </Text>
        )}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  cardContainer: {
    backgroundColor: colors.surfaceCard,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.sm + 4,
  },
  metaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: spacing.sm,
  },
  badgeGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs + 2,
  },
  indexNumber: {
    ...typography.caption,
    fontWeight: "700",
    color: colors.textMuted,
    fontSize: 12,
  },
  stageBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.full,
  },
  stageText: {
    fontSize: 10,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.3,
  },
  actionGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  actionBtn: {
    padding: 4,
  },
  editIcon: {
    fontSize: 14,
  },
  deleteIcon: {
    fontSize: 14,
  },
  questionSection: {
    marginBottom: spacing.sm,
  },
  sectionLabel: {
    ...typography.caption,
    fontSize: 9,
    fontWeight: "800",
    color: colors.textMuted,
    textTransform: "uppercase",
    letterSpacing: 0.8,
    marginBottom: 2,
  },
  questionText: {
    ...typography.body,
    fontSize: 14,
    fontWeight: "600",
    color: colors.textPrimary,
    lineHeight: 20,
  },
  answerSection: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: borderRadius.sm,
    padding: spacing.sm + 2,
  },
  answerHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  toggleText: {
    ...typography.caption,
    fontSize: 10,
    color: colors.primary,
    fontWeight: "600",
  },
  answerPreview: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    fontSize: 12,
    fontStyle: "italic",
    marginTop: 2,
  },
  answerText: {
    ...typography.bodySmall,
    color: colors.textPrimary,
    fontSize: 13,
    lineHeight: 18,
    marginTop: spacing.xs,
  },
});

