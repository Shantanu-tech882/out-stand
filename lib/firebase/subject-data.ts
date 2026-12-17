import {
  createMySubject,
  deleteMySubject,
  getMySubjects,
  updateMySubject,
  type GetMySubjectsData,
} from "../../dataconnect-generated/admin";
import { getAuthenticatedUser } from "./auth-helper";
import {
  getFirebaseDataConnectContext,
  type FirebaseDataConnectContext,
} from "./data-connect";
import {
  cascadeDeleteFirebaseSubjectDependents,
  type FirebaseCascadeDeps,
} from "./study-cascade";

const HYPHENATED_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const COMPACT_UUID = /^[0-9a-f]{32}$/i;

type DataConnectSubject = GetMySubjectsData["subjects"][number];
type DataConnectTopic = DataConnectSubject["topics"][number];

export type SubjectApiTopic = Omit<DataConnectTopic, "id" | "subjectId"> & {
  id: string;
  subjectId: string;
};

export type SubjectApiRecord = Omit<DataConnectSubject, "id" | "topics"> & {
  id: string;
  topics: SubjectApiTopic[];
};

export type SubjectApiBackend =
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
export function isFirebaseSqlConnectSubjectsEnabled(): boolean {
  return process.env.FIREBASE_SQL_CONNECT_SUBJECTS_ENABLED === "true";
}

export async function resolveSubjectApiBackend(
  request?: Request
): Promise<SubjectApiBackend> {
  if (isFirebaseSqlConnectSubjectsEnabled()) {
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

/** Convert Firebase's compact UUID representation to the current API format. */
export function toApiUuid(value: string): string {
  const compact = value.replace(/-/g, "");
  if (!COMPACT_UUID.test(compact)) return value;
  return [
    compact.slice(0, 8),
    compact.slice(8, 12),
    compact.slice(12, 16),
    compact.slice(16, 20),
    compact.slice(20),
  ].join("-");
}

/** Convert both source-style and Data Connect UUIDs to its compact scalar form. */
export function toDataConnectUuid(value: string): string | null {
  if (HYPHENATED_UUID.test(value)) return value.replace(/-/g, "").toLowerCase();
  if (COMPACT_UUID.test(value)) return value.toLowerCase();
  return null;
}

export function mapSubjectDataConnectToApi(
  subject: DataConnectSubject
): SubjectApiRecord {
  return {
    ...subject,
    id: toApiUuid(subject.id),
    topics: subject.topics.map((topic) => ({
      ...topic,
      id: toApiUuid(topic.id),
      subjectId: toApiUuid(topic.subjectId),
    })),
  };
}

export async function getFirebaseSubjectsForApi(
  context: FirebaseDataConnectContext
): Promise<SubjectApiRecord[]> {
  const response = await getMySubjects(context.dataConnect, context.userOptions);
  return response.data.subjects.map(mapSubjectDataConnectToApi);
}

export async function getFirebaseSubjectForApi(
  context: FirebaseDataConnectContext,
  id: string
): Promise<SubjectApiRecord | null> {
  const requestedId = toDataConnectUuid(id);
  if (!requestedId) return null;

  const subjects = await getFirebaseSubjectsForApi(context);
  return subjects.find((subject) => toDataConnectUuid(subject.id) === requestedId) ?? null;
}

export async function createFirebaseSubjectForApi(
  context: FirebaseDataConnectContext,
  name: string,
  examDate: Date
): Promise<SubjectApiRecord> {
  const created = await createMySubject(
    context.dataConnect,
    { name, examDate: examDate.toISOString() },
    context.userOptions
  );
  const subject = await getFirebaseSubjectForApi(
    context,
    created.data.subject_insert.id
  );
  if (!subject) throw new Error("Created subject could not be reloaded.");
  return subject;
}

export async function updateFirebaseSubjectForApi(
  context: FirebaseDataConnectContext,
  id: string,
  changes: { name?: string; examDate?: Date }
): Promise<SubjectApiRecord | null> {
  const dataConnectId = toDataConnectUuid(id);
  if (!dataConnectId) return null;

  const current = await getFirebaseSubjectForApi(context, dataConnectId);
  if (!current) return null;

  const updated = await updateMySubject(
    context.dataConnect,
    {
      id: dataConnectId,
      name: changes.name ?? current.name,
      examDate: changes.examDate?.toISOString() ?? current.examDate,
    },
    context.userOptions
  );
  if (!updated.data.subject_update) return null;

  return getFirebaseSubjectForApi(context, dataConnectId);
}

export async function deleteFirebaseSubjectForApi(
  context: FirebaseDataConnectContext,
  id: string,
  deps?: Partial<FirebaseCascadeDeps> & {
    getMySubjects?: typeof getMySubjects;
    deleteMySubject?: typeof deleteMySubject;
  }
): Promise<boolean> {
  const dataConnectId = toDataConnectUuid(id);
  if (!dataConnectId) return false;

  const listSubjects = deps?.getMySubjects ?? getMySubjects;
  const response = await listSubjects(context.dataConnect, context.userOptions);
  const existing = (response.data.subjects ?? [])
    .map(mapSubjectDataConnectToApi)
    .find((subject) => toDataConnectUuid(subject.id) === dataConnectId);

  if (!existing) return false;

  await cascadeDeleteFirebaseSubjectDependents(
    context,
    {
      subjectId: existing.id,
      subjectName: existing.name,
      topicIds: existing.topics.map((t) => t.id),
    },
    deps
  );

  const removeSubject = deps?.deleteMySubject ?? deleteMySubject;
  const deleted = await removeSubject(
    context.dataConnect,
    { id: dataConnectId },
    context.userOptions
  );
  return Boolean(deleted.data.subject_delete);
}