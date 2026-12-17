/**
 * app/(tabs)/index.tsx
 *
 * SmartStudy Mobile Dashboard Screen
 * Coordinated modular screen adhering to Phase 10E.2 mobile-first architecture.
 *
 * Features:
 * - Dynamic Android safe area insets (useSafeAreaInsets)
 * - Independent per-section state management (loading, error, empty, data)
 * - Zero misleading empty states on API failures
 * - Extracted modular presentation components
 * - Pull-to-refresh & optimistic task completion toggle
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
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "../../hooks/useAuth";
import { subjectService } from "../../services/subject-service";
import { taskService, type StudyTask } from "../../services/task-service";
import {
  analyticsService,
  type Analytics,
} from "../../services/analytics-service";
import {
  gamificationService,
  type GamificationProfile,
} from "../../services/gamification-service";
import { colors, spacing, borderRadius, typography, layout } from "../../constants/theme";
import type { SubjectItem } from "../../types";

import { DashboardHeader } from "../../components/dashboard/DashboardHeader";
import { GamificationStats } from "../../components/dashboard/GamificationStats";
import { TodayTasksSection } from "../../components/dashboard/TodayTasksSection";
import { ProgressOverview } from "../../components/dashboard/ProgressOverview";
import { SubjectProgressSection } from "../../components/dashboard/SubjectProgressSection";
import { SectionErrorCard } from "../../components/dashboard/SectionErrorCard";

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { user, isLoading: authLoading } = useAuth();

  // Section States: Independent data & error tracking
  const [subjects, setSubjects] = useState<SubjectItem[] | null>(null);
  const [subjectsError, setSubjectsError] = useState<string | null>(null);

  const [tasks, setTasks] = useState<StudyTask[] | null>(null);
  const [tasksError, setTasksError] = useState<string | null>(null);

  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [analyticsError, setAnalyticsError] = useState<string | null>(null);

  const [gamification, setGamification] = useState<GamificationProfile>({
    xp: 0,
    level: 1,
    streakDays: 0,
  });
  const [gamificationError, setGamificationError] = useState<string | null>(null);

  // Global screen lifecycle states
  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [updatingTaskId, setUpdatingTaskId] = useState<string | null>(null);

  // Independent section fetchers for localized retry
  const fetchTasks = useCallback(async () => {
    try {
      setTasksError(null);
      const today = new Date().toISOString().split("T")[0];
      const result = await taskService.getTasks(today);
      setTasks(result.tasks);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Could not load today's tasks.";
      setTasksError(msg);
    }
  }, []);

  const fetchSubjects = useCallback(async () => {
    try {
      setSubjectsError(null);
      const result = await subjectService.getSubjects();
      setSubjects(result);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Could not load subjects.";
      setSubjectsError(msg);
    }
  }, []);

  const fetchAnalytics = useCallback(async () => {
    try {
      setAnalyticsError(null);
      const result = await analyticsService.getAnalytics();
      setAnalytics(result);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Could not load analytics.";
      setAnalyticsError(msg);
    }
  }, []);

  const fetchGamification = useCallback(async () => {
    try {
      setGamificationError(null);
      const result = await gamificationService.getGamification();
      setGamification(result.profile);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Could not load gamification stats.";
      setGamificationError(msg);
    }
  }, []);

  // Coordinated full dashboard reload
  const loadDashboard = useCallback(async () => {
    setGlobalError(null);
    const today = new Date().toISOString().split("T")[0];

    const results = await Promise.allSettled([
      subjectService.getSubjects(),
      taskService.getTasks(today),
      analyticsService.getAnalytics(),
      gamificationService.getGamification(),
    ]);

    const [subjectsResult, tasksResult, analyticsResult, gamificationResult] = results;

    // 1. Process Subjects
    if (subjectsResult.status === "fulfilled") {
      setSubjects(subjectsResult.value);
      setSubjectsError(null);
    } else {
      const msg = subjectsResult.reason?.message || "Failed to load subjects.";
      setSubjectsError(msg);
    }

    // 2. Process Tasks
    if (tasksResult.status === "fulfilled") {
      setTasks(tasksResult.value.tasks);
      setTasksError(null);
    } else {
      const msg = tasksResult.reason?.message || "Failed to load today's study tasks.";
      setTasksError(msg);
    }

    // 3. Process Analytics
    if (analyticsResult.status === "fulfilled") {
      setAnalytics(analyticsResult.value);
      setAnalyticsError(null);
    } else {
      const msg = analyticsResult.reason?.message || "Failed to load progress analytics.";
      setAnalyticsError(msg);
    }

    // 4. Process Gamification
    if (gamificationResult.status === "fulfilled") {
      setGamification(gamificationResult.value.profile);
      setGamificationError(null);
    } else {
      const msg = gamificationResult.reason?.message || "Failed to load stats.";
      setGamificationError(msg);
    }

    // Check if entire dashboard failed (e.g. offline, timeout, or unauthenticated)
    const allFailed = results.every((r) => r.status === "rejected");
    if (allFailed) {
      const firstRejected = results.find(
        (r): r is PromiseRejectedResult => r.status === "rejected"
      );
      const msg =
        firstRejected?.reason?.message ||
        "Unable to connect to study services. Please check your network connection.";
      setGlobalError(msg);
    }
  }, []);

  // Initial mount trigger with 15s safety watchdog timer
  useEffect(() => {
    if (!authLoading) {
      if (user) {
        setInitialLoading(true);
        const watchdog = setTimeout(() => {
          setInitialLoading(false);
        }, 15000);

        loadDashboard().finally(() => {
          clearTimeout(watchdog);
          setInitialLoading(false);
        });
      } else {
        setInitialLoading(false);
      }
    }
  }, [authLoading, user, loadDashboard]);

  // Pull-to-refresh handler
  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await loadDashboard();
    } finally {
      setRefreshing(false);
    }
  }, [loadDashboard]);

  // Optimistic task completion toggle
  const handleTaskToggle = async (task: StudyTask) => {
    if (updatingTaskId) return;

    setUpdatingTaskId(task.id);
    const nextCompleted = !task.completed;

    // 1. Optimistic local state update
    setTasks((current) =>
      current
        ? current.map((item) =>
            item.id === task.id ? { ...item, completed: nextCompleted } : item
          )
        : null
    );

    try {
      // 2. Perform backend patch
      const updatedTask = await taskService.setCompleted(task.id, nextCompleted);

      // 3. Reconcile returned data
      setTasks((current) =>
        current
          ? current.map((item) => (item.id === task.id ? updatedTask : item))
          : null
      );

      // 4. Silently update progress and gamification
      Promise.allSettled([
        analyticsService.getAnalytics().then(setAnalytics),
        gamificationService.getGamification().then((g) => setGamification(g.profile)),
      ]);
    } catch {
      // 5. Rollback on failure
      setTasks((current) =>
        current
          ? current.map((item) =>
              item.id === task.id ? { ...item, completed: task.completed } : item
            )
          : null
      );
      setTasksError("Could not update task status. Please try again.");
    } finally {
      setUpdatingTaskId(null);
    }
  };

  const firstName =
    user?.displayName?.trim().split(" ")[0] ||
    user?.email?.split("@")[0] ||
    "Student";

  // Full-screen loading indicator during initial hydration
  if (authLoading || (initialLoading && tasks === null && subjects === null && !globalError)) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>Loading your study space…</Text>
      </View>
    );
  }

  // Full-screen error if initial fetch completely failed and we have no cached data
  if (globalError && tasks === null && subjects === null) {
    return (
      <View style={[styles.centerContainer, { paddingHorizontal: layout.screenPadding }]}>
        <SectionErrorCard
          title="Connection Error"
          message={globalError}
          onRetry={loadDashboard}
        />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.scrollContent,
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
      {/* 1. Dashboard Header */}
      <DashboardHeader firstName={firstName} />

      {/* 2. Gamification Summary (Streak, XP, Level) */}
      <GamificationStats
        streakDays={gamification.streakDays}
        xp={gamification.xp}
        level={gamification.level}
      />

      {/* 3. Today's Tasks Section */}
      <TodayTasksSection
        tasks={tasks}
        loading={initialLoading}
        error={tasksError}
        updatingTaskId={updatingTaskId}
        onToggleTask={handleTaskToggle}
        onRetry={fetchTasks}
      />

      {/* 4. Progress Overview Bento Card */}
      <ProgressOverview
        analytics={analytics}
        loading={initialLoading}
        error={analyticsError}
        onRetry={fetchAnalytics}
      />

      {/* 5. Subject Progress Section */}
      <SubjectProgressSection
        subjects={subjects}
        analytics={analytics}
        loading={initialLoading}
        error={subjectsError}
        onRetry={fetchSubjects}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    // Dynamic padding injected via contentContainerStyle
  },
  centerContainer: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    ...typography.body,
    marginTop: spacing.md,
    color: colors.textSecondary,
  },
});
