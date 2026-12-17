import {
  getMyStudyPlans,
  getMySubjects,
  getMyStudyPreference,
  type GetMyStudyPlansData,
  type GetMySubjectsData,
  type GetMyStudyPreferenceData,
  PriorityLevel,
} from "../../dataconnect-generated/admin";
import { getAuthenticatedUser } from "./auth-helper";
import {
  getFirebaseDataConnectContext,
  type FirebaseDataConnectContext,
} from "./data-connect";
import { toApiUuid } from "./subject-data";

export type DataConnectStudyPlan =
  GetMyStudyPlansData["studyPlans"][number];
export type DataConnectStudyPlanTask =
  DataConnectStudyPlan["tasks"][number];
export type DataConnectSubject =
  GetMySubjectsData["subjects"][number];
export type DataConnectStudyPreference =
  GetMyStudyPreferenceData["studyPreferences"][number];

export interface PlanPageTaskItem {
  id: string;
  topicId: string | null;
  subjectId: string | null;
  title: string;
  subjectName: string;
  date: string;
  durationMinutes: number;
  priority: "HIGH" | "MEDIUM" | "REVIEW";
  taskType: string;
  reason: string | null;
  completed: boolean;
}

export interface PlanPageActivePlan {
  id: string;
  version: number;
  summary: string | null;
  createdAt: string;
  tasks: PlanPageTaskItem[];
}

export interface PlanPageTopicItem {
  id: string;
  name: string;
  confidence: number;
  status: string;
}

export interface PlanPageSubjectItem {
  id: string;
  name: string;
  examDate: string;
  topics: PlanPageTopicItem[];
}

export interface PlanPageData {
  activePlan: PlanPageActivePlan | null;
  subjects: PlanPageSubjectItem[];
  weekdayMinutes: number;
  weekendMinutes: number;
}

export type PlanPageBackend =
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
export function isFirebaseSqlConnectPlanPageEnabled(): boolean {
  return process.env.FIREBASE_SQL_CONNECT_PLAN_PAGE_ENABLED === "true";
}

export async function resolvePlanPageBackend(): Promise<PlanPageBackend> {
  if (isFirebaseSqlConnectPlanPageEnabled()) {
    const context = await getFirebaseDataConnectContext();
    return context
      ? { kind: "firebase", context, userId: context.user.id }
      : { kind: "unauthorized", context: null, userId: null };
  }

  const { user } = await getAuthenticatedUser();
  return user
    ? { kind: "prisma", context: null, userId: user.id }
    : { kind: "unauthorized", context: null, userId: null };
}

export function mapStudyPlanTaskDataConnectToPage(
  task: DataConnectStudyPlanTask
): PlanPageTaskItem {
  const priorityStr =
    task.priority === PriorityLevel.HIGH
      ? "HIGH"
      : task.priority === PriorityLevel.REVIEW
      ? "REVIEW"
      : "MEDIUM";

  return {
    id: toApiUuid(task.id),
    topicId: task.topicId ? toApiUuid(task.topicId) : null,
    subjectId: task.subjectId ? toApiUuid(task.subjectId) : null,
    title: task.title,
    subjectName: task.subjectName,
    date: task.date.split("T")[0] ?? task.date,
    durationMinutes: task.durationMinutes,
    priority: priorityStr,
    taskType: task.taskType,
    reason: task.reason ?? null,
    completed: task.completed,
  };
}

export function mapStudyPlanDataConnectToPage(
  plan: DataConnectStudyPlan
): PlanPageActivePlan {
  return {
    id: toApiUuid(plan.id),
    version: plan.version,
    summary: plan.summary ?? null,
    createdAt: plan.createdAt,
    tasks: plan.tasks.map(mapStudyPlanTaskDataConnectToPage),
  };
}

export function mapSubjectDataConnectToPage(
  subject: DataConnectSubject
): PlanPageSubjectItem {
  return {
    id: toApiUuid(subject.id),
    name: subject.name,
    examDate: subject.examDate,
    topics: subject.topics.map((t) => ({
      id: toApiUuid(t.id),
      name: t.name,
      confidence: t.confidence,
      status: t.status,
    })),
  };
}

export async function getFirebasePlanPageData(
  context: FirebaseDataConnectContext
): Promise<PlanPageData> {
  const [plansRes, subjectsRes, prefRes] = await Promise.all([
    getMyStudyPlans(context.dataConnect, { limit: 10, offset: 0 }, context.userOptions),
    getMySubjects(context.dataConnect, context.userOptions),
    getMyStudyPreference(context.dataConnect, context.userOptions),
  ]);

  const activeDbPlan = plansRes.data.studyPlans.find((p) => p.isActive);
  const activePlan = activeDbPlan ? mapStudyPlanDataConnectToPage(activeDbPlan) : null;
  const subjects = subjectsRes.data.subjects.map(mapSubjectDataConnectToPage);

  const pref = prefRes.data.studyPreferences[0];
  const weekdayMinutes = pref?.weekdayMinutes ?? 60;
  const weekendMinutes = pref?.weekendMinutes ?? 120;

  return {
    activePlan,
    subjects,
    weekdayMinutes,
    weekendMinutes,
  };
}
