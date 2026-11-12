/**
 * app/(tabs)/more.tsx
 *
 * More Menu & Tools Navigation Screen for SmartStudy Mobile.
 * Central hub for secondary destinations:
 * - AI Flashcards (Coming soon on mobile)
 * - Focus / Pomodoro (Coming soon on mobile)
 * - AI Tutor (Coming soon on mobile)
 * - Study Tools Hub (Available on mobile)
 * - Billing & Subscription (Available on web only)
 * - Profile & Settings (Available on mobile)
 *
 * Adheres to Phase 10E.4 mobile-first architecture:
 * - One-hand accessible list layout
 * - Obsidian Deep dark theme
 * - Dynamic safe area insets
 * - Android back navigation support
 */

import React, { useState } from "react";
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import Constants from "expo-constants";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "../../hooks/useAuth";
import { colors, spacing, borderRadius, typography, layout } from "../../constants/theme";

export type FeatureAvailability =
  | "Available on mobile"
  | "Coming soon on mobile"
  | "Available on web only";

interface FeaturePreview {
  title: string;
  icon: string;
  tagline: string;
  description: string;
  availability: FeatureAvailability;
  availabilityNotice: string;
}

const FEATURE_PREVIEWS: Record<string, FeaturePreview> = {
  flashcards: {
    title: "AI Flashcards",
    icon: "🗂️",
    tagline: "Active Recall & Spaced Repetition",
    description:
      "Study custom and AI-generated decks with SM-2 spaced repetition algorithms. Rating your recall automatically schedules optimal review intervals.",
    availability: "Available on mobile",
    availabilityNotice:
      "Full mobile deck review, 3D flip study sessions, and AI generation are available on mobile.",
  },
  focus: {
    title: "Focus / Pomodoro",
    icon: "⏱️",
    tagline: "Task-Linked Study Intervals",
    description:
      "Maintain deep focus with 25-minute Pomodoro intervals directly tied to your syllabus tasks. Completed minutes record study time and earn XP towards streak milestones.",
    availability: "Coming soon on mobile",
    availabilityNotice:
      "Focus intervals and Pomodoro timers are currently available on the web application. Native study timers and task sessions are coming soon to mobile.",
  },
  tutor: {
    title: "AI Study Tutor",
    icon: "🤖",
    tagline: "Syllabus-Grounded Learning Assistant",
    description:
      "Ask questions, clarify difficult concepts, and get step-by-step problem breakdowns grounded in your subject curriculum with real-time credit balancing.",
    availability: "Coming soon on mobile",
    availabilityNotice:
      "AI Tutor is currently accessible on the SmartStudy AI web application. Interactive mobile tutoring is coming soon to mobile.",
  },
  billing: {
    title: "Billing & Subscription",
    icon: "💳",
    tagline: "Tier Management & AI Usage",
    description:
      "View your active plan, track monthly AI credit allocations, check daily usage analytics, and manage upgrades securely via Razorpay.",
    availability: "Available on web only",
    availabilityNotice:
      "Subscription plan changes, AI credit top-ups, and invoices are managed securely on the SmartStudy AI web application.",
  },
};

