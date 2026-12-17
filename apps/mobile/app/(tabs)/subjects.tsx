/**
 * app/(tabs)/subjects.tsx
 *
 * SmartStudy Mobile Subjects & Curriculum Screen
 * Full interactive subject management, exam countdown tracking, and topic access.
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
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "../../hooks/useAuth";
import { subjectService } from "../../services/subject-service";
import type { SubjectItem } from "../../types";
import { colors, spacing, borderRadius, typography, layout } from "../../constants/theme";

import { SubjectCard } from "../../components/subjects/SubjectCard";
import { AddSubjectModal } from "../../components/subjects/AddSubjectModal";
import { EditSubjectModal } from "../../components/subjects/EditSubjectModal";
import { ConfirmDeleteModal } from "../../components/common/ConfirmDeleteModal";
import { SectionErrorCard } from "../../components/dashboard/SectionErrorCard";

export default function SubjectsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuth();

  const [subjects, setSubjects] = useState<SubjectItem[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Modal states
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<SubjectItem | null>(null);
  const [deletingSubject, setDeletingSubject] = useState<SubjectItem | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const fetchSubjects = useCallback(async () => {
    setError(null);
    try {
      const data = await subjectService.getSubjects();
      setSubjects(data);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load subjects.";
      setError(msg);
    }
  }, []);

  useEffect(() => {
    if (!authLoading) {
      if (user) {
        setLoading(true);
        const watchdog = setTimeout(() => {
          setLoading(false);
        }, 15000);

        fetchSubjects().finally(() => {
          clearTimeout(watchdog);
          setLoading(false);
        });
      } else {
        setLoading(false);
      }
    }
  }, [authLoading, user, fetchSubjects]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await fetchSubjects();
    } finally {
      setRefreshing(false);
    }
  }, [fetchSubjects]);

  const handleSubjectCreated = (newSubject: SubjectItem) => {
    setSubjects((current) => (current ? [newSubject, ...current] : [newSubject]));
    setIsAddModalOpen(false);
  };

  const handleSubjectUpdated = (updated: SubjectItem) => {
    setSubjects((current) =>
      current ? current.map((s) => (s.id === updated.id ? { ...s, ...updated } : s)) : null
    );
    setEditingSubject(null);
  };

  const handleDeleteConfirm = async () => {
    if (!deletingSubject) return;

    setDeleteLoading(true);
    try {
      await subjectService.deleteSubject(deletingSubject.id);
      setSubjects((current) =>
        current ? current.filter((s) => s.id !== deletingSubject.id) : null
      );
      setDeletingSubject(null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Could not delete subject.";
      setError(msg);
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleCardPress = (subject: SubjectItem) => {
    router.push({
      pathname: "/subjects/[id]",
      params: { id: subject.id },
    } as any);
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
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        {/* Header with Title and Add Action */}
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.title}>My Subjects</Text>
            {subjects !== null && !error && (
              <Text style={styles.subtitle}>
                {subjects.length} active course{subjects.length === 1 ? "" : "s"}
              </Text>
            )}
          </View>

          <TouchableOpacity
            style={styles.addButton}
            onPress={() => setIsAddModalOpen(true)}
            activeOpacity={0.8}
            accessibilityLabel="Add Subject"
          >
            <Text style={styles.addButtonIcon}>＋</Text>
          </TouchableOpacity>
        </View>

        {/* 1. Loading State */}
        {loading && subjects === null && (
          <View style={styles.stateContainer}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.loadingText}>Loading enrolled courses…</Text>
          </View>
        )}

        {/* 2. Error State */}
        {error && subjects === null && (
          <SectionErrorCard
            title="Could not load subjects"
            message={error}
            onRetry={fetchSubjects}
          />
        )}

        {/* 3. Empty State */}
        {!loading && !error && subjects !== null && subjects.length === 0 && (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconCircle}>
              <Text style={styles.emptyIcon}>📚</Text>
            </View>
            <Text style={styles.emptyTitle}>No subjects added yet</Text>
            <Text style={styles.emptyDescription}>
              Add your courses and syllabus topics to auto-generate study plans, track exam countdowns, and diagnose weak areas.
            </Text>
            <TouchableOpacity
              style={styles.emptyCTA}
              onPress={() => setIsAddModalOpen(true)}
              activeOpacity={0.8}
            >
              <Text style={styles.emptyCTAText}>Add Your First Subject</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* 4. Subject Cards List */}
        {subjects !== null &&
          subjects.map((subject) => (
            <SubjectCard
              key={subject.id}
              subject={subject}
              onPress={() => handleCardPress(subject)}
              onEditPress={() => setEditingSubject(subject)}
              onDeletePress={() => setDeletingSubject(subject)}
            />
          ))}
      </ScrollView>

      {/* Modals */}
      <AddSubjectModal
        visible={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onCreated={handleSubjectCreated}
      />

      <EditSubjectModal
        visible={Boolean(editingSubject)}
        subject={editingSubject}
        onClose={() => setEditingSubject(null)}
        onUpdated={handleSubjectUpdated}
      />

      <ConfirmDeleteModal
        visible={Boolean(deletingSubject)}
        title="Delete Subject?"
        message={`Are you sure you want to delete "${deletingSubject?.name}"? All associated topics will also be permanently deleted.`}
        confirmText="Delete Subject"
        loading={deleteLoading}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeletingSubject(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    // Dynamic insets applied via contentContainerStyle
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: spacing.lg,
    paddingTop: spacing.xs,
  },
  headerText: {
    flex: 1,
  },
  title: {
    ...typography.heading1,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    marginTop: 2,
  },
  addButton: {
    width: 44,
    height: 44,
    borderRadius: borderRadius.full,
    backgroundColor: colors.primary,
    justifyContent: "center",
    alignItems: "center",
  },
  addButtonIcon: {
    color: "#ffffff",
    fontSize: 22,
    fontWeight: "700",
    lineHeight: 24,
  },
  stateContainer: {
    paddingVertical: spacing.xxl,
    alignItems: "center",
  },
  loadingText: {
    ...typography.body,
    marginTop: spacing.md,
    color: colors.textSecondary,
  },
  emptyCard: {
    backgroundColor: colors.surfaceCard,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: borderRadius.lg,
    padding: spacing.xl,
    alignItems: "center",
    marginTop: spacing.md,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: borderRadius.full,
    backgroundColor: colors.primarySubtle,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: spacing.md,
  },
  emptyIcon: {
    fontSize: 28,
  },
  emptyTitle: {
    ...typography.heading2,
    fontSize: 18,
    textAlign: "center",
    marginBottom: spacing.xs,
  },
  emptyDescription: {
    ...typography.body,
    textAlign: "center",
    color: colors.textSecondary,
    lineHeight: 20,
    marginBottom: spacing.lg,
  },
  emptyCTA: {
    backgroundColor: colors.primary,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  emptyCTAText: {
    ...typography.button,
    color: "#ffffff",
  },
});
