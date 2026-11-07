import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useAuth } from "../hooks/useAuth";
import { subjectService } from "../services/subject-service";
import { taskService, type StudyTask } from "../services/task-service";
import {
  analyticsService,
  type Analytics,
} from "../services/analytics-service";
import { gamificationService } from "../services/gamification-service";
import { colors, spacing, borderRadius, typography } from "../constants/theme";
import type { SubjectItem } from "../types";

function getGreeting() {
  const hour = new Date().getHours();

  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function formatExamDate(date: string) {
  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) {
    return "Exam date unavailable";
  }

  return parsed.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatMinutes(minutes: number) {
  if (minutes < 60) {
    return `${minutes} min`;
  }

  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;

  return remaining > 0
    ? `${hours}h ${remaining}m`
    : `${hours}h`;
}

function priorityLabel(priority: string) {
  return priority.charAt(0) + priority.slice(1).toLowerCase();
}

export default function HomeScreen() {
  const { user, isLoading: authLoading, signOut } = useAuth();

  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [tasks, setTasks] = useState<StudyTask[]>([]);
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [xp, setXp] = useState(0);
  const [level, setLevel] = useState(1);
  const [streakDays, setStreakDays] = useState(0);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [updatingTaskId, setUpdatingTaskId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setError(null);

    const today = new Date().toISOString().split("T")[0];

    const results = await Promise.allSettled([
      subjectService.getSubjects(),
      taskService.getTasks(today),
      analyticsService.getAnalytics(),
      gamificationService.getGamification(),
    ]);

    const [subjectsResult, tasksResult, analyticsResult, gamificationResult] =
      results;

    if (subjectsResult.status === "fulfilled") {
      setSubjects(subjectsResult.value);
    }

    if (tasksResult.status === "fulfilled") {
      setTasks(tasksResult.value.tasks);
    }

    if (analyticsResult.status === "fulfilled") {
      setAnalytics(analyticsResult.value);
    }

    if (gamificationResult.status === "fulfilled") {
      setXp(gamificationResult.value.profile.xp);
      setLevel(gamificationResult.value.profile.level);
      setStreakDays(gamificationResult.value.profile.streakDays);
    }

    const failed = results.filter((result) => result.status === "rejected");

    if (failed.length === results.length) {
      setError("Unable to load your study dashboard.");
    } else if (failed.length > 0) {
      setError("Some dashboard data could not be loaded.");
    }
  }, []);

  useEffect(() => {
    if (!authLoading && user) {
      setLoading(true);

      loadDashboard().finally(() => {
        setLoading(false);
      });
    }
  }, [authLoading, user, loadDashboard]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);

    try {
      await loadDashboard();
    } finally {
      setRefreshing(false);
    }
  }, [loadDashboard]);

  const handleTaskToggle = async (task: StudyTask) => {
    if (updatingTaskId) return;

    setUpdatingTaskId(task.id);

    const nextCompleted = !task.completed;

    setTasks((current) =>
      current.map((item) =>
        item.id === task.id
          ? { ...item, completed: nextCompleted }
          : item
      )
    );

    try {
      const updatedTask = await taskService.setCompleted(
        task.id,
        nextCompleted
      );

      setTasks((current) =>
        current.map((item) =>
          item.id === task.id ? updatedTask : item
        )
      );

      await loadDashboard();
    } catch {
      setTasks((current) =>
        current.map((item) =>
          item.id === task.id
            ? { ...item, completed: task.completed }
            : item
        )
      );

      setError("Could not update that task.");
    } finally {
      setUpdatingTaskId(null);
    }
  };

  const completedTasks = useMemo(
    () => tasks.filter((task) => task.completed).length,
    [tasks]
  );

  const totalTaskMinutes = useMemo(
    () =>
      tasks.reduce(
        (total, task) => total + task.durationMinutes,
        0
      ),
    [tasks]
  );

  if (authLoading || loading || !user) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>Loading your study space...</Text>
      </View>
    );
  }

  const firstName =
    user.displayName?.trim()?.split(/\s+/)[0] ||
    user.email?.split("@")[0] ||
    "Student";

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={handleRefresh}
          tintColor={colors.primary}
        />
      }
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={styles.greeting}>{getGreeting()},</Text>
          <Text style={styles.name}>{firstName} 👋</Text>
          <Text style={styles.subtitle}>Ready to study?</Text>
        </View>

        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {firstName.charAt(0).toUpperCase()}
          </Text>
        </View>
      </View>

      {error && (
        <View style={styles.errorCard}>
          <Text style={styles.errorTitle}>Some data needs attention</Text>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity
            style={styles.retryButton}
            onPress={handleRefresh}
            activeOpacity={0.8}
          >
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      )}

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

      <View style={styles.sectionHeader}>
        <View>
          <Text style={styles.sectionTitle}>Today&apos;s Study</Text>
          <Text style={styles.sectionSubtitle}>
            {completedTasks}/{tasks.length} tasks completed
          </Text>
        </View>

        {totalTaskMinutes > 0 && (
          <Text style={styles.minutesText}>
            {formatMinutes(totalTaskMinutes)}
          </Text>
        )}
      </View>

      {tasks.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyIcon}>📚</Text>
          <Text style={styles.emptyTitle}>No tasks for today</Text>
          <Text style={styles.emptyText}>
            Your AI study plan will appear here when tasks are scheduled.
          </Text>
        </View>
      ) : (
        <View style={styles.tasksCard}>
          {tasks.map((task, index) => (
            <React.Fragment key={task.id}>
              <TouchableOpacity
                style={styles.taskRow}
                onPress={() => handleTaskToggle(task)}
                activeOpacity={0.75}
                disabled={updatingTaskId === task.id}
              >
                <View
                  style={[
                    styles.checkbox,
                    task.completed && styles.checkboxCompleted,
                  ]}
                >
                  {task.completed && (
                    <Text style={styles.checkmark}>✓</Text>
                  )}
                </View>

                <View style={styles.taskContent}>
                  <Text
                    style={[
                      styles.taskTitle,
                      task.completed && styles.taskCompleted,
                    ]}
                  >
                    {task.title}
                  </Text>

                  <Text style={styles.taskMeta}>
                    {task.subjectName} · {task.durationMinutes} min
                  </Text>
                </View>

                <View style={styles.priority}>
                  <Text style={styles.priorityText}>
                    {priorityLabel(task.priority)}
                  </Text>
                </View>
              </TouchableOpacity>

              {index < tasks.length - 1 && (
                <View style={styles.taskDivider} />
              )}
            </React.Fragment>
          ))}
        </View>
      )}

      {analytics && (
        <>
          <View style={styles.sectionHeader}>
            <View>
              <Text style={styles.sectionTitle}>Your Progress</Text>
              <Text style={styles.sectionSubtitle}>
                Last 30 days
              </Text>
            </View>
          </View>

          <View style={styles.progressCard}>
            <View style={styles.progressMetric}>
              <Text style={styles.progressValue}>
                {analytics.consistencyScorePercent}%
              </Text>
              <Text style={styles.progressLabel}>Consistency</Text>
            </View>

            <View style={styles.progressMetric}>
              <Text style={styles.progressValue}>
                {formatMinutes(analytics.weeklyActualMinutes)}
              </Text>
              <Text style={styles.progressLabel}>This week</Text>
            </View>

            <View style={styles.progressMetric}>
              <Text style={styles.progressValue}>
                {analytics.weakTopics.length}
              </Text>
              <Text style={styles.progressLabel}>Weak topics</Text>
            </View>
          </View>
        </>
      )}

      <View style={styles.sectionHeader}>
        <View>
          <Text style={styles.sectionTitle}>Your Subjects</Text>
          <Text style={styles.sectionSubtitle}>
            {subjects.length} active subject{subjects.length === 1 ? "" : "s"}
          </Text>
        </View>
      </View>

      {subjects.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyIcon}>🎓</Text>
          <Text style={styles.emptyTitle}>No subjects yet</Text>
          <Text style={styles.emptyText}>
            Add your subjects and topics to start building your study plan.
          </Text>
        </View>
      ) : (
        subjects.map((subject) => {
          const analyticsSubject = analytics?.subjectAnalytics.find(
            (item) => item.id === subject.id
          );

          const topicCount =
            analyticsSubject?.totalTopics ??
            subject.topicsCount ??
            subject.topics?.length ??
            0;

          const completion =
            analyticsSubject?.completionPercent ?? 0;

          return (
            <View key={subject.id} style={styles.subjectCard}>
              <View style={styles.subjectTop}>
                <View style={styles.subjectIcon}>
                  <Text style={styles.subjectIconText}>
                    {subject.name.charAt(0).toUpperCase()}
                  </Text>
                </View>

                <View style={styles.subjectInfo}>
                  <Text style={styles.subjectName}>{subject.name}</Text>
                  <Text style={styles.subjectMeta}>
                    {topicCount} topic{topicCount === 1 ? "" : "s"}
                  </Text>
                </View>

                <Text style={styles.completionText}>
                  {completion}%
                </Text>
              </View>

              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    { width: `${Math.min(100, completion)}%` },
                  ]}
                />
              </View>

              <Text style={styles.examText}>
                Exam: {formatExamDate(subject.examDate)}
              </Text>
            </View>
          );
        })
      )}

      <TouchableOpacity
        style={styles.signOutButton}
        onPress={signOut}
        activeOpacity={0.8}
      >
        <Text style={styles.signOutText}>Sign Out</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.xl,
  },

  loadingText: {
    ...typography.bodySmall,
    marginTop: spacing.md,
  },

  container: {
    flex: 1,
    backgroundColor: colors.background,
  },

  content: {
    padding: spacing.md,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxl,
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: spacing.lg,
  },

  headerText: {
    flex: 1,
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
    width: 50,
    height: 50,
    borderRadius: borderRadius.full,
    backgroundColor: colors.primarySubtle,
    borderWidth: 1,
    borderColor: colors.primary,
    justifyContent: "center",
    alignItems: "center",
  },

  avatarText: {
    color: colors.primary,
    fontSize: 20,
    fontWeight: "700",
  },

  errorCard: {
    backgroundColor: colors.errorSubtle,
    borderColor: colors.error,
    borderWidth: 1,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },

  errorTitle: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: "700",
    marginBottom: spacing.xs,
  },

  errorText: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },

  retryButton: {
    alignSelf: "flex-start",
    marginTop: spacing.sm,
    backgroundColor: colors.error,
    borderRadius: borderRadius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },

  retryText: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: "600",
  },

  statsCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surfaceCard,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: borderRadius.lg,
    paddingVertical: spacing.md,
    marginBottom: spacing.xl,
  },

  stat: {
    flex: 1,
    alignItems: "center",
  },

  statIcon: {
    fontSize: 18,
    marginBottom: 2,
  },

  statValue: {
    color: colors.textPrimary,
    fontSize: 19,
    fontWeight: "700",
  },

  statLabel: {
    ...typography.bodySmall,
    fontSize: 11,
    marginTop: 1,
  },

  statDivider: {
    width: 1,
    height: 38,
    backgroundColor: colors.border,
  },

  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    marginBottom: spacing.sm,
  },

  sectionTitle: {
    ...typography.heading2,
    fontSize: 19,
  },

  sectionSubtitle: {
    ...typography.bodySmall,
    marginTop: 2,
  },

  minutesText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: "600",
  },

  tasksCard: {
    backgroundColor: colors.surfaceCard,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: borderRadius.lg,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.xl,
  },

  taskRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: spacing.md,
  },

  checkbox: {
    width: 23,
    height: 23,
    borderRadius: borderRadius.sm,
    borderWidth: 1.5,
    borderColor: colors.textMuted,
    alignItems: "center",
    justifyContent: "center",
    marginRight: spacing.md,
  },

  checkboxCompleted: {
    backgroundColor: colors.success,
    borderColor: colors.success,
  },

  checkmark: {
    color: colors.background,
    fontSize: 15,
    fontWeight: "800",
  },

  taskContent: {
    flex: 1,
    paddingRight: spacing.sm,
  },

  taskTitle: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: "600",
  },

  taskCompleted: {
    color: colors.textMuted,
    textDecorationLine: "line-through",
  },

  taskMeta: {
    ...typography.bodySmall,
    marginTop: 3,
  },

  priority: {
    backgroundColor: colors.primarySubtle,
    borderRadius: borderRadius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
  },

  priorityText: {
    color: colors.primary,
    fontSize: 10,
    fontWeight: "700",
  },

  taskDivider: {
    height: 1,
    backgroundColor: colors.borderSubtle,
  },

  emptyCard: {
    backgroundColor: colors.surfaceCard,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: borderRadius.lg,
    padding: spacing.xl,
    alignItems: "center",
    marginBottom: spacing.xl,
  },

  emptyIcon: {
    fontSize: 30,
    marginBottom: spacing.sm,
  },

  emptyTitle: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: "700",
    textAlign: "center",
  },

  emptyText: {
    ...typography.bodySmall,
    textAlign: "center",
    marginTop: spacing.xs,
    lineHeight: 19,
  },

  progressCard: {
    flexDirection: "row",
    backgroundColor: colors.surfaceCard,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: borderRadius.lg,
    paddingVertical: spacing.md,
    marginBottom: spacing.xl,
  },

  progressMetric: {
    flex: 1,
    alignItems: "center",
  },

  progressValue: {
    color: colors.textPrimary,
    fontSize: 17,
    fontWeight: "700",
  },

  progressLabel: {
    ...typography.bodySmall,
    fontSize: 11,
    marginTop: 2,
    textAlign: "center",
  },

  subjectCard: {
    backgroundColor: colors.surfaceCard,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },

  subjectTop: {
    flexDirection: "row",
    alignItems: "center",
  },

  subjectIcon: {
    width: 40,
    height: 40,
    borderRadius: borderRadius.md,
    backgroundColor: colors.accentSubtle,
    justifyContent: "center",
    alignItems: "center",
    marginRight: spacing.sm,
  },

  subjectIconText: {
    color: colors.accent,
    fontSize: 16,
    fontWeight: "700",
  },

  subjectInfo: {
    flex: 1,
  },

  subjectName: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: "600",
  },

  subjectMeta: {
    ...typography.bodySmall,
    marginTop: 2,
  },

  completionText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: "700",
  },

  progressTrack: {
    height: 5,
    backgroundColor: colors.border,
    borderRadius: borderRadius.full,
    marginTop: spacing.md,
    overflow: "hidden",
  },

  progressFill: {
    height: "100%",
    backgroundColor: colors.primary,
    borderRadius: borderRadius.full,
  },

  examText: {
    ...typography.bodySmall,
    marginTop: spacing.sm,
  },

  signOutButton: {
    alignSelf: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    marginTop: spacing.md,
  },

  signOutText: {
    color: colors.error,
    fontSize: 14,
    fontWeight: "600",
  },
});
