/**
 * components/dashboard/GamificationStats.tsx
 *
 * Responsive gamification summary card displaying Streak, XP, and Level.
 */

import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { colors, spacing, borderRadius, typography } from "../../constants/theme";

interface GamificationStatsProps {
  streakDays: number;
  xp: number;
  level: number;
}

export function GamificationStats({
  streakDays,
  xp,
  level,
}: GamificationStatsProps) {
  return (
    <View style={styles.statsCard}>
      <View style={styles.stat}>
        <Text style={styles.statIcon}>🔥</Text>
        <Text style={styles.statValue}>{streakDays}</Text>
        <Text style={styles.statLabel}>Day streak</Text>
      </View>

      <View style={styles.statDivider} />

      <View style={styles.stat}>
        <Text style={styles.statIcon}>⭐</Text>
        <Text style={styles.statValue}>{xp}</Text>
        <Text style={styles.statLabel}>XP</Text>
      </View>

      <View style={styles.statDivider} />

      <View style={styles.stat}>
        <Text style={styles.statIcon}>◈</Text>
        <Text style={styles.statValue}>{level}</Text>
        <Text style={styles.statLabel}>Level</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  statsCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surfaceCard,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: borderRadius.lg,
    paddingVertical: spacing.md,
    marginBottom: spacing.lg,
  },
  stat: {
    flex: 1,
    alignItems: "center",
    paddingHorizontal: 4,
  },
  statIcon: {
    fontSize: 16,
    marginBottom: 2,
  },
  statValue: {
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: "700",
  },
  statLabel: {
    ...typography.bodySmall,
    fontSize: 11,
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 32,
    backgroundColor: colors.border,
  },
});