export default function MoreScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, signOut } = useAuth();

  const [activePreview, setActivePreview] = useState<FeaturePreview | null>(null);

  const appVersion = Constants.expoConfig?.version || "0.1.0";

  const displayName =
    user?.displayName?.trim() ||
    user?.email?.split("@")[0] ||
    "Student";

  const email = user?.email || "No email associated";
  const initial = displayName.charAt(0).toUpperCase();

  const handleOpenPreview = (key: keyof typeof FEATURE_PREVIEWS) => {
    setActivePreview(FEATURE_PREVIEWS[key]);
  };

  const renderBadge = (availability: FeatureAvailability) => {
    const isAvailable = availability === "Available on mobile";
    const isComingSoon = availability === "Coming soon on mobile";

    return (
      <View
        style={[
          styles.badgeContainer,
          isAvailable
            ? styles.badgeAvailable
            : isComingSoon
            ? styles.badgeComingSoon
            : styles.badgeWebOnly,
        ]}
      >
        <View
          style={[
            styles.statusDot,
            isAvailable
              ? styles.statusDotAvailable
              : isComingSoon
              ? styles.statusDotComingSoon
              : styles.statusDotWebOnly,
          ]}
        />
        <Text
          style={[
            styles.badgeText,
            isAvailable
              ? styles.statusTextAvailable
              : isComingSoon
              ? styles.statusTextComingSoon
              : styles.statusTextWebOnly,
          ]}
        >
          {availability}
        </Text>
      </View>
    );
  };

  return (
    <View style={styles.container}>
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
      >
        {/* User Identity Mini Card */}
        <TouchableOpacity
          style={styles.userCard}
          onPress={() => router.push("/(tabs)/profile" as any)}
          activeOpacity={0.8}
        >
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initial}</Text>
          </View>
          <View style={styles.userInfo}>
            <Text style={styles.userName} numberOfLines={1}>
              {displayName}
            </Text>
            <Text style={styles.userEmail} numberOfLines={1}>
              {email}
            </Text>
          </View>
          <Text style={styles.chevron}>›</Text>
        </TouchableOpacity>

        {/* Section 1: AI & Active Learning */}
        <View style={styles.section}>
          <Text style={styles.sectionHeader}>AI & Active Learning</Text>

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => router.push("/flashcards" as any)}
            activeOpacity={0.7}
          >
            <View style={styles.itemIconContainer}>
              <Text style={styles.itemIcon}>🗂️</Text>
            </View>
            <View style={styles.itemContent}>
              <Text style={styles.itemTitle}>AI Flashcards</Text>
              <Text style={styles.itemSubtitle}>Spaced repetition decks & card review</Text>
              <View style={styles.badgeRow}>
                {renderBadge("Available on mobile")}
              </View>
            </View>
            <Text style={styles.chevron}>›</Text>
          </TouchableOpacity>

          <View style={styles.divider} />

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => handleOpenPreview("focus")}
            activeOpacity={0.7}
          >
            <View style={styles.itemIconContainer}>
              <Text style={styles.itemIcon}>⏱️</Text>
            </View>
            <View style={styles.itemContent}>
              <Text style={styles.itemTitle}>Focus / Pomodoro</Text>
              <Text style={styles.itemSubtitle}>Timed study blocks synced with tasks</Text>
              <View style={styles.badgeRow}>
                {renderBadge("Coming soon on mobile")}
              </View>
            </View>
            <Text style={styles.chevron}>›</Text>
          </TouchableOpacity>

          <View style={styles.divider} />

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => handleOpenPreview("tutor")}
            activeOpacity={0.7}
          >
            <View style={styles.itemIconContainer}>
              <Text style={styles.itemIcon}>🤖</Text>
            </View>
            <View style={styles.itemContent}>
              <Text style={styles.itemTitle}>AI Tutor</Text>
              <Text style={styles.itemSubtitle}>Syllabus-grounded explanations & Q&A</Text>
              <View style={styles.badgeRow}>
                {renderBadge("Coming soon on mobile")}
              </View>
            </View>
            <Text style={styles.chevron}>›</Text>
          </TouchableOpacity>

          <View style={styles.divider} />

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => router.push("/(tabs)/tools" as any)}
            activeOpacity={0.7}
          >
            <View style={styles.itemIconContainer}>
              <Text style={styles.itemIcon}>🛠️</Text>
            </View>
            <View style={styles.itemContent}>
              <Text style={styles.itemTitle}>Study Tools Hub</Text>
              <Text style={styles.itemSubtitle}>Notes, quizzes & active review tools</Text>
              <View style={styles.badgeRow}>
                {renderBadge("Available on mobile")}
              </View>
            </View>
            <Text style={styles.chevron}>›</Text>
          </TouchableOpacity>
        </View>

        {/* Section 2: Account & Settings */}
        <View style={styles.section}>
          <Text style={styles.sectionHeader}>Account & Preferences</Text>

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => handleOpenPreview("billing")}
            activeOpacity={0.7}
          >
            <View style={styles.itemIconContainer}>
              <Text style={styles.itemIcon}>💳</Text>
            </View>
            <View style={styles.itemContent}>
              <Text style={styles.itemTitle}>Billing & Subscription</Text>
              <Text style={styles.itemSubtitle}>Manage plans, AI credits & invoices</Text>
              <View style={styles.badgeRow}>
                {renderBadge("Available on web only")}
              </View>
            </View>
            <Text style={styles.chevron}>›</Text>
          </TouchableOpacity>

          <View style={styles.divider} />

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => router.push("/(tabs)/profile" as any)}
            activeOpacity={0.7}
          >
            <View style={styles.itemIconContainer}>
              <Text style={styles.itemIcon}>👤</Text>
            </View>
            <View style={styles.itemContent}>
              <Text style={styles.itemTitle}>Profile & Settings</Text>
              <Text style={styles.itemSubtitle}>Account details, theme & security</Text>
              <View style={styles.badgeRow}>
                {renderBadge("Available on mobile")}
              </View>
            </View>
            <Text style={styles.chevron}>›</Text>
          </TouchableOpacity>
        </View>

        {/* Section 3: Session Actions */}
        <View style={styles.section}>
          <TouchableOpacity
            style={styles.signOutItem}
            onPress={signOut}
            activeOpacity={0.7}
          >
            <Text style={styles.signOutText}>Sign Out</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.versionText}>SmartStudy AI Mobile • v{appVersion}</Text>
      </ScrollView>

      {/* Feature Preview Modal */}
      <Modal
        visible={Boolean(activePreview)}
        transparent
        animationType="fade"
        onRequestClose={() => setActivePreview(null)}
      >
        <TouchableWithoutFeedback onPress={() => setActivePreview(null)}>
          <View style={styles.modalOverlay}>
            <TouchableWithoutFeedback>
              <View style={styles.previewCard}>
                <View style={styles.previewHeader}>
                  <View style={styles.previewIconCircle}>
                    <Text style={styles.previewIcon}>{activePreview?.icon}</Text>
                  </View>
                  <View style={styles.previewTitleContainer}>
                    <Text style={styles.previewTitle}>{activePreview?.title}</Text>
                    <Text style={styles.previewTagline}>{activePreview?.tagline}</Text>
                  </View>
                </View>

                <Text style={styles.previewDescription}>{activePreview?.description}</Text>

                <View style={styles.availabilityCard}>
                  <View style={styles.availabilityHeader}>
                    <View
                      style={[
                        styles.statusDot,
                        activePreview?.availability === "Available on mobile"
                          ? styles.statusDotAvailable
                          : activePreview?.availability === "Coming soon on mobile"
                          ? styles.statusDotComingSoon
                          : styles.statusDotWebOnly,
                      ]}
                    />
                    <Text
                      style={[
                        styles.availabilityBadgeText,
                        activePreview?.availability === "Available on mobile"
                          ? styles.statusTextAvailable
                          : activePreview?.availability === "Coming soon on mobile"
                          ? styles.statusTextComingSoon
                          : styles.statusTextWebOnly,
                      ]}
                    >
                      {activePreview?.availability}
                    </Text>
                  </View>
                  <Text style={styles.availabilityNoticeText}>
                    {activePreview?.availabilityNotice}
                  </Text>
                </View>

                <TouchableOpacity
                  style={styles.previewCloseBtn}
                  onPress={() => setActivePreview(null)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.previewCloseText}>Close</Text>
                </TouchableOpacity>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    </View>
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
  userCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surfaceCard,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.primary,
    justifyContent: "center",
    alignItems: "center",
    marginRight: spacing.md,
  },
  avatarText: {
    fontSize: 20,
    fontWeight: "700",
    color: "#ffffff",
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    ...typography.heading3,
    fontSize: 16,
    color: colors.textPrimary,
  },
  userEmail: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 2,
  },
  chevron: {
    fontSize: 22,
    color: colors.textMuted,
    marginLeft: spacing.sm,
  },
  section: {
    backgroundColor: colors.surfaceCard,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: borderRadius.lg,
    marginBottom: spacing.lg,
    overflow: "hidden",
  },
  sectionHeader: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.8,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xs,
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    minHeight: 56,
  },
  itemIconContainer: {
    width: 36,
    height: 36,
    borderRadius: borderRadius.sm,
    backgroundColor: colors.surface,
    justifyContent: "center",
    alignItems: "center",
    marginRight: spacing.md,
  },
  itemIcon: {
    fontSize: 18,
  },
  itemContent: {
    flex: 1,
  },
  itemTitle: {
    ...typography.body,
    fontWeight: "600",
    color: colors.textPrimary,
  },
  itemSubtitle: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 2,
  },
  badgeRow: {
    flexDirection: "row",
    marginTop: 6,
  },
  badgeContainer: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
  },
  badgeAvailable: {
    backgroundColor: "rgba(16, 185, 129, 0.1)",
    borderColor: "rgba(16, 185, 129, 0.25)",
  },
  badgeComingSoon: {
    backgroundColor: "rgba(245, 158, 11, 0.1)",
    borderColor: "rgba(245, 158, 11, 0.25)",
  },
  badgeWebOnly: {
    backgroundColor: "rgba(14, 165, 233, 0.1)",
    borderColor: "rgba(14, 165, 233, 0.25)",
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },
  statusDotAvailable: {
    backgroundColor: colors.success,
  },
  statusDotComingSoon: {
    backgroundColor: colors.warning,
  },
  statusDotWebOnly: {
    backgroundColor: colors.info,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "600",
  },
  statusTextAvailable: {
    color: colors.success,
  },
  statusTextComingSoon: {
    color: colors.warning,
  },
  statusTextWebOnly: {
    color: colors.info,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginLeft: 68,
  },
  signOutItem: {
    paddingVertical: spacing.md,
    alignItems: "center",
    justifyContent: "center",
  },
  signOutText: {
    ...typography.button,
    color: colors.error,
    fontWeight: "600",
  },
  versionText: {
    ...typography.caption,
    color: colors.textMuted,
    textAlign: "center",
    marginTop: spacing.sm,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.75)",
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.lg,
  },
  previewCard: {
    width: "100%",
    backgroundColor: colors.surfaceCard,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: borderRadius.lg,
    padding: spacing.xl,
  },
  previewHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: spacing.md,
  },
  previewIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.primarySubtle,
    justifyContent: "center",
    alignItems: "center",
    marginRight: spacing.md,
  },
  previewIcon: {
    fontSize: 24,
  },
  previewTitleContainer: {
    flex: 1,
  },
  previewTitle: {
    ...typography.heading2,
    fontSize: 18,
    color: colors.textPrimary,
  },
  previewTagline: {
    ...typography.caption,
    color: colors.primary,
    fontWeight: "600",
    marginTop: 2,
  },
  previewDescription: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    lineHeight: 20,
    marginBottom: spacing.md,
  },
  availabilityCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  availabilityHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 4,
  },
  availabilityBadgeText: {
    fontSize: 12,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  availabilityNoticeText: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 18,
  },
  previewCloseBtn: {
    backgroundColor: colors.primary,
    borderRadius: borderRadius.md,
    height: 44,
    justifyContent: "center",
    alignItems: "center",
  },
  previewCloseText: {
    ...typography.button,
    color: "#ffffff",
    fontWeight: "700",
  },
});
