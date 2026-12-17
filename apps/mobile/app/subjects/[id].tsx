/**
 * app/subjects/[id].tsx
 *
 * Subject Detail & Syllabus Topic Management Screen
 * Top-level Stack screen pushed from the Subjects tab.
 */

import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { subjectService } from "../../services/subject-service";
import { topicService } from "../../services/topic-service";
import type { SubjectItem, TopicItem } from "../../types";
import { colors, spacing, borderRadius, typography, layout } from "../../constants/theme";

import { TopicRow } from "../../components/subjects/TopicRow";
import { AddTopicModal } from "../../components/subjects/AddTopicModal";
import { EditTopicModal } from "../../components/subjects/EditTopicModal";
import { EditSubjectModal } from "../../components/subjects/EditSubjectModal";
import { ConfirmDeleteModal } from "../../components/common/ConfirmDeleteModal";
import { SectionErrorCard } from "../../components/dashboard/SectionErrorCard";

function formatExamDate(dateStr: string): string {
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) {
    return "Date unavailable";
  }
  return parsed.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function calculateDaysRemaining(dateStr: string): number {
  const exam = new Date(dateStr).getTime();
  const now = new Date().getTime();
  const diffTime = exam - now;
  return Math.max(0, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));
}

export default function SubjectDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [subject, setSubject] = useState<SubjectItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [updatingTopicId, setUpdatingTopicId] = useState<string | null>(null);

  // Modals state
  const [isAddTopicModalOpen, setIsAddTopicModalOpen] = useState(false);
  const [editingTopic, setEditingTopic] = useState<TopicItem | null>(null);
  const [deletingTopic, setDeletingTopic] = useState<TopicItem | null>(null);
  const [deleteTopicLoading, setDeleteTopicLoading] = useState(false);

  const [isEditSubjectModalOpen, setIsEditSubjectModalOpen] = useState(false);
  const [isDeleteSubjectModalOpen, setIsDeleteSubjectModalOpen] = useState(false);
  const [deleteSubjectLoading, setDeleteSubjectLoading] = useState(false);

  const fetchSubject = useCallback(async () => {
    if (!id) return;
    setError(null);

    try {
      const data = await subjectService.getSubject(id);
      setSubject(data);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load subject details.";
      setError(msg);
    }
  }, [id]);

  useEffect(() => {
    setLoading(true);
    const watchdog = setTimeout(() => {
      setLoading(false);
    }, 15000);

    fetchSubject().finally(() => {
      clearTimeout(watchdog);
      setLoading(false);
    });
  }, [fetchSubject]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await fetchSubject();
    } finally {
      setRefreshing(false);
    }
  }, [fetchSubject]);

  // Topic Handlers
  const handleToggleTopicStatus = async (topic: TopicItem) => {
    if (updatingTopicId) return;

    setUpdatingTopicId(topic.id);
    const nextStatus =
      topic.status === "COMPLETED"
        ? topic.confidence <= 2
          ? "WEAK"
          : "PENDING"
        : "COMPLETED";

    // Optimistic update
    setSubject((curr) => {
      if (!curr) return null;
      const updatedTopics = (curr.topics || []).map((t) =>
        t.id === topic.id ? { ...t, status: nextStatus } : t
      );
      return { ...curr, topics: updatedTopics };
    });

    try {
      await topicService.updateTopic(topic.id, { status: nextStatus });
    } catch {
      // Revert optimistic update
      setSubject((curr) => {
        if (!curr) return null;
        const revertedTopics = (curr.topics || []).map((t) =>
          t.id === topic.id ? { ...t, status: topic.status } : t
        );
        return { ...curr, topics: revertedTopics };
      });
    } finally {
      setUpdatingTopicId(null);
    }
  };

  const handleConfidenceChange = async (topic: TopicItem, newConfidence: number) => {
    if (updatingTopicId) return;

    setUpdatingTopicId(topic.id);
    const nextStatus =
      topic.status === "COMPLETED"
        ? "COMPLETED"
        : newConfidence <= 2
        ? "WEAK"
        : "PENDING";

    // Optimistic update
    setSubject((curr) => {
      if (!curr) return null;
      const updatedTopics = (curr.topics || []).map((t) =>
        t.id === topic.id ? { ...t, confidence: newConfidence, status: nextStatus } : t
      );
      return { ...curr, topics: updatedTopics };
    });

    try {
      await topicService.updateTopic(topic.id, { confidence: newConfidence });
    } catch {
      // Revert optimistic update
      setSubject((curr) => {
        if (!curr) return null;
        const revertedTopics = (curr.topics || []).map((t) =>
          t.id === topic.id ? { ...t, confidence: topic.confidence, status: topic.status } : t
        );
        return { ...curr, topics: revertedTopics };
      });
    } finally {
      setUpdatingTopicId(null);
    }
  };

  const handleTopicCreated = (newTopic: TopicItem) => {
    setSubject((curr) => {
      if (!curr) return null;
      const topics = curr.topics ? [...curr.topics, newTopic] : [newTopic];
      return { ...curr, topics };
    });
    setIsAddTopicModalOpen(false);
  };

  const handleTopicUpdated = (updated: TopicItem) => {
    setSubject((curr) => {
      if (!curr) return null;
      const topics = (curr.topics || []).map((t) => (t.id === updated.id ? updated : t));
      return { ...curr, topics };
    });
    setEditingTopic(null);
  };

  const handleDeleteTopicConfirm = async () => {
    if (!deletingTopic) return;

    setDeleteTopicLoading(true);
    try {
      await topicService.deleteTopic(deletingTopic.id);
      setSubject((curr) => {
        if (!curr) return null;
        const topics = (curr.topics || []).filter((t) => t.id !== deletingTopic.id);
        return { ...curr, topics };
      });
      setDeletingTopic(null);
    } catch (err: unknown) {
      console.error("Could not delete topic", err);
    } finally {
      setDeleteTopicLoading(false);
    }
  };

  // Subject Handlers
  const handleSubjectUpdated = (updated: SubjectItem) => {
    setSubject((curr) => (curr ? { ...curr, ...updated } : updated));
    setIsEditSubjectModalOpen(false);
  };

  const handleDeleteSubjectConfirm = async () => {
    if (!subject) return;

    setDeleteSubjectLoading(true);
    try {
      await subjectService.deleteSubject(subject.id);
      setIsDeleteSubjectModalOpen(false);
      router.back();
    } catch (err: unknown) {
      console.error("Could not delete subject", err);
    } finally {
      setDeleteSubjectLoading(false);
    }
  };

  const daysRemaining = subject ? calculateDaysRemaining(subject.examDate) : 0;
  const topicsList = subject?.topics || [];
  const totalTopics = topicsList.length;
  const completedCount = topicsList.filter((t) => t.status === "COMPLETED").length;
  const weakCount = topicsList.filter(
    (t) => t.status === "WEAK" || t.confidence <= 2
  ).length;

  return (
    <View style={styles.container}>
      {/* Top App Bar with Back and Actions */}
      <View style={[styles.topBar, { paddingTop: Math.max(insets.top, spacing.sm) }]}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
          activeOpacity={0.7}
        >
          <Text style={styles.backButtonIcon}>‹</Text>
          <Text style={styles.backButtonText}>Subjects</Text>
        </TouchableOpacity>

        {subject && (
          <View style={styles.topBarActions}>
            <TouchableOpacity
              style={styles.topBarActionBtn}
              onPress={() => setIsEditSubjectModalOpen(true)}
              activeOpacity={0.7}
            >
              <Text style={styles.topBarActionIcon}>✏️</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.topBarActionBtn}
              onPress={() => setIsDeleteSubjectModalOpen(true)}
              activeOpacity={0.7}
            >
              <Text style={styles.topBarActionIcon}>🗑️</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.content,
          {
            paddingBottom: Math.max(insets.bottom, 24) + 40,
            paddingHorizontal: layout.screenPadding,
          },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        {/* Loading State */}
        {loading && !subject && (
          <View style={styles.centerState}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.loadingText}>Loading subject details…</Text>
          </View>
        )}

        {/* Error State */}
        {error && !subject && (
          <SectionErrorCard
            title="Could not load subject"
            message={error}
            onRetry={fetchSubject}
          />
        )}

        {subject && (
          <>
            {/* Subject Hero Card */}
            <View style={styles.heroCard}>
              <Text style={styles.subjectTitle}>{subject.name}</Text>
              <Text style={styles.examDateSubtitle}>
                Exam: {formatExamDate(subject.examDate)}
              </Text>

              <View style={styles.countdownBadge}>
                <Text style={styles.countdownText}>
                  ⏳ {daysRemaining} day{daysRemaining === 1 ? "" : "s"} until exam
                </Text>
              </View>

              {/* Progress Summary Bento */}
              <View style={styles.summaryBento}>
                <View style={styles.bentoItem}>
                  <Text style={styles.bentoValue}>{totalTopics}</Text>
                  <Text style={styles.bentoLabel}>Topics</Text>
                </View>

                <View style={styles.bentoDivider} />

                <View style={styles.bentoItem}>
                  <Text style={[styles.bentoValue, { color: colors.success }]}>
                    {completedCount}
                  </Text>
                  <Text style={styles.bentoLabel}>Completed</Text>
                </View>

                <View style={styles.bentoDivider} />

                <View style={styles.bentoItem}>
                  <Text style={[styles.bentoValue, weakCount > 0 && { color: colors.warning }]}>
                    {weakCount}
                  </Text>
                  <Text style={styles.bentoLabel}>Needs Review</Text>
                </View>
              </View>
            </View>

            {/* Topics Section */}
            <View style={styles.topicsSection}>
              <View style={styles.topicsSectionHeader}>
                <View>
                  <Text style={styles.topicsSectionTitle}>Syllabus Topics</Text>
                  <Text style={styles.topicsSectionSubtitle}>
                    Tap a topic checkmark to mark complete, or adjust confidence 1–5
                  </Text>
                </View>

                <TouchableOpacity
                  style={styles.addTopicBtn}
                  onPress={() => setIsAddTopicModalOpen(true)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.addTopicBtnText}>＋ Add</Text>
                </TouchableOpacity>
              </View>

              {/* Empty Topics State */}
              {topicsList.length === 0 ? (
                <View style={styles.emptyTopicsCard}>
                  <Text style={styles.emptyTopicsIcon}>📝</Text>
                  <Text style={styles.emptyTopicsTitle}>No topics added yet</Text>
                  <Text style={styles.emptyTopicsText}>
                    Break down your subject into topics to build an AI study plan and track confidence.
                  </Text>
                  <TouchableOpacity
                    style={styles.addTopicCTA}
                    onPress={() => setIsAddTopicModalOpen(true)}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.addTopicCTAText}>Add First Topic</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                topicsList.map((topic) => (
                  <TopicRow
                    key={topic.id}
                    topic={topic}
                    updating={updatingTopicId === topic.id}
                    onToggleStatus={handleToggleTopicStatus}
                    onConfidenceChange={handleConfidenceChange}
                    onEditPress={setEditingTopic}
                    onDeletePress={setDeletingTopic}
                  />
                ))
              )}
            </View>
          </>
        )}
      </ScrollView>

      {/* Modals */}
      <AddTopicModal
        visible={isAddTopicModalOpen}
        subjectId={id || ""}
        onClose={() => setIsAddTopicModalOpen(false)}
        onCreated={handleTopicCreated}
      />

      <EditTopicModal
        visible={Boolean(editingTopic)}
        topic={editingTopic}
        onClose={() => setEditingTopic(null)}
        onUpdated={handleTopicUpdated}
      />

      <EditSubjectModal
        visible={isEditSubjectModalOpen}
        subject={subject}
        onClose={() => setIsEditSubjectModalOpen(false)}
        onUpdated={handleSubjectUpdated}
      />

      <ConfirmDeleteModal
        visible={Boolean(deletingTopic)}
        title="Delete Topic?"
        message={`Are you sure you want to delete "${deletingTopic?.name}"?`}
        confirmText="Delete Topic"
        loading={deleteTopicLoading}
        onConfirm={handleDeleteTopicConfirm}
        onCancel={() => setDeletingTopic(null)}
      />

      <ConfirmDeleteModal
        visible={isDeleteSubjectModalOpen}
        title="Delete Subject?"
        message={`Are you sure you want to delete "${subject?.name}"? All associated topics will be removed.`}
        confirmText="Delete Subject"
        loading={deleteSubjectLoading}
        onConfirm={handleDeleteSubjectConfirm}
        onCancel={() => setIsDeleteSubjectModalOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: layout.screenPadding,
    paddingBottom: spacing.sm,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    height: 40,
    paddingRight: spacing.sm,
  },
  backButtonIcon: {
    color: colors.primary,
    fontSize: 28,
    fontWeight: "300",
    lineHeight: 30,
    marginRight: 4,
  },
  backButtonText: {
    ...typography.button,
    color: colors.primary,
    fontSize: 16,
  },
  topBarActions: {
    flexDirection: "row",
    gap: spacing.xs,
  },
  topBarActionBtn: {
    width: 36,
    height: 36,
    borderRadius: borderRadius.sm,
    backgroundColor: colors.surfaceCard,
    borderColor: colors.border,
    borderWidth: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  topBarActionIcon: {
    fontSize: 14,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    paddingTop: spacing.md,
  },
  centerState: {
    paddingVertical: spacing.xxl,
    alignItems: "center",
  },
  loadingText: {
    ...typography.body,
    marginTop: spacing.md,
    color: colors.textSecondary,
  },
  heroCard: {
    backgroundColor: colors.surfaceCard,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  subjectTitle: {
    ...typography.heading1,
    fontSize: 22,
    color: colors.textPrimary,
  },
  examDateSubtitle: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: 4,
  },
  countdownBadge: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(99, 102, 241, 0.12)",
    borderColor: colors.primary,
    borderWidth: 1,
    borderRadius: borderRadius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    marginTop: spacing.md,
  },
  countdownText: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.primary,
  },
  summaryBento: {
    flexDirection: "row",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.md,
    marginTop: spacing.lg,
  },
  bentoItem: {
    flex: 1,
    alignItems: "center",
  },
  bentoValue: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.textPrimary,
  },
  bentoLabel: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    marginTop: 2,
  },
  bentoDivider: {
    width: 1,
    backgroundColor: colors.border,
    height: "80%",
    alignSelf: "center",
  },
  topicsSection: {
    marginTop: spacing.xs,
  },
  topicsSectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: spacing.md,
  },
  topicsSectionTitle: {
    ...typography.heading2,
    fontSize: 18,
    color: colors.textPrimary,
  },
  topicsSectionSubtitle: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    marginTop: 2,
    maxWidth: 240,
  },
  addTopicBtn: {
    backgroundColor: colors.primary,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  addTopicBtnText: {
    ...typography.button,
    fontSize: 13,
    color: "#ffffff",
  },
  emptyTopicsCard: {
    backgroundColor: colors.surfaceCard,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: borderRadius.md,
    padding: spacing.xl,
    alignItems: "center",
    marginTop: spacing.sm,
  },
  emptyTopicsIcon: {
    fontSize: 28,
    marginBottom: spacing.sm,
  },
  emptyTopicsTitle: {
    ...typography.heading3,
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  emptyTopicsText: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    textAlign: "center",
    marginBottom: spacing.md,
  },
  addTopicCTA: {
    backgroundColor: colors.primarySubtle,
    borderColor: colors.primary,
    borderWidth: 1,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  addTopicCTAText: {
    ...typography.button,
    color: colors.primary,
    fontSize: 13,
  },
});

