/**
 * components/flashcards/DeckCard.tsx
 *
 * Card component for displaying a flashcard deck in the library.
 * Shows title, card count, due review indicators, and study/delete actions.
 */

import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { colors, spacing, borderRadius, typography, layout } from "../../constants/theme";
import type { FlashcardDeckItem } from "../../types";

interface DeckCardProps {
  deck: FlashcardDeckItem;
  onStudy: (deck: FlashcardDeckItem) => void;
  onDelete: (deck: FlashcardDeckItem) => void;
}

export function DeckCard({ deck, onStudy, onDelete }: DeckCardProps) {
  const cards = deck.cards || [];
  const totalCards = cards.length;

  const now = new Date();
  const dueCards = cards.filter((c) => {
    if (c.reviewStage === 0) return true; // Never reviewed
    if (!c.nextReviewAt) return false;
    return new Date(c.nextReviewAt) <= now;
  }).length;

  const masteredCards = cards.filter((c) => c.reviewStage >= 5).length;
  const masteryPercent = totalCards > 0 ? Math.round((masteredCards / totalCards) * 100) : 0;

  return (
    <View style={styles.card}>
      {/* Header Row: Title & Delete Action */}
      <View style={styles.headerRow}>
        <View style={styles.titleContainer}>
          <Text style={styles.title} numberOfLines={2}>
            {deck.title}
          </Text>
          <Text style={styles.cardCount}>
            {totalCards === 1 ? "1 flashcard" : `${totalCards} flashcards`}
          </Text>
        </View>

        <TouchableOpacity
          style={styles.deleteButton}
          onPress={() => onDelete(deck)}
          activeOpacity={0.7}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Text style={styles.deleteIcon}>🗑️</Text>
        </TouchableOpacity>
      </View>

      {/* Due / Spaced Repetition Status Badges */}
      <View style={styles.badgesRow}>
        {totalCards === 0 ? (
          <View style={[styles.badge, styles.badgeEmpty]}>
            <Text style={[styles.badgeText, styles.badgeTextEmpty]}>Empty Deck</Text>
          </View>
        ) : dueCards > 0 ? (
          <View style={[styles.badge, styles.badgeDue]}>
            <View style={[styles.dot, styles.dotDue]} />
            <Text style={[styles.badgeText, styles.badgeTextDue]}>
              {dueCards === 1 ? "1 card due" : `${dueCards} cards due`}
            </Text>
          </View>
        ) : (
          <View style={[styles.badge, styles.badgeCaughtUp]}>
            <View style={[styles.dot, styles.dotCaughtUp]} />
            <Text style={[styles.badgeText, styles.badgeTextCaughtUp]}>All caught up</Text>
          </View>
        )}

        <View style={[styles.badge, styles.badgeSm2]}>
          <Text style={[styles.badgeText, styles.badgeTextSm2]}>SM-2 Spaced</Text>
        </View>
      </View>

      {/* Mastery Progress Bar */}
      {totalCards > 0 && (
        <View style={styles.progressContainer}>
          <View style={styles.progressHeader}>
            <Text style={styles.progressLabel}>Mastery</Text>
            <Text style={styles.progressValue}>{masteryPercent}%</Text>
          </View>
          <View style={styles.progressBarBackground}>
            <View
              style={[
                styles.progressBarFill,
                { width: `${masteryPercent}%` },
              ]}
            />
          </View>
        </View>
      )}

      {/* Action Footer */}
      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.studyButton, totalCards === 0 && styles.studyButtonDisabled]}
          onPress={() => onStudy(deck)}
          disabled={totalCards === 0}
          activeOpacity={0.8}
        >
          <Text style={styles.studyButtonText}>
            {totalCards === 0 ? "No Cards to Study" : "Study Deck ›"}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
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
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: spacing.sm,
  },
  titleContainer: {
    flex: 1,
    marginRight: spacing.sm,
  },
  title: {
    ...typography.heading3,
    fontSize: 17,
    color: colors.textPrimary,
    lineHeight: 22,
    marginBottom: 2,
  },
  cardCount: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  deleteButton: {
    padding: 6,
    borderRadius: borderRadius.sm,
    backgroundColor: colors.surface,
  },
  deleteIcon: {
    fontSize: 14,
  },
  badgesRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: spacing.xs,
    marginBottom: spacing.md,
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "600",
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },
  badgeDue: {
    backgroundColor: "rgba(245, 158, 11, 0.12)",
    borderColor: "rgba(245, 158, 11, 0.3)",
  },
  dotDue: {
    backgroundColor: colors.warning,
  },
  badgeTextDue: {
    fontSize: 11,
    fontWeight: "600",
    color: colors.warning,
  },
  badgeCaughtUp: {
    backgroundColor: "rgba(16, 185, 129, 0.12)",
    borderColor: "rgba(16, 185, 129, 0.3)",
  },
  dotCaughtUp: {
    backgroundColor: colors.success,
  },
  badgeTextCaughtUp: {
    fontSize: 11,
    fontWeight: "600",
    color: colors.success,
  },
  badgeEmpty: {
    backgroundColor: "rgba(113, 113, 122, 0.12)",
    borderColor: "rgba(113, 113, 122, 0.3)",
  },
  badgeTextEmpty: {
    fontSize: 11,
    fontWeight: "600",
    color: colors.textMuted,
  },
  badgeSm2: {
    backgroundColor: colors.primarySubtle,
    borderColor: "rgba(99, 102, 241, 0.3)",
  },
  badgeTextSm2: {
    fontSize: 11,
    fontWeight: "600",
    color: colors.primary,
  },
  progressContainer: {
    marginBottom: spacing.md,
  },
  progressHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  progressLabel: {
    ...typography.caption,
    color: colors.textSecondary,
    fontSize: 11,
  },
  progressValue: {
    ...typography.caption,
    color: colors.textPrimary,
    fontWeight: "600",
    fontSize: 11,
  },
  progressBarBackground: {
    height: 4,
    backgroundColor: colors.surface,
    borderRadius: 2,
    overflow: "hidden",
  },
  progressBarFill: {
    height: "100%",
    backgroundColor: colors.primary,
    borderRadius: 2,
  },
  footer: {
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
    paddingTop: spacing.sm,
  },
  studyButton: {
    backgroundColor: colors.primary,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.sm + 2,
    alignItems: "center",
    justifyContent: "center",
  },
  studyButtonDisabled: {
    backgroundColor: colors.surfaceCardHover,
    opacity: 0.6,
  },
  studyButtonText: {
    ...typography.button,
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "700",
  },
});
