/**
 * components/dashboard/SectionErrorCard.tsx
 *
 * Dedicated error state card for individual dashboard sections.
 * Displays a descriptive error message and an action button to retry.
 */

import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { colors, spacing, borderRadius, typography } from "../../constants/theme";

interface SectionErrorCardProps {
  title: string;
  message?: string;
  onRetry?: () => void;
  retrying?: boolean;
}

export function SectionErrorCard({
  title,
  message = "Unable to load data. Please check your connection and try again.",
  onRetry,
  retrying = false,
}: SectionErrorCardProps) {
  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Text style={styles.icon}>⚠️</Text>
        <Text style={styles.title}>{title}</Text>
      </View>

      <Text style={styles.message}>{message}</Text>

      {onRetry && (
        <TouchableOpacity
          style={[styles.retryButton, retrying && styles.retryButtonDisabled]}
          onPress={onRetry}
          disabled={retrying}
          activeOpacity={0.8}
        >
          <Text style={styles.retryText}>
            {retrying ? "Retrying…" : "Retry"}
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.errorSubtle,
    borderColor: colors.error,
    borderWidth: 1,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: spacing.xs,
  },
  icon: {
    fontSize: 16,
    marginRight: spacing.sm,
  },
  title: {
    ...typography.heading3,
    fontSize: 14,
    color: colors.textPrimary,
    fontWeight: "700",
  },
  message: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
  },
  retryButton: {
    alignSelf: "flex-start",
    backgroundColor: colors.error,
    borderRadius: borderRadius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
  },
  retryButtonDisabled: {
    opacity: 0.6,
  },
  retryText: {
    color: colors.textPrimary,
    fontSize: 12,
    fontWeight: "600",
  },
});

