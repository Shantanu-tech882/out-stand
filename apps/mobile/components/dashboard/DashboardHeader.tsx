/**
 * components/dashboard/DashboardHeader.tsx
 *
 * Header greeting and avatar component for the student dashboard.
 */

import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { colors, spacing, borderRadius, typography } from "../../constants/theme";

interface DashboardHeaderProps {
  firstName: string;
  subtitle?: string;
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export function DashboardHeader({
  firstName,
  subtitle = "Ready to study?",
}: DashboardHeaderProps) {
  const greeting = getGreeting();
  const initial = firstName.charAt(0).toUpperCase() || "S";

  return (
    <View style={styles.header}>
      <View style={styles.headerText}>
        <Text style={styles.greeting}>{greeting},</Text>
        <Text style={styles.name} numberOfLines={1}>
          {firstName} 👋
        </Text>
        <Text style={styles.subtitle}>{subtitle}</Text>
      </View>

      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{initial}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: spacing.md,
  },
  headerText: {
    flex: 1,
    paddingRight: spacing.sm,
  },
  greeting: {
    ...typography.body,
    color: colors.textSecondary,
  },
  name: {
    ...typography.heading1,
    marginTop: 2,
  },
  subtitle: {
    ...typography.bodySmall,
    marginTop: 2,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: borderRadius.full,
    backgroundColor: colors.primarySubtle,
    borderWidth: 1.5,
    borderColor: colors.primary,
    justifyContent: "center",
    alignItems: "center",
  },
  avatarText: {
    color: colors.primary,
    fontSize: 19,
    fontWeight: "700",
  },
});

