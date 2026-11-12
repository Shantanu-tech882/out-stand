/**
 * app/(tabs)/profile.tsx
 *
 * Student Profile & Preferences Screen for SmartStudy Mobile.
 * Displays authenticated identity, live subscription & AI credits from backend,
 * real gamification metrics, and safe sign-out controls.
 * Zero hardcoded subscription labels, zero internal technical diagnostics.
 */

import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import Constants from "expo-constants";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "../../hooks/useAuth";
import { flashcardService } from "../../services/flashcard-service";
import { gamificationService, type GamificationProfile } from "../../services/gamification-service";
import { colors, spacing, borderRadius, typography, layout } from "../../constants/theme";
import type { BillingUsageResponse } from "../../types";

const TIER_DISPLAY_NAMES: Record<string, string> = {
  FREE: "Free Starter",
  PRO: "Pro Scholar",
  ULTRA: "Ultra Researcher",
};

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, signOut } = useAuth();

  const [billingUsage, setBillingUsage] = useState<BillingUsageResponse | null>(null);
  const [gamification, setGamification] = useState<GamificationProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const appVersion = Constants.expoConfig?.version || "0.1.0";

  const displayName =
    user?.displayName?.trim() ||
    user?.email?.split("@")[0] ||
    "Student";

  const email = user?.email || "No email associated";
  const initial = displayName.charAt(0).toUpperCase();

  const loadProfileData = async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      const [usageData, gamificationData] = await Promise.all([
        flashcardService.getBillingUsage().catch(() => null),
        gamificationService.getGamification().catch(() => null),
      ]);

      if (usageData) setBillingUsage(usageData);
      if (gamificationData?.profile) setGamification(gamificationData.profile);
    } catch {
      // Non-blocking for profile display
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadProfileData();
  }, []);

  const handleSignOutPress = () => {
    Alert.alert(
      "Sign Out",
      "Are you sure you want to sign out of SmartStudy AI?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Sign Out",
          style: "destructive",
          onPress: async () => {
            await signOut();
          },
        },
      ]
    );
  };

  const rawTier = billingUsage?.subscription?.tier || "FREE";
  const tierName = TIER_DISPLAY_NAMES[rawTier.toUpperCase()] || rawTier;
  const creditsRemaining = billingUsage?.subscription?.creditsRemaining ?? null;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.content,
        {
          paddingTop: Math.max(insets.top, spacing.md),
          paddingBottom: Math.max(insets.bottom, 24) + 64,
          paddingHorizontal: layout.screenPadding,
        },
      ]}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => loadProfileData(true)}
          tintColor={colors.primary}
          colors={[colors.primary]}
        />
      }
    >
      {/* Profile Header Card */}
      <View style={styles.profileCard}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initial}</Text>
        </View>

        <Text style={styles.displayName}>{displayName}</Text>
        <Text style={styles.emailText}>{email}</Text>

        <View style={styles.verifiedRow}>
          <Text style={styles.verifiedBadge}>
            {user?.emailVerified ? "✓ Verified Student" : "Active Account"}
          </Text>
        </View>
      </View>

      {/* Subscription & AI Credits Card */}
      <View style={styles.section}>
        <Text style={styles.sectionHeading}>Subscription & Credits</Text>

        {loading && !refreshing ? (
          <View style={styles.sectionLoading}>
            <ActivityIndicator size="small" color={colors.primary} />
          </View>
        ) : (
          <>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Plan Tier</Text>
              <View style={styles.tierPill}>
                <Text style={styles.tierPillText}>{tierName}</Text>
              </View>
            </View>

            <View style={styles.divider} />

            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>AI Credits</Text>
              <Text style={styles.infoValueHighlight}>
                {creditsRemaining !== null ? `${creditsRemaining} remaining` : "Active"}
              </Text>
            </View>

            <View style={styles.divider} />

            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Tier Management</Text>
              <Text style={styles.infoValueMuted}>Managed on Web Portal</Text>
            </View>
          </>
        )}
      </View>

      {/* Academic Achievements / Stats Snapshot */}
      <View style={styles.section}>
        <Text style={styles.sectionHeading}>Academic Achievements</Text>

        <View style={styles.statsGrid}>
          <View style={styles.statBox}>
            <Text style={styles.statNumber}>{gamification?.level ?? 1}</Text>
            <Text style={styles.statLabel}>Study Level</Text>
          </View>

          <View style={styles.statBoxDivider} />

          <View style={styles.statBox}>
            <Text style={[styles.statNumber, { color: colors.primary }]}>
              {gamification?.xp ?? 0}
            </Text>
            <Text style={styles.statLabel}>Total XP</Text>
          </View>

          <View style={styles.statBoxDivider} />

          <View style={styles.statBox}>
            <Text style={[styles.statNumber, { color: "#f59e0b" }]}>
              {gamification?.streakDays ?? 0}
            </Text>
            <Text style={styles.statLabel}>Day Streak 🔥</Text>
          </View>
        </View>
      </View>

      {/* Application Preferences & Version */}
      <View style={styles.section}>
        <Text style={styles.sectionHeading}>Application</Text>

        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Appearance</Text>
          <Text style={styles.infoValue}>Obsidian Deep (Dark)</Text>
        </View>

        <View style={styles.divider} />

        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Platform</Text>
          <Text style={styles.infoValue}>Android Mobile</Text>
        </View>

        <View style={styles.divider} />

        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Version</Text>
          <Text style={styles.infoValue}>v{appVersion}</Text>
        </View>
      </View>

      {/* Back to More Menu */}
      <TouchableOpacity
        style={styles.backButton}
        onPress={() => router.push("/(tabs)/more" as any)}
        activeOpacity={0.8}
      >
        <Text style={styles.backButtonText}>‹ Back to More Menu</Text>
      </TouchableOpacity>

      {/* Sign Out Button */}
      <TouchableOpacity
        style={styles.signOutButton}
        onPress={handleSignOutPress}
        activeOpacity={0.8}
      >
        <Text style={styles.signOutText}>Sign Out</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingVertical: spacing.md,
  },
  profileCard: {
    backgroundColor: colors.surfaceCard,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: borderRadius.lg,
    padding: spacing.xl,
    alignItems: "center",
    marginBottom: spacing.lg,
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: borderRadius.full,
    backgroundColor: colors.primarySubtle,
    borderWidth: 2,
    borderColor: colors.primary,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: spacing.md,
  },
  avatarText: {
    color: colors.primary,
    fontSize: 28,
    fontWeight: "700",
  },
  displayName: {
    ...typography.heading2,
    fontSize: 20,
    color: colors.textPrimary,
    marginBottom: 2,
  },
  emailText: {
    ...typography.body,
    fontSize: 14,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
  },
  verifiedRow: {
    marginTop: 2,
  },
  verifiedBadge: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: "600",
    color: colors.primary,
    backgroundColor: colors.primarySubtle,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
    borderRadius: borderRadius.full,
  },
  section: {
    backgroundColor: colors.surfaceCard,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  sectionHeading: {
    ...typography.heading3,
    fontSize: 14,
    marginBottom: spacing.sm,
    color: colors.textPrimary,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  sectionLoading: {
    paddingVertical: spacing.md,
    alignItems: "center",
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: spacing.sm,
  },
  infoLabel: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    fontSize: 13,
  },
  infoValue: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: "600",
  },
  infoValueHighlight: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: "700",
  },
  infoValueMuted: {
    color: colors.textMuted,
    fontSize: 12,
  },
  tierPill: {
    backgroundColor: colors.primarySubtle,
    borderColor: colors.primary,
    borderWidth: 1,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 2,
    borderRadius: borderRadius.full,
  },
  tierPillText: {
    ...typography.caption,
    color: colors.primary,
    fontWeight: "700",
    fontSize: 11,
  },
  statsGrid: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: spacing.sm,
  },
  statBox: {
    flex: 1,
    alignItems: "center",
  },
  statNumber: {
    ...typography.heading2,
    fontSize: 20,
    color: colors.textPrimary,
  },
  statLabel: {
    ...typography.caption,
    color: colors.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
  statBoxDivider: {
    width: 1,
    height: "70%",
    backgroundColor: colors.borderSubtle,
  },
  divider: {
    height: 1,
    backgroundColor: colors.borderSubtle,
  },
  backButton: {
    backgroundColor: colors.surfaceCard,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.md,
    alignItems: "center",
    marginTop: spacing.sm,
  },
  backButtonText: {
    ...typography.button,
    color: colors.primary,
    fontSize: 14,
  },
  signOutButton: {
    backgroundColor: colors.errorSubtle,
    borderColor: colors.error,
    borderWidth: 1,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.md,
    alignItems: "center",
    justifyContent: "center",
    marginTop: spacing.sm,
  },
  signOutText: {
    color: colors.error,
    fontSize: 15,
    fontWeight: "700",
  },
});
