/**
 * components/dashboard/TodayTasksSection.tsx
 *
 * Today's Study Tasks section with independent loading, error, empty, and data states.
 * Strictly separates API errors from genuine empty database results.
 */

import React, { useMemo } from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import type { StudyTask } from "../../services/task-service";
import { SectionErrorCard } from "./SectionErrorCard";
import { colors, spacing, borderRadius, typography } from "../../constants/theme";

interface TodayTasksSectionProps {
  tasks: StudyTask[] | null;
  loading: boolean;
  error: string | null;
  updatingTaskId: string | null;
  onToggleTask: (task: StudyTask) => void;
  onRetry?: () => void;
}

function formatMinutes(minutes: number): string {
  if (minutes < 60) {
    return `${minutes} min`;
  }
  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;
  return remaining > 0 ? `${hours}h ${remaining}m` : `${hours}h`;
}

function priorityLabel(priority: string): string {
  return priority.charAt(0) + priority.slice(1).toLowerCase();
}

export function TodayTasksSection({
  tasks,
  loading,
  error,
  updatingTaskId,
  onToggleTask,
  onRetry,
}: TodayTasksSectionProps) {
  const completedTasks = useMemo(
    () => (tasks ? tasks.filter((task) => task.completed).length : 0),
    [tasks]
  );

  const totalTaskMinutes = useMemo(
    () =>
      tasks
        ? tasks.reduce((total, task) => total + task.durationMinutes, 0)
        : 0,
    [tasks]
  );

  return (
    <View style={styles.sectionContainer}>
      {/* Section Header */}
      <View style={styles.sectionHeader}>
        <View>
          <Text style={styles.sectionTitle}>Today&apos;s Study</Text>
          {tasks !== null && !error && (
            <Text style={styles.sectionSubtitle}>
              {completedTasks}/{tasks.length} tasks completed
            </Text>
          )}
        </View>

        {totalTaskMinutes > 0 && !error && (
          <Text style={styles.minutesText}>
            {formatMinutes(totalTaskMinutes)}
          </Text>
        )}
      </View>

      {/* 1. Loading State (initial fetch) */}
      {loading && tasks === null && (
        <View style={styles.stateCard}>
          <ActivityIndicator size="small" color={colors.primary} />
          <Text style={styles.loadingText}>Loading scheduled tasks…</Text>
        </View>
      )}

      {/* 2. Error State (API failure when no cached tasks exist) */}
      {error && tasks === null && (
        <SectionErrorCard
          title="Could not load today's tasks"
          message={error}
          onRetry={onRetry}
        />
      )}

      {/* 3. Background Refresh Error (cached tasks exist) */}
      {error && tasks !== null && (
        <SectionErrorCard
          title="Could not refresh tasks"
          message={error}
          onRetry={onRetry}
        />
      )}

      {/* 4. Genuine Empty State (API succeeded with 0 tasks) */}
      {!loading && !error && tasks !== null && tasks.length === 0 && (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyIcon}>📚</Text>
          <Text style={styles.emptyTitle}>No tasks for today</Text>
          <Text style={styles.emptyText}>
            Your AI study plan will appear here when tasks are scheduled.
          </Text>
        </View>
      )}

      {/* 5. Successful Data State */}
      {tasks !== null && tasks.length > 0 && (
        <View style={styles.tasksCard}>
          {tasks.map((task, index) => (
            <React.Fragment key={task.id}>
              <TouchableOpacity
                style={styles.taskRow}
                onPress={() => onToggleTask(task)}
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
    </View>
  );
}

const styles = StyleSheet.create({
  sectionContainer: {
    marginBottom: spacing.lg,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    marginBottom: spacing.sm,
  },
  sectionTitle: {
    ...typography.heading2,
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
  stateCard: {
    backgroundColor: colors.surfaceCard,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    alignItems: "center",
    justifyContent: "center",
  },
  loadingText: {
    ...typography.bodySmall,
    marginTop: spacing.sm,
  },
  emptyCard: {
    backgroundColor: colors.surfaceCard,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    alignItems: "center",
  },
  emptyIcon: {
    fontSize: 28,
    marginBottom: spacing.xs,
  },
  emptyTitle: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: "700",
    textAlign: "center",
  },
  emptyText: {
    ...typography.bodySmall,
    textAlign: "center",
    marginTop: 4,
    lineHeight: 18,
  },
  tasksCard: {
    backgroundColor: colors.surfaceCard,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: borderRadius.lg,
    paddingHorizontal: spacing.md,
  },
  taskRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: spacing.md,
  },
  checkbox: {
    width: 22,
    height: 22,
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
    fontSize: 14,
    fontWeight: "800",
  },
  taskContent: {
    flex: 1,
    paddingRight: spacing.sm,
  },
  taskTitle: {
    color: colors.textPrimary,
    fontSize: 14,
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
    paddingVertical: 3,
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
});

