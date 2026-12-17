import {
  getMyReviewTopics,
  updateMyTopicReview,
  type GetMyReviewTopicsData,
} from "../../dataconnect-generated/admin";
import { TopicStatus } from "../../dataconnect-generated/admin";
import { calculateNextReviewDate } from "@smartstudy/shared";
import type { FirebaseDataConnectContext } from "./data-connect";
import { toApiUuid, toDataConnectUuid } from "./subject-data";

type DataConnectReviewTopic = GetMyReviewTopicsData["topics"][number];

export type ReviewTopicApiRecord = Omit<
  DataConnectReviewTopic,
  "id" | "subjectId" | "subject"
> & {
  id: string;
  subjectId: string;
};

export interface ReviewApiRecord {
  topicId: string;
  topicName: string;
  subjectName: string;
  reviewStage: number;
  nextReviewAt: string;
  daysUntilReview: number;
}

export function isFirebaseSqlConnectReviewsEnabled(): boolean {
  return process.env.FIREBASE_SQL_CONNECT_REVIEWS_ENABLED === "true";
}

function mapTopicToApi(topic: DataConnectReviewTopic): ReviewTopicApiRecord {
  const { subject: _subject, ...record } = topic;
  return {
    ...record,
    id: toApiUuid(topic.id),
    subjectId: toApiUuid(topic.subjectId),
  };
}

async function getAllReviewTopics(
  context: FirebaseDataConnectContext
): Promise<DataConnectReviewTopic[]> {
  const pageSize = 100;
  const topics: DataConnectReviewTopic[] = [];
  let offset = 0;

  while (true) {
    const response = await getMyReviewTopics(
      context.dataConnect,
      { limit: pageSize, offset },
      context.userOptions
    );
    topics.push(...response.data.topics);
    if (response.data.topics.length < pageSize) break;
    offset += response.data.topics.length;
  }
  return topics;
}

export async function getFirebaseReviewsForApi(
  context: FirebaseDataConnectContext,
  now: Date = new Date()
): Promise<ReviewApiRecord[]> {
  const topics = await getAllReviewTopics(context);
  const todayStr = now.toISOString().split("T")[0];
  return topics.flatMap((topic) => {
    if (!topic.nextReviewAt) return [];
    const reviewDateStr = new Date(topic.nextReviewAt).toISOString().split("T")[0];
    const diffMs =
      new Date(reviewDateStr + "T00:00:00.000Z").getTime() -
      new Date(todayStr + "T00:00:00.000Z").getTime();

    return [{
      topicId: toApiUuid(topic.id),
      topicName: topic.name,
      subjectName: topic.subject.name,
      reviewStage: topic.reviewStage || 1,
      nextReviewAt: reviewDateStr,
      daysUntilReview: Math.max(0, Math.ceil(diffMs / 86400000)),
    }];
  });
}

export async function updateFirebaseReviewTopicForApi(
  context: FirebaseDataConnectContext,
  topicId: string,
  now: Date = new Date()
): Promise<ReviewTopicApiRecord | null> {
  const normalizedId = toDataConnectUuid(topicId);
  if (!normalizedId) return null;

  const current = (await getAllReviewTopics(context)).find(
    (topic) => topic.id === normalizedId
  );
  if (!current) return null;

  const nextStage = Math.min(5, (current.reviewStage || 0) + 1);
  const nextReviewAt = calculateNextReviewDate(now, nextStage);
  const status =
    nextStage >= 4 ? TopicStatus.COMPLETED : current.status;

  const updated = await updateMyTopicReview(
    context.dataConnect,
    {
      id: normalizedId,
      reviewStage: nextStage,
      lastReviewedAt: now.toISOString(),
      nextReviewAt: nextReviewAt?.toISOString() ?? null,
      status,
    },
    context.userOptions
  );
  if (!updated.data.topic_update) return null;

  const refreshed = await getAllReviewTopics(context);
  const topic = refreshed.find((candidate) => candidate.id === normalizedId);
  return topic ? mapTopicToApi(topic) : null;
}