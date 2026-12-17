/**
 * components/flashcards/RatingControls.tsx
 *
 * Recall rating action bar for flashcard reviews.
 * Displays Again (1), Hard (2), Good (3), Easy (4) buttons with SuperMemo-2 interval previews.
 * Enforces immediate locking during in-flight review submissions.
 */

import React from "react";
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { colors, spacing, borderRadius, typography } from "../../constants/theme";
import { REVIEW_INTERVALS_DAYS } from "@smartstudy/shared";

interface RatingControlsProps {
  onRate: (rating: 1 | 2 | 3 | 4) => void;
  isReviewing: boolean;
  currentStage: number;
}

export function RatingControls({
  onRate,
  isReviewing,
  currentStage,
}: RatingControlsProps) {
  // Interval preview helpers
  const getIntervalText = (stage: number) => {
    if (stage >= 5) return "Mastered";
    const idx = Math.max(0, Math.min(stage - 1, REVIEW_INTERVALS_DAYS.length - 1));
    return `${REVIEW_INTERVALS_DAYS[idx]}d`;
  };

  const againPreview = "1d";
  const hardPreview = getIntervalText(Math.max(1, currentStage));
  const goodPreview = getIntervalText(Math.min(5, currentStage + 1));
  const easyPreview = getIntervalText(Math.min(5, currentStage + 2));

  return (
    <View style={styles.container}>
      <Text style={styles.sectionLabel}>Rate Recall Quality (SuperMemo-2)</Text>

      {isReviewing && (
        <View style={styles.loadingBanner}>
          <ActivityIndicator size="small" color={colors.primary} />
          <Text style={styles.loadingBannerText}>Recording review & updating schedule...</Text>
        </View>
      )}

      <View style={styles.buttonRow}>
        {/* Rating 1: Again */}
        <TouchableOpacity
          style={[styles.rateButton, styles.againBtn, isReviewing && styles.btnDisabled]}
          onPress={() => onRate(1)}
          disabled={isReviewing}
          activeOpacity={0.7}
        >
          <Text style={[styles.rateTitle, styles.againText]}>Again</Text>
          <Text style={[styles.rateInterval, styles.againText]}>{againPreview}</Text>
        </TouchableOpacity>

        {/* Rating 2: Hard */}
        <TouchableOpacity
          style={[styles.rateButton, styles.hardBtn, isReviewing && styles.btnDisabled]}
          onPress={() => onRate(2)}
          disabled={isReviewing}
          activeOpacity={0.7}
        >
          <Text style={[styles.rateTitle, styles.hardText]}>Hard</Text>
          <Text style={[styles.rateInterval, styles.hardText]}>{hardPreview}</Text>
        </TouchableOpacity>

        {/* Rating 3: Good */}
        <TouchableOpacity
          style={[styles.rateButton, styles.goodBtn, isReviewing && styles.btnDisabled]}
          onPress={() => onRate(3)}
          disabled={isReviewing}
          activeOpacity={0.7}
        >
          <Text style={[styles.rateTitle, styles.goodText]}>Good</Text>
          <Text style={[styles.rateInterval, styles.goodText]}>{goodPreview}</Text>
        </TouchableOpacity>

        {/* Rating 4: Easy */}
        <TouchableOpacity
          style={[styles.rateButton, styles.easyBtn, isReviewing && styles.btnDisabled]}
          onPress={() => onRate(4)}
          disabled={isReviewing}
          activeOpacity={0.7}
        >
          <Text style={[styles.rateTitle, styles.easyText]}>Easy</Text>
          <Text style={[styles.rateInterval, styles.easyText]}>{easyPreview}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
    paddingTop: spacing.sm,
  },
  sectionLabel: {
    ...typography.caption,
    color: colors.textSecondary,
    fontSize: 11,
    textAlign: "center",
    marginBottom: spacing.sm,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    fontWeight: "700",
  },
  loadingBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  loadingBannerText: {
    ...typography.caption,
    color: colors.primary,
    fontSize: 12,
  },
  buttonRow: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  rateButton: {
    flex: 1,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.md,
    paddingHorizontal: 4,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    minHeight: 58,
  },
  btnDisabled: {
    opacity: 0.4,
  },
  rateTitle: {
    ...typography.button,
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 2,
  },
  rateInterval: {
    ...typography.caption,
    fontSize: 10,
    fontWeight: "600",
  },
  // Again: Red/Error
  againBtn: {
    backgroundColor: "rgba(239, 68, 68, 0.12)",
    borderColor: "rgba(239, 68, 68, 0.3)",
  },
  againText: {
    color: colors.error,
  },
  // Hard: Amber/Warning
  hardBtn: {
    backgroundColor: "rgba(245, 158, 11, 0.12)",
    borderColor: "rgba(245, 158, 11, 0.3)",
  },
  hardText: {
    color: colors.warning,
  },
  // Good: Indigo/Primary
  goodBtn: {
    backgroundColor: colors.primarySubtle,
    borderColor: "rgba(99, 102, 241, 0.3)",
  },
  goodText: {
    color: colors.primary,
  },
  // Easy: Emerald/Success
  easyBtn: {
    backgroundColor: "rgba(16, 185, 129, 0.12)",
    borderColor: "rgba(16, 185, 129, 0.3)",
  },
  easyText: {
    color: colors.success,
  },
});

