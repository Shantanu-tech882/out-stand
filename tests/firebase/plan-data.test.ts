import assert from "node:assert/strict";
import {
  isFirebaseSqlConnectPlanPageEnabled,
  mapStudyPlanDataConnectToPage,
  mapStudyPlanTaskDataConnectToPage,
  mapSubjectDataConnectToPage,
  resolvePlanPageBackend,
  type DataConnectStudyPlan,
  type DataConnectSubject,
} from "../../lib/firebase/plan-data";
import { toApiUuid } from "../../lib/firebase/subject-data";
import { PriorityLevel, TopicStatus } from "../../dataconnect-generated/admin";

async function main() {
  const previousFlag = process.env.FIREBASE_SQL_CONNECT_PLAN_PAGE_ENABLED;
  try {
    delete process.env.FIREBASE_SQL_CONNECT_PLAN_PAGE_ENABLED;
    assert.equal(isFirebaseSqlConnectPlanPageEnabled(), false);

    // Default path (Prisma) when unauthorized
    const defaultBackend = await resolvePlanPageBackend();
    assert.equal(defaultBackend.kind, "unauthorized");

    process.env.FIREBASE_SQL_CONNECT_PLAN_PAGE_ENABLED = "true";
    assert.equal(isFirebaseSqlConnectPlanPageEnabled(), true);

    // Firebase path when unauthorized
    const firebaseBackend = await resolvePlanPageBackend();
    assert.equal(firebaseBackend.kind, "unauthorized");

    // Strict boolean string check
    process.env.FIREBASE_SQL_CONNECT_PLAN_PAGE_ENABLED = "TRUE";
    assert.equal(isFirebaseSqlConnectPlanPageEnabled(), false);

    process.env.FIREBASE_SQL_CONNECT_PLAN_PAGE_ENABLED = "1";
    assert.equal(isFirebaseSqlConnectPlanPageEnabled(), false);
  } finally {
    if (previousFlag === undefined) {
      delete process.env.FIREBASE_SQL_CONNECT_PLAN_PAGE_ENABLED;
    } else {
      process.env.FIREBASE_SQL_CONNECT_PLAN_PAGE_ENABLED = previousFlag;
    }
  }

  // 1. Task mapping test
  const planId = "11111111222233334444555566667777";
  const taskId = "8888888899990000aaaabbbbccccdddd";
  const subjectId = "aaaabbbbccccdddd1111222233334444";
  const topicId = "ffff0000111122223333444455556666";

  const rawTask = {
    id: taskId,
    topicId,
    subjectId,
    title: "Read Chapter 4",
    subjectName: "Biology",
    date: "2026-10-20T09:00:00.000Z",
    durationMinutes: 45,
    priority: PriorityLevel.HIGH,
    taskType: "READING",
    reason: "Exam preparation",
    completed: false,
  };

  const mappedTask = mapStudyPlanTaskDataConnectToPage(rawTask as unknown as Parameters<typeof mapStudyPlanTaskDataConnectToPage>[0]);
  assert.equal(mappedTask.id, toApiUuid(taskId));
  assert.equal(mappedTask.topicId, toApiUuid(topicId));
  assert.equal(mappedTask.subjectId, toApiUuid(subjectId));
  assert.equal(mappedTask.title, "Read Chapter 4");
  assert.equal(mappedTask.subjectName, "Biology");
  assert.equal(mappedTask.date, "2026-10-20");
  assert.equal(mappedTask.durationMinutes, 45);
  assert.equal(mappedTask.priority, "HIGH");
  assert.equal(mappedTask.taskType, "READING");
  assert.equal(mappedTask.reason, "Exam preparation");
  assert.equal(mappedTask.completed, false);

  // Task priority REVIEW and null topic/subject IDs
  const reviewTask = mapStudyPlanTaskDataConnectToPage({
    ...rawTask,
    id: taskId,
    topicId: null,
    subjectId: null,
    priority: PriorityLevel.REVIEW,
    date: "2026-10-21",
    reason: null,
  } as unknown as Parameters<typeof mapStudyPlanTaskDataConnectToPage>[0]);
  assert.equal(reviewTask.topicId, null);
  assert.equal(reviewTask.subjectId, null);
  assert.equal(reviewTask.priority, "REVIEW");
  assert.equal(reviewTask.date, "2026-10-21");
  assert.equal(reviewTask.reason, null);

  // 2. Study plan mapping test
  const rawPlan = {
    id: planId,
    userId: "test-user-id",
    version: 2,
    summary: "2-week revision plan",
    isActive: true,
    createdAt: "2026-10-15T10:00:00.000Z",
    updatedAt: "2026-10-15T10:00:00.000Z",
    tasks: [rawTask as unknown as Parameters<typeof mapStudyPlanTaskDataConnectToPage>[0]],
  } as unknown as DataConnectStudyPlan;

  const mappedPlan = mapStudyPlanDataConnectToPage(rawPlan);
  assert.equal(mappedPlan.id, toApiUuid(planId));
  assert.equal(mappedPlan.version, 2);
  assert.equal(mappedPlan.summary, "2-week revision plan");
  assert.equal(mappedPlan.createdAt, "2026-10-15T10:00:00.000Z");
  assert.equal(mappedPlan.tasks.length, 1);
  assert.equal(mappedPlan.tasks[0]?.id, toApiUuid(taskId));
  assert.equal(mappedPlan.tasks[0]?.date, "2026-10-20");

  // 3. Subject with nested topics mapping test
  const rawSubject = {
    id: subjectId,
    userId: "test-user-id",
    name: "Mathematics",
    examDate: "2026-11-01T00:00:00.000Z",
    createdAt: "2026-10-15T10:00:00.000Z",
    updatedAt: "2026-10-15T10:00:00.000Z",
    topics: [
      {
        id: topicId,
        subjectId,
        name: "Calculus",
        confidence: 3,
        status: TopicStatus.PENDING,
        reviewStage: 0,
        createdAt: "2026-10-15T10:00:00.000Z",
        updatedAt: "2026-10-15T10:00:00.000Z",
      },
    ],
  } as unknown as DataConnectSubject;

  const mappedSubject = mapSubjectDataConnectToPage(rawSubject);
  assert.equal(mappedSubject.id, toApiUuid(subjectId));
  assert.equal(mappedSubject.name, "Mathematics");
  assert.equal(mappedSubject.examDate, "2026-11-01T00:00:00.000Z");
  assert.equal(mappedSubject.topics.length, 1);
  assert.equal(mappedSubject.topics[0]?.id, toApiUuid(topicId));
  assert.equal(mappedSubject.topics[0]?.name, "Calculus");
  assert.equal(mappedSubject.topics[0]?.confidence, 3);
  assert.equal(mappedSubject.topics[0]?.status, TopicStatus.PENDING);

  console.log("PASS: Plan page default-off gate, backend resolver, and Prisma-compatible UI data mapping.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
