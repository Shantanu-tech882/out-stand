import {
  createMyTopic,
  deleteMyTopic,
  TopicStatus,
  updateMyTopic,
} from "../../dataconnect-generated/admin";
export { TopicStatus };
import type { FirebaseDataConnectContext } from "./data-connect";
import {
  getFirebaseSubjectForApi,
  getFirebaseSubjectsForApi,
  type SubjectApiTopic,
} from "./subject-data";
import { toDataConnectUuid } from "./subject-data";
import {
  cascadeDeleteFirebaseTopicDependents,
  type FirebaseCascadeDeps,
} from "./study-cascade";

export type TopicApiRecord = SubjectApiTopic;

async function findFirebaseTopicForApi(
  context: FirebaseDataConnectContext,
  id: string
): Promise<TopicApiRecord | null> {
  const normalizedId = toDataConnectUuid(id);
  if (!normalizedId) return null;
  const subjects = await getFirebaseSubjectsForApi(context);
  for (const subject of subjects) {
    const topic = subject.topics.find(
      (candidate) => toDataConnectUuid(candidate.id) === normalizedId
    );
    if (topic) return topic;
  }
  return null;
}

export async function createFirebaseTopicForApi(
  context: FirebaseDataConnectContext,
  subjectId: string,
  name: string,
  confidenceInput: number
): Promise<TopicApiRecord | null> {
  const subject = await getFirebaseSubjectForApi(context, subjectId);
  if (!subject) return null;

  const confidence = confidenceInput || 3;
  const status = confidence <= 2 ? TopicStatus.WEAK : TopicStatus.PENDING;
  const created = await createMyTopic(
    context.dataConnect,
    {
      subjectId: toDataConnectUuid(subject.id)!,
      name,
      confidence,
      status,
    },
    context.userOptions
  );
  const topic = await findFirebaseTopicForApi(context, created.data.topic_insert.id);
  if (!topic) throw new Error("Created topic could not be reloaded.");
  return topic;
}

export async function updateFirebaseTopicForApi(
  context: FirebaseDataConnectContext,
  id: string,
  changes: { confidence?: number; status?: TopicStatus }
): Promise<TopicApiRecord | null> {
  const normalizedId = toDataConnectUuid(id);
  if (!normalizedId) return null;
  const current = await findFirebaseTopicForApi(context, normalizedId);
  if (!current) return null;

  const confidence = changes.confidence ?? current.confidence;
  const status = changes.status ?? (
    changes.confidence !== undefined && current.status !== TopicStatus.COMPLETED
      ? confidence <= 2 ? TopicStatus.WEAK : TopicStatus.PENDING
      : current.status
  );
  const updated = await updateMyTopic(
    context.dataConnect,
    { id: normalizedId, confidence, status },
    context.userOptions
  );
  if (!updated.data.topic_update) return null;
  return findFirebaseTopicForApi(context, normalizedId);
}

export async function deleteFirebaseTopicForApi(
  context: FirebaseDataConnectContext,
  id: string,
  deps?: Partial<FirebaseCascadeDeps> & {
    findTopic?: (
      context: FirebaseDataConnectContext,
      id: string
    ) => Promise<TopicApiRecord | null>;
    deleteMyTopic?: typeof deleteMyTopic;
  }
): Promise<boolean> {
  const normalizedId = toDataConnectUuid(id);
  if (!normalizedId) return false;
  const existing = deps?.findTopic
    ? await deps.findTopic(context, normalizedId)
    : await findFirebaseTopicForApi(context, normalizedId);
  if (!existing) return false;

  await cascadeDeleteFirebaseTopicDependents(
    context,
    { topicId: existing.id },
    deps
  );

  const removeTopic = deps?.deleteMyTopic ?? deleteMyTopic;
  const deleted = await removeTopic(
    context.dataConnect,
    { id: normalizedId },
    context.userOptions
  );
  return Boolean(deleted.data.topic_delete);
}