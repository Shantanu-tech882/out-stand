/**
 * components/flashcards/DeckEmptyState.tsx
 *
 * Empty state view shown when student has no flashcard decks.
 * Offers dual actions: AI Generation and Manual Creation.
 */

import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { colors, spacing, borderRadius, typography, layout } from "../../constants/theme";

interface DeckEmptyStateProps {
  onGenerate: () => void;
  onCreateManual: () => void;
}

export function DeckEmptyState({
  onGenerate,
  onCreateManual,
}: DeckEmptyStateProps) {
  return (
    <View style={styles.card}>
      <View style={styles.iconCircle}>
        <Text style={styles.iconText}>🗂️</Text>
      </View>

      <Text style={styles.title}>No Flashcard Decks Yet</Text>
      <Text style={styles.description}>
        Create active recall decks powered by SuperMemo-2 spaced repetition algorithms.
        Generate a complete deck instantly using AI from your syllabus, or start manually.
      </Text>

      <View style={styles.buttonContainer}>
        <TouchableOpacity
          style={styles.primaryButton}
          onPress={onGenerate}
          activeOpacity={0.8}
        >
          <Text style={styles.primaryButtonText}>✨ Generate with AI</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.secondaryButton}
          onPress={onCreateManual}
          activeOpacity={0.8}
        >
          <Text style={styles.secondaryButtonText}>➕ Create Deck Manually</Text>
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
    padding: spacing.xl,
    alignItems: "center",
    marginVertical: spacing.lg,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.primarySubtle,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: spacing.md,
  },
  iconText: {
    fontSize: 28,
  },
  title: {
    ...typography.heading2,
    fontSize: 18,
    color: colors.textPrimary,
    marginBottom: spacing.xs,
    textAlign: "center",
  },
  description: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    textAlign: "center",
    lineHeight: 20,
    marginBottom: spacing.xl,
    maxWidth: 320,
  },
  buttonContainer: {
    width: "100%",
    gap: spacing.sm,
  },
  primaryButton: {
    backgroundColor: colors.primary,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.md,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryButtonText: {
    ...typography.button,
    color: "#ffffff",
    fontWeight: "700",
    fontSize: 14,
  },
  secondaryButton: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.md,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryButtonText: {
    ...typography.button,
    color: colors.textPrimary,
    fontWeight: "600",
    fontSize: 14,
  },
});

