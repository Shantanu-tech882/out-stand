import {
  getMyActiveStudyPlanTasks,
  createMyStudyPlan,
  createMyStudyTask,
  deleteMyStudyTask,
  type GetMyActiveStudyPlanTasksData,
  PriorityLevel,
} from "../../dataconnect-generated/admin";
import { getAuthenticatedUser } from "./auth-helper";
import {
  getFirebaseDataConnectContext,
  type FirebaseDataConnectContext,
} from "./data-connect";
import { toApiUuid, toDataConnectUuid } from "./subject-data";

export type DataConnectActiveStudyPlan =
  GetMyActiveStudyPlanTasksData["studyPlans"][number];
export type DataConnectStudyTask =
  DataConnectActiveStudyPlan["tasks"][number];

export type TaskApiRecord = Omit<
  DataConnectStudyTask,
  "id" | "planId" | "subjectId" | "topicId"
> & {
  id: string;
  planId: string;
  subjectId?: string | null;
  topicId?: string | null;
  reason?: string | null;
  completedAt?: string | null;
};

export type StudyPlanSummaryApiRecord = {
  id: string;
  version: number;
  summary: string | null;
};

export type TasksApiResponse = {
  tasks: TaskApiRecord[];
  plan: StudyPlanSummaryApiRecord | null;
};

export type TaskApiBackend =
  | {
      kind: "firebase";
      context: FirebaseDataConnectContext;
      userId: string;
    }
  | {
      kind: "prisma";
      context: null;
      userId: string;
    }
  | {
      kind: "unauthorized";
      context: null;
      userId: null;
    };

/**
 * SQL Connect remains opt-in until target data, timestamp semantics, and route
 * parity have passed their migration gates. An enabled path accepts Firebase
 * tokens only and never falls back to Supabase authentication.
 */
export function isFirebaseSqlConnectTasksEnabled(): boolean {
  return process.env.FIREBASE_SQL_CONNECT_TASKS_ENABLED === "true";
}

export async function resolveTaskApiBackend(
  request?: Request
): Promise<TaskApiBackend> {
  if (isFirebaseSqlConnectTasksEnabled()) {
    const context = await getFirebaseDataConnectContext(request);
    return context
      ? { kind: "firebase", context, userId: context.user.id }
      : { kind: "unauthorized", context: null, userId: null };
  }

  const { user } = await getAuthenticatedUser(request);
  return user
    ? { kind: "prisma", context: null, userId: user.id }
    : { kind: "unauthorized", context: null, userId: null };
}

export function mapStudyTaskDataConnectToApi(
  task: DataConnectStudyTask
): TaskApiRecord {
  return {
    ...task,
    id: toApiUuid(task.id),
    planId: toApiUuid(task.planId),
    subjectId: task.subjectId ? toApiUuid(task.subjectId) : null,
    topicId: task.topicId ? toApiUuid(task.topicId) : null,
    reason: task.reason ?? null,
    completedAt: task.completedAt ?? null,
  };
}

export async function getFirebaseTasksForApi(
  context: FirebaseDataConnectContext,
  targetDate: Date = new Date()
): Promise<TasksApiResponse> {
  const startOfDay = new Date(targetDate);
  startOfDay.setHours(0, 0, 0, 0);

  const endOfDay = new Date(targetDate);
  endOfDay.setHours(23, 59, 59, 999);

  const response = await getMyActiveStudyPlanTasks(
    context.dataConnect,
    {
      startDate: startOfDay.toISOString(),
      endDate: endOfDay.toISOString(),
    },
    context.userOptions
  );

  const activePlan = response.data.studyPlans[0];
  if (!activePlan) {
    return {
      tasks: [],
      plan: null,
    };
  }

  return {
    tasks: activePlan.tasks.map(mapStudyTaskDataConnectToApi),
    plan: {
      id: toApiUuid(activePlan.id),
      version: activePlan.version,
      summary: activePlan.summary ?? null,
    },
  };
}

/**
 * Creates an active study plan for the authenticated user, deactivating any prior plan.
 */
export async function createFirebaseStudyPlanForApi(
  context: FirebaseDataConnectContext,
  input: {
    version?: number;
    summary?: string | null;
  } = {}
): Promise<{ id: string } | null> {
  try {
    const created = await createMyStudyPlan(
      context.dataConnect,
      {
        version: input.version ?? 1,
        summary: input.summary ?? null,
      },
      context.userOptions
    );
    return { id: toApiUuid(created.data.studyPlan_insert.id) };
  } catch {
    return null;
  }
}

/**
 * Creates a study task under an active plan owned by the authenticated user.
 */
export async function createFirebaseStudyTaskForApi(
  context: FirebaseDataConnectContext,
  input: {
    planId: string;
    subjectId?: string | null;
    topicId?: string | null;
    title: string;
    subjectName: string;
    date: Date | string;
    durationMinutes: number;
    actualMinutes?: number;
    priority?: PriorityLevel;
    taskType?: string;
    reason?: string | null;
    completed?: boolean;
    completedAt?: Date | string | null;
  }
): Promise<{ id: string } | null> {
  const planId = toDataConnectUuid(input.planId);
  if (!planId) return null;

  const subjectId = input.subjectId ? toDataConnectUuid(input.subjectId) : null;
  const topicId = input.topicId ? toDataConnectUuid(input.topicId) : null;
  const dateStr =
    input.date instanceof Date ? input.date.toISOString() : input.date;
  const completedAtStr = input.completedAt
    ? input.completedAt instanceof Date
      ? input.completedAt.toISOString()
      : input.completedAt
    : null;

  try {
    const created = await createMyStudyTask(
      context.dataConnect,
      {
        planId,
        subjectId,
        topicId,
        title: input.title,
        subjectName: input.subjectName,
        date: dateStr,
        durationMinutes: input.durationMinutes,
        actualMinutes: input.actualMinutes ?? 0,
        priority: input.priority ?? PriorityLevel.MEDIUM,
        taskType: input.taskType ?? "STUDY",
        reason: input.reason ?? null,
        completed: input.completed ?? false,
        completedAt: completedAtStr,
      },
      context.userOptions
    );
    return { id: toApiUuid(created.data.studyTask_insert.id) };
  } catch {
    return null;
  }
}

/**
 * Deletes a study task if owned by the authenticated user (via task -> plan -> userId).
 */
export async function deleteFirebaseStudyTaskForApi(
  context: FirebaseDataConnectContext,
  id: string
): Promise<boolean> {
  const normalizedId = toDataConnectUuid(id);
  if (!normalizedId) return false;

  try {
    await deleteMyStudyTask(
      context.dataConnect,
      { id: normalizedId },
      context.userOptions
    );
    return true;
  } catch {
    return false;
  }
}
