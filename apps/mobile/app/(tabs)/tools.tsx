/**
 * app/(tabs)/tools.tsx
 *
 * Study Tools Hub for SmartStudy Mobile.
 * Active learning suite: Flashcards, Pomodoro Focus, Notes, and Quizzes.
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
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, spacing, borderRadius, typography, layout } from "../../constants/theme";

export type ToolAvailability =
  | "Available on mobile"
  | "Coming soon on mobile"
  | "Available on web only";

interface ToolDetail {
  title: string;
  icon: string;
  description: string;
  availability: ToolAvailability;
  availabilityNotice: string;
}

const TOOLS: ToolDetail[] = [
  {
    title: "AI Flashcards",
    icon: "🗂️",
    description:
      "Active recall card decks powered by SM-2 spaced repetition algorithms. Rating your review confidence automatically reschedules the optimal next review date.",
    availability: "Available on mobile",
    availabilityNotice:
      "Full mobile deck review, 3D flip study sessions, and AI generation are available on mobile.",
  },
  {
    title: "Focus / Pomodoro",
    icon: "⏱️",
    description:
      "Timed 25-minute study sessions linked directly to your syllabus tasks. Completed minutes record study time and update streak statistics.",
    availability: "Coming soon on mobile",
    availabilityNotice:
      "Currently available on the web app. Mobile Pomodoro timer and task-linked study sessions are in active development.",
  },
  {
    title: "Study Notes",
    icon: "📝",
    description:
      "Markdown-formatted curriculum notes with AI-generated summaries and key concept highlights.",
    availability: "Available on web only",
    availabilityNotice:
      "Rich curriculum note editing and AI summarization are currently available exclusively on the web application.",
  },
  {
    title: "Diagnostic Quizzes",
    icon: "❓",
    description:
      "Multiple-choice practice questions generated from your weak topics to benchmark your exam readiness.",
    availability: "Available on web only",
    availabilityNotice:
      "Weak-topic diagnostic quizzes and interactive assessments are currently available exclusively on the web application.",
  },
];

export default function StudyToolsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [selectedTool, setSelectedTool] = useState<ToolDetail | null>(null);

  const renderBadge = (availability: ToolAvailability) => {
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
      {/* Top Header Card */}
      <View style={styles.card}>
        <View style={styles.iconCircle}>
          <Text style={styles.iconText}>🛠️</Text>
        </View>
        <Text style={styles.cardTitle}>Study Tools Hub</Text>
        <Text style={styles.cardDescription}>
          Integrated active recall, time management, and note-taking utilities synchronized with your syllabus topics.
        </Text>
      </View>

      {/* Tools Grid / List */}
      <View style={styles.section}>
        <Text style={styles.sectionHeading}>Available Tools</Text>

        {TOOLS.map((tool, idx) => (
          <React.Fragment key={tool.title}>
            {idx > 0 && <View style={styles.divider} />}
            <TouchableOpacity
              style={styles.toolItem}
              onPress={() => {
                if (tool.title === "AI Flashcards") {
                  router.push("/flashcards" as any);
                } else {
                  setSelectedTool(tool);
                }
              }}
              activeOpacity={0.7}
            >
              <View style={styles.toolIconContainer}>
                <Text style={styles.toolIcon}>{tool.icon}</Text>
              </View>
              <View style={styles.toolContent}>
                <Text style={styles.toolTitle}>{tool.title}</Text>
                <Text style={styles.toolSubtitle} numberOfLines={2}>
                  {tool.description}
                </Text>
                <View style={styles.badgeRow}>
                  {renderBadge(tool.availability)}
                </View>
              </View>
              <Text style={styles.chevron}>›</Text>
            </TouchableOpacity>
          </React.Fragment>
        ))}
      </View>

      {/* Return to More Menu Button */}
      <TouchableOpacity
        style={styles.backButton}
        onPress={() => router.push("/(tabs)/more" as any)}
        activeOpacity={0.8}
      >
        <Text style={styles.backButtonText}>‹ Back to More Menu</Text>
      </TouchableOpacity>

      {/* Detail Modal */}
      <Modal
        visible={Boolean(selectedTool)}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedTool(null)}
      >
        <TouchableWithoutFeedback onPress={() => setSelectedTool(null)}>
          <View style={styles.modalOverlay}>
            <TouchableWithoutFeedback>
              <View style={styles.modalCard}>
                <View style={styles.modalHeader}>
                  <View style={styles.modalIconCircle}>
                    <Text style={styles.modalIcon}>{selectedTool?.icon}</Text>
                  </View>
                  <Text style={styles.modalTitle}>{selectedTool?.title}</Text>
                </View>

                <Text style={styles.modalDescription}>{selectedTool?.description}</Text>

                <View style={styles.availabilityCard}>
                  <View style={styles.availabilityHeader}>
                    <View
                      style={[
                        styles.statusDot,
                        selectedTool?.availability === "Available on mobile"
                          ? styles.statusDotAvailable
                          : selectedTool?.availability === "Coming soon on mobile"
                          ? styles.statusDotComingSoon
                          : styles.statusDotWebOnly,
                      ]}
                    />
                    <Text
                      style={[
                        styles.availabilityBadgeText,
                        selectedTool?.availability === "Available on mobile"
                          ? styles.statusTextAvailable
                          : selectedTool?.availability === "Coming soon on mobile"
                          ? styles.statusTextComingSoon
                          : styles.statusTextWebOnly,
                      ]}
                    >
                      {selectedTool?.availability}
                    </Text>
                  </View>
                  <Text style={styles.availabilityNoticeText}>
                    {selectedTool?.availabilityNotice}
                  </Text>
                </View>

                <TouchableOpacity
                  style={styles.modalCloseBtn}
                  onPress={() => setSelectedTool(null)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.modalCloseText}>Close</Text>
                </TouchableOpacity>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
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
  card: {
    backgroundColor: colors.surfaceCard,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: borderRadius.lg,
    padding: spacing.xl,
    alignItems: "center",
    marginBottom: spacing.lg,
  },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.primarySubtle,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: spacing.md,
  },
  iconText: {
    fontSize: 26,
  },
  cardTitle: {
    ...typography.heading2,
    fontSize: 20,
    textAlign: "center",
    marginBottom: spacing.xs,
    color: colors.textPrimary,
  },
  cardDescription: {
    ...typography.bodySmall,
    textAlign: "center",
    lineHeight: 20,
    color: colors.textSecondary,
  },
  section: {
    backgroundColor: colors.surfaceCard,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  sectionHeading: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.8,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  toolItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xs,
  },
  toolIconContainer: {
    width: 42,
    height: 42,
    borderRadius: borderRadius.md,
    backgroundColor: colors.surface,
    justifyContent: "center",
    alignItems: "center",
    marginRight: spacing.md,
  },
  toolIcon: {
    fontSize: 20,
  },
  toolContent: {
    flex: 1,
  },
  toolTitle: {
    ...typography.body,
    fontWeight: "600",
    color: colors.textPrimary,
  },
  toolSubtitle: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 2,
    lineHeight: 16,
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
  chevron: {
    fontSize: 22,
    color: colors.textMuted,
    marginLeft: spacing.sm,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginLeft: 58,
  },
  backButton: {
    backgroundColor: colors.surfaceCard,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.md,
    alignItems: "center",
  },
  backButtonText: {
    ...typography.button,
    color: colors.primary,
    fontSize: 14,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.75)",
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.lg,
  },
  modalCard: {
    width: "100%",
    backgroundColor: colors.surfaceCard,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: borderRadius.lg,
    padding: spacing.xl,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: spacing.md,
  },
  modalIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primarySubtle,
    justifyContent: "center",
    alignItems: "center",
    marginRight: spacing.md,
  },
  modalIcon: {
    fontSize: 22,
  },
  modalTitle: {
    ...typography.heading2,
    fontSize: 18,
    color: colors.textPrimary,
  },
  modalDescription: {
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
  modalCloseBtn: {
    backgroundColor: colors.primary,
    borderRadius: borderRadius.md,
    height: 44,
    justifyContent: "center",
    alignItems: "center",
  },
  modalCloseText: {
    ...typography.button,
    color: "#ffffff",
    fontWeight: "700",
  },
});
