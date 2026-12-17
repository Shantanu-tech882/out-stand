/**
 * components/dashboard/DashboardHeader.tsx
 *
 * Header greeting and avatar component for the student dashboard.
 */

import React, { useEffect, useState } from "react";
import { AppState, StyleSheet, Text, View } from "react-native";
import { extractGreetingFirstName, getTimeBasedGreeting } from "@smartstudy/shared";
import { colors, spacing, borderRadius, typography } from "../../constants/theme";

const GREETING_REFRESH_INTERVAL_MS = 30_000;

interface DashboardHeaderProps {
  firstName: string;
  subtitle?: string;
}

export function DashboardHeader({
  firstName,
  subtitle = "Ready to study?",
}: DashboardHeaderProps) {
  const [greeting, setGreeting] = useState<string>(() => getTimeBasedGreeting());
  const cleanFirstName = extractGreetingFirstName(firstName) || firstName.trim();
  const initial = cleanFirstName.charAt(0).toUpperCase() || "S";

  useEffect(() => {
    const refreshGreeting = () => {
      const next = getTimeBasedGreeting();
      setGreeting((prev) => (prev === next ? prev : next));
    };

    refreshGreeting();
    const intervalId = setInterval(refreshGreeting, GREETING_REFRESH_INTERVAL_MS);
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        refreshGreeting();
      }
    });

    return () => {
      clearInterval(intervalId);
      subscription.remove();
    };
  }, []);

  return (
    <View style={styles.header}>
      <View style={styles.headerText}>
        {cleanFirstName ? (
          <Text style={styles.eyebrow} numberOfLines={1}>
            Hi, {cleanFirstName}
          </Text>
        ) : null}
        <Text style={styles.greeting}>{greeting}</Text>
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
  eyebrow: {
    ...typography.body,
    color: colors.textSecondary,
  },
  greeting: {
    ...typography.heading2,
    marginTop: 2,
  },
  subtitle: {
    ...typography.bodySmall,
    marginTop: 4,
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
