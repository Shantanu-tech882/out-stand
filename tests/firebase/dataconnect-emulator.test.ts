import assert from "node:assert/strict";
import {
  deleteApp as deleteClientApp,
  initializeApp as initializeClientApp,
} from 'firebase/app';
import {
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  getAuth as getClientAuth,
} from 'firebase/auth';
import { getFirebaseDataConnectContext } from '../../lib/firebase/data-connect';
import { getFirebaseQuizzesForApi } from "../../lib/firebase/quiz-data";
import {
  createFirebaseFlashcardDeckForApi,
  createFirebaseFlashcardForApi,
  deleteFirebaseFlashcardDeckForApi,
  deleteFirebaseFlashcardForApi,
  getFirebaseFlashcardDeckForApi,
  getFirebaseFlashcardDecksForApi,
  updateFirebaseFlashcardDeckForApi,
  updateFirebaseFlashcardForApi,
} from "../../lib/firebase/flashcard-data";
import {
  createFirebaseStudyPlanForApi,
  createFirebaseStudyTaskForApi,
  deleteFirebaseStudyTaskForApi,
  getFirebaseTasksForApi,
} from "../../lib/firebase/task-data";
import { getFirebasePlanPageData } from "../../lib/firebase/plan-data";
import {
  getFirebaseStudyPreferenceForApi,
  updateFirebaseStudyPreferenceForApi,
} from "../../lib/firebase/schedule-data";
import {
  getFirebaseReviewsForApi,
  updateFirebaseReviewTopicForApi,
  type ReviewTopicApiRecord,
} from "../../lib/firebase/review-data";
import {
  createFirebaseAchievementForApi,
  createFirebaseGamificationProfileForApi,
  deleteFirebaseAchievementForApi,
  deleteFirebaseGamificationProfileForApi,
  updateFirebaseGamificationProfileForApi,
} from "../../lib/firebase/gamification-data";
import {
  createFirebaseSubjectForApi,
  deleteFirebaseSubjectForApi,
  getFirebaseSubjectsForApi,
  toApiUuid,
  updateFirebaseSubjectForApi,
} from "../../lib/firebase/subject-data";
import {
  createFirebaseTopicForApi,
  deleteFirebaseTopicForApi,
  updateFirebaseTopicForApi,
} from "../../lib/firebase/topic-data";
import {
  createFirebaseNoteForApi,
  deleteFirebaseNoteForApi,
  getFirebaseNoteForApi,
  getFirebaseNotesForApi,
  updateFirebaseNoteForApi,
} from "../../lib/firebase/note-data";
import { randomUUID } from "node:crypto";
import { deleteApp as deleteAdminApp, initializeApp } from "firebase-admin/app";
import { getDataConnect } from "firebase-admin/data-connect";
import {
  adminCreateUserAchievement,
  adminUpdateUserGamificationProfile,
  connectorConfig,
  createMyFlashcard,
  createMyFlashcardDeck,
  createMyNote,
  createMyProfile,
  createMyQuiz,
  createMyQuizQuestion,
  createMyStudyPlan,
  createMyStudyTask,
  createMyStudyPreference,
  deleteMyNote,
  deleteMyFlashcard,
  deleteMyFlashcardDeck,
  deleteMyQuiz,
  deleteMyQuizQuestion,
  getMyNotes,
  getMyNotesForSubject,
  getMyActiveStudyPlanTasks,  getMyAchievements,
  getAvailableAiModels,
  getMyAiUsageLogs,
  getMyCreditReservations,
  getMyFlashcardDecks,
  getMyGamificationProfile,
  getMyPayments,
  getMyQuizzes,
  getMySubscription,
  getMyStudyPlans,
  getMyStudyPreference,
  recordMyQuizAttempt,
  PreferredStudyPeriod,
  PriorityLevel,
  createMySubject,
  createMyTopic,
  deleteMySubject,
  deleteMyTopic,
  deleteMyStudyPlan,
  deleteMyStudyTask,
  getMyProfile,
  getMySubjectTopics,
  getMySubjects,
  TopicStatus,
  updateMyFlashcard,
  updateMyFlashcardDeck,
  updateMyNote,
  updateMyProfile,
  updateMyQuiz,
  updateMyQuizQuestion,
  updateMyStudyPlan,
  updateMyStudyPreference,
  updateMyStudyTask,
  updateMySubject,
  updateMyTopic,
} from "../../dataconnect-generated/admin";

async function main(): Promise<void> {
  const emulatorHost = process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9099';
  process.env.FIREBASE_AUTH_EMULATOR_HOST = emulatorHost;
  const projectId = 'demo-smartstudy';
  if (!process.env.DATA_CONNECT_EMULATOR_HOST) {
    throw new Error("Run this test through the local SQL Connect emulator only.");
  }

  process.env.FIREBASE_PROJECT_ID = projectId;
  process.env.FIREBASE_CLIENT_EMAIL = 'emulator@example.test';
  process.env.FIREBASE_PRIVATE_KEY = 'emulator-only-placeholder';

  const clientApp = initializeClientApp(
    { apiKey: 'demo-api-key', authDomain: 'localhost', projectId, appId: 'demo-app-id' },
    'dataconnect-auth-client-' + randomUUID()
  );
  const clientAuth = getClientAuth(clientApp);
  connectAuthEmulator(clientAuth, `http://${emulatorHost}`, { disableWarnings: true });
  const app = initializeApp(
    { projectId: "demo-smartstudy" },
    "dataconnect-emulator-test-" + randomUUID()
  );
  const dataConnect = getDataConnect(connectorConfig, app);
  const firebaseAccount = await createUserWithEmailAndPassword(
    clientAuth,
    `context-${randomUUID()}@example.test`,
    'Safe-Test-Password-123!'
  );
  const idToken = await firebaseAccount.user.getIdToken();
  const context = await getFirebaseDataConnectContext(
    new Request('http://localhost', { headers: { authorization: `Bearer ${idToken}` } })
  );
  assert.ok(context, 'A verified Firebase bearer token must create a Data Connect context.');
  const userId = context.user.id;
  const userOptions = context.userOptions;
  assert.equal(userId, firebaseAccount.user.uid);
  assert.equal(context.userOptions.impersonate?.authClaims?.sub, firebaseAccount.user.uid);
  assert.deepEqual((await getMySubjects(context.dataConnect, context.userOptions)).data.subjects, []);
  assert.equal(
    await getFirebaseDataConnectContext(
      new Request('http://localhost', { headers: { authorization: 'Bearer invalid-token' } })
    ),
    null,
    'Invalid Firebase tokens must not receive a Data Connect context.'
  );

  const otherFirebaseAccount = await createUserWithEmailAndPassword(
    clientAuth,
    `second-context-${randomUUID()}@example.test`,
    'Safe-Test-Password-123!'
  );
  const otherIdToken = await otherFirebaseAccount.user.getIdToken();
  const secondDataConnectContext = await getFirebaseDataConnectContext(
    new Request('http://localhost', { headers: { authorization: `Bearer ${otherIdToken}` } })
  );
  assert.ok(secondDataConnectContext, 'A second verified Firebase user must create a Data Connect context.');
  const otherUserId = secondDataConnectContext.user.id;
  const otherUserOptions = secondDataConnectContext.userOptions;
  assert.notEqual(otherUserId, userId, 'The two emulator accounts must have distinct UIDs.');
  for (const options of [userOptions, otherUserOptions]) {
    const variables = { limit: 5, offset: 0 };
    assert.deepEqual((await getMyQuizzes(dataConnect, variables, options)).data.quizzes, []);
    assert.deepEqual((await getMyFlashcardDecks(dataConnect, variables, options)).data.flashcardDecks, []);
    assert.deepEqual((await getMyGamificationProfile(dataConnect, options)).data.gamificationProfiles, []);
    assert.deepEqual((await getMyAchievements(dataConnect, variables, options)).data.userAchievements, []);
    assert.deepEqual((await getMyCreditReservations(dataConnect, variables, options)).data.aICreditReservations, []);
    assert.deepEqual((await getMySubscription(dataConnect, options)).data.userSubscriptions, []);
    assert.deepEqual((await getMyAiUsageLogs(dataConnect, variables, options)).data.aIUsageLogs, []);
    assert.deepEqual((await getMyPayments(dataConnect, variables, options)).data.payments, []);
    assert.deepEqual((await getAvailableAiModels(dataConnect, options)).data.aIModelRegistries, []);
  }

  const created = await createMyProfile(
    dataConnect,
    { userId, name: "Local Test", university: "Emulator" },
    userOptions
  );
  assert.ok(created.data.profile_insert.id);
  assert.match(
    created.data.profile_insert.id,
    /^[0-9a-f]{32}$/i
  );

  const ownProfile = await getMyProfile(dataConnect, { userId }, userOptions);
  assert.equal(ownProfile.data.profiles.length, 1);
  assert.equal(ownProfile.data.profiles[0]?.name, "Local Test");
  const secondProfile = await createMyProfile(
    dataConnect,
    { userId: otherUserId, name: "Second User", university: "Emulator" },
    otherUserOptions
  );
  assert.ok(secondProfile.data.profile_insert.id);
  assert.equal((await getMyProfile(dataConnect, { userId: otherUserId }, otherUserOptions)).data.profiles[0]?.name, "Second User");
  await updateMyProfile(
    dataConnect,
    { name: "Local Test Updated", university: "Emulator", onboardingCompleted: true },
    userOptions
  );
  assert.equal((await getMyProfile(dataConnect, { userId }, userOptions)).data.profiles[0]?.onboardingCompleted, true);
  assert.equal((await getMyProfile(dataConnect, { userId: otherUserId }, otherUserOptions)).data.profiles[0]?.name, "Second User");
  await assert.rejects(
    getMyProfile(dataConnect, { userId: otherUserId }, userOptions),
    (error: unknown) => typeof error === "object" && error !== null &&
      "code" in error && error.code === "data-connect/permission-denied"
  );

  await assert.rejects(
    getMyProfile(dataConnect, { userId: "other-" + randomUUID() }, userOptions),
    (error: unknown) =>
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "data-connect/permission-denied"
  );

  const createdSubject = await createMySubject(
    dataConnect,
    { name: "Algebra", examDate: "2027-06-01T00:00:00.000Z" },
    userOptions
  );
  const subjectId = createdSubject.data.subject_insert.id;
  assert.match(subjectId, /^[0-9a-f]{32}$/i);

  const ownSubjects = await getMySubjects(dataConnect, userOptions);
  assert.equal(ownSubjects.data.subjects.length, 1);
  assert.equal(ownSubjects.data.subjects[0]?.userId, userId);
  assert.equal(ownSubjects.data.subjects[0]?.topics.length, 0);
  const otherSubjects = await getMySubjects(dataConnect, otherUserOptions);
  assert.equal(otherSubjects.data.subjects.length, 0);

  const createdTopic = await createMyTopic(
    dataConnect,
    { subjectId, name: "Linear equations", confidence: 2, status: TopicStatus.WEAK },
    userOptions
  );
  const topicId = createdTopic.data.topic_insert.id;
  assert.match(topicId, /^[0-9a-f]{32}$/i);

  const ownTopics = await getMySubjectTopics(dataConnect, { subjectId }, userOptions);
  assert.equal(ownTopics.data.subjects[0]?.topics.length, 1);
  assert.equal(ownTopics.data.subjects[0]?.topics[0]?.status, TopicStatus.WEAK);
  const otherTopics = await getMySubjectTopics(dataConnect, { subjectId }, otherUserOptions);
  assert.equal(otherTopics.data.subjects.length, 0);

  const createdPreference = await createMyStudyPreference(
    dataConnect,
    { weekdayMinutes: 75, weekendMinutes: 135, preferredPeriod: PreferredStudyPeriod.MORNING },
    userOptions
  );
  assert.ok(createdPreference.data.studyPreference_insert.id);
  const ownPreference = await getMyStudyPreference(dataConnect, userOptions);
  assert.equal(ownPreference.data.studyPreferences[0]?.weekdayMinutes, 75);
  assert.equal((await getMyStudyPreference(dataConnect, otherUserOptions)).data.studyPreferences.length, 0);
  const foreignPreferenceUpdate = await updateMyStudyPreference(
    dataConnect,
    { weekdayMinutes: 15, weekendMinutes: 30, preferredPeriod: PreferredStudyPeriod.NIGHT },
    otherUserOptions
  );
  assert.equal(foreignPreferenceUpdate.data.studyPreference_update, null);
  await updateMyStudyPreference(
    dataConnect,
    { weekdayMinutes: 90, weekendMinutes: 150, preferredPeriod: PreferredStudyPeriod.EVENING },
    userOptions
  );
  const updatedPreference = await getMyStudyPreference(dataConnect, userOptions);
  assert.equal(updatedPreference.data.studyPreferences[0]?.weekdayMinutes, 90);
  assert.equal(updatedPreference.data.studyPreferences[0]?.preferredPeriod, PreferredStudyPeriod.EVENING);

  const createdNote = await createMyNote(
    dataConnect,
    { subjectId, topicId, title: "Algebra notes", content: "Linear equations", },
    userOptions
  );
  const noteId = createdNote.data.note_insert.id;
  assert.match(noteId, /^[0-9a-f]{32}$/i);
  assert.equal((await getMyNotes(dataConnect, userOptions)).data.notes[0]?.title, "Algebra notes");
  assert.equal((await getMyNotesForSubject(dataConnect, { subjectId }, userOptions)).data.notes.length, 1);
  assert.equal((await getMyNotes(dataConnect, otherUserOptions)).data.notes.length, 0);
  assert.equal((await getMyNotesForSubject(dataConnect, { subjectId }, otherUserOptions)).data.notes.length, 0);
  const foreignNoteUpdate = await updateMyNote(
    dataConnect,
    { id: noteId, subjectId, topicId, title: "Foreign edit", content: "Denied", summary: null, keyConcepts: null },
    otherUserOptions
  );
  assert.equal(foreignNoteUpdate.data.note_update, null);
  const foreignNoteDelete = await deleteMyNote(dataConnect, { id: noteId }, otherUserOptions);
  assert.equal(foreignNoteDelete.data.note_delete, null);
  await updateMyNote(
    dataConnect,
    { id: noteId, subjectId, topicId, title: "Algebra notes revised", content: "Updated", summary: "Linear algebra basics", keyConcepts: "Equations" },
    userOptions
  );
  const updatedNotes = await getMyNotes(dataConnect, userOptions);
  assert.equal(updatedNotes.data.notes[0]?.summary, "Linear algebra basics");
  const adapterNote = await createFirebaseNoteForApi(context, {
    title: "Adapter note",
    content: "Adapter content",
    subjectId: null,
    topicId: null,
  });
  assert.match(adapterNote.id, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
  assert.equal(adapterNote.userId, context.user.id);
  assert.equal(adapterNote.subjectId, null);
  assert.equal((await getFirebaseNotesForApi(context)).some((note) => note.id === adapterNote.id), true);
  assert.equal((await getFirebaseNoteForApi(context, adapterNote.id))?.content, "Adapter content");
  const adapterNoteUpdated = await updateFirebaseNoteForApi(
    context,
    adapterNote.id,
    { title: "Adapter note revised", summary: "Summary" }
  );
  assert.equal(adapterNoteUpdated?.title, "Adapter note revised");
  assert.equal(adapterNoteUpdated?.summary, "Summary");
  const otherNoteContext = {
    ...context,
    userOptions: otherUserOptions,
    user: {
      id: otherUserId,
      email: otherUserId + "@example.test",
      emailVerified: true,
    },
  };
  assert.equal(await updateFirebaseNoteForApi(otherNoteContext, adapterNote.id, { title: "Foreign" }), null);
  assert.equal(await deleteFirebaseNoteForApi(otherNoteContext, adapterNote.id), false);
  assert.equal(await deleteFirebaseNoteForApi(context, adapterNote.id), true);
  const ownPlans = await getMyStudyPlans(dataConnect, { limit: 10, offset: 0 }, userOptions);
  assert.deepEqual(ownPlans.data.studyPlans, []);
  const otherPlans = await getMyStudyPlans(dataConnect, { limit: 10, offset: 0 }, otherUserOptions);
  assert.deepEqual(otherPlans.data.studyPlans, []);
  const dayTasks = await getMyActiveStudyPlanTasks(
    dataConnect,
    { startDate: "2027-06-01T00:00:00.000Z", endDate: "2027-06-01T23:59:59.999Z" },
    userOptions
  );
  assert.deepEqual(dayTasks.data.studyPlans, []);
  const otherDayTasks = await getMyActiveStudyPlanTasks(
    dataConnect,
    { startDate: "2027-06-01T00:00:00.000Z", endDate: "2027-06-01T23:59:59.999Z" },
    otherUserOptions
  );
  assert.deepEqual(otherDayTasks.data.studyPlans, []);

  const assertOwnerDenied = (expectedMessage: string) => (error: unknown) => {
    if (typeof error !== "object" || error === null) return false;
    if ("code" in error && error.code === "data-connect/permission-denied") return true;
    return "message" in error && String(error.message).includes(expectedMessage);
  };
  const gamificationValues = {
    xp: 10,
    level: 2,
    streakDays: 1,
    lastStudyDate: "2027-06-01T00:00:00.000Z",
  };
  await createFirebaseGamificationProfileForApi(context, gamificationValues);
  await createFirebaseGamificationProfileForApi(secondDataConnectContext, {
    xp: 20,
    level: 3,
    streakDays: 2,
    lastStudyDate: "2027-06-02T00:00:00.000Z",
  });
  const firstGamification = (await getMyGamificationProfile(dataConnect, userOptions))
    .data.gamificationProfiles;
  const secondGamification = (await getMyGamificationProfile(dataConnect, otherUserOptions))
    .data.gamificationProfiles;
  assert.equal(firstGamification.length, 1);
  assert.equal(firstGamification[0]?.userId, userId);
  assert.equal(firstGamification[0]?.xp, 10);
  assert.equal(secondGamification.length, 1);
  assert.equal(secondGamification[0]?.userId, otherUserId);
  assert.equal(secondGamification[0]?.xp, 20);

  await updateFirebaseGamificationProfileForApi(context, {
    xp: 15,
    level: 2,
    streakDays: 2,
    lastStudyDate: "2027-06-03T00:00:00.000Z",
  });
  await assert.rejects(
    adminUpdateUserGamificationProfile(
      dataConnect,
      {
        userId: otherUserId,
        xp: 999,
        level: 99,
        streakDays: 99,
        lastStudyDate: null,
      },
      userOptions
    ),
    (error: unknown) => typeof error === "object" && error !== null &&
      "code" in error && error.code === "data-connect/permission-denied"
  );
  await createFirebaseAchievementForApi(context, "first-user-achievement");
  await createFirebaseAchievementForApi(secondDataConnectContext, "second-user-achievement");
  assert.deepEqual(
    (await getMyAchievements(dataConnect, { limit: 10, offset: 0 }, userOptions))
      .data.userAchievements.map((item) => item.achievementKey),
    ["first-user-achievement"]
  );
  assert.deepEqual(
    (await getMyAchievements(dataConnect, { limit: 10, offset: 0 }, otherUserOptions))
      .data.userAchievements.map((item) => item.achievementKey),
    ["second-user-achievement"]
  );
  await deleteFirebaseAchievementForApi(secondDataConnectContext, "first-user-achievement");
  assert.deepEqual(
    (await getMyAchievements(dataConnect, { limit: 10, offset: 0 }, userOptions))
      .data.userAchievements.map((item) => item.achievementKey),
    ["first-user-achievement"]
  );
  await deleteFirebaseAchievementForApi(context, "first-user-achievement");
  await deleteFirebaseGamificationProfileForApi(context);
  assert.deepEqual((await getMyGamificationProfile(dataConnect, userOptions)).data.gamificationProfiles, []);
  assert.equal(
    (await getMyGamificationProfile(dataConnect, otherUserOptions)).data.gamificationProfiles[0]?.xp,
    20
  );
  assert.deepEqual(
    (await getMyAchievements(dataConnect, { limit: 10, offset: 0 }, otherUserOptions))
      .data.userAchievements.map((item) => item.achievementKey),
    ["second-user-achievement"]
  );
  const createdPlan = await createMyStudyPlan(
    dataConnect,
    { version: 1, summary: "First user's study plan" },
    userOptions
  );
  const planId = createdPlan.data.studyPlan_insert.id;
  const secondPlan = await createMyStudyPlan(
    dataConnect,
    { version: 1, summary: "Second user's study plan" },
    otherUserOptions
  );
  const secondPlanId = secondPlan.data.studyPlan_insert.id;
  const taskValues = {
    subjectId: null,
    topicId: null,
    title: "Study chapter",
    subjectName: "Algebra",
    date: "2027-06-01T09:00:00.000Z",
    durationMinutes: 30,
    actualMinutes: 0,
    priority: PriorityLevel.MEDIUM,
    taskType: "STUDY",
    reason: null,
    completed: false,
    completedAt: null,
  } as const;
  const createdTask = await createMyStudyTask(
    dataConnect,
    { ...taskValues, planId },
    userOptions
  );
  const taskId = createdTask.data.studyTask_insert.id;
  const secondTask = await createMyStudyTask(
    dataConnect,
    { ...taskValues, planId: secondPlanId, title: "Second user's task" },
    otherUserOptions
  );
  const secondTaskId = secondTask.data.studyTask_insert.id;

  const userPlansWithRecords = await getMyStudyPlans(
    dataConnect,
    { limit: 10, offset: 0 },
    userOptions
  );
  const secondUserPlansWithRecords = await getMyStudyPlans(
    dataConnect,
    { limit: 10, offset: 0 },
    otherUserOptions
  );
  assert.equal(userPlansWithRecords.data.studyPlans.length, 1);
  assert.equal(userPlansWithRecords.data.studyPlans[0]?.userId, userId);
  assert.equal(userPlansWithRecords.data.studyPlans[0]?.tasks[0]?.id, taskId);
  assert.equal(secondUserPlansWithRecords.data.studyPlans.length, 1);
  assert.equal(secondUserPlansWithRecords.data.studyPlans[0]?.userId, otherUserId);
  assert.equal(secondUserPlansWithRecords.data.studyPlans[0]?.tasks[0]?.id, secondTaskId);

  await assert.rejects(
    createMyStudyTask(dataConnect, { ...taskValues, planId }, otherUserOptions),
    assertOwnerDenied("Study plan not found")
  );
  await assert.rejects(
    updateMyStudyTask(dataConnect, { ...taskValues, id: taskId, title: "Foreign edit" }, otherUserOptions),
    assertOwnerDenied("Study task not found")
  );
  await assert.rejects(
    deleteMyStudyTask(dataConnect, { id: taskId }, otherUserOptions),
    assertOwnerDenied("Study task not found")
  );
  assert.equal(
    (await updateMyStudyPlan(dataConnect, { id: planId, summary: "Foreign edit" }, otherUserOptions))
      .data.studyPlan_update,
    null
  );
  assert.equal(
    (await deleteMyStudyPlan(dataConnect, { id: planId }, otherUserOptions))
      .data.studyPlan_delete,
    null
  );
  await updateMyStudyPlan(dataConnect, { id: planId, summary: "Owner edit" }, userOptions);
  await updateMyStudyTask(
    dataConnect,
    { ...taskValues, id: taskId, title: "Owner edit", completed: true, actualMinutes: 25 },
    userOptions
  );
  const updatedOwnerPlan = (await getMyStudyPlans(
    dataConnect,
    { limit: 10, offset: 0 },
    userOptions
  )).data.studyPlans[0];
  const unchangedSecondPlan = (await getMyStudyPlans(
    dataConnect,
    { limit: 10, offset: 0 },
    otherUserOptions
  )).data.studyPlans[0];
  assert.equal(updatedOwnerPlan?.summary, "Owner edit");
  assert.equal(updatedOwnerPlan?.tasks[0]?.title, "Owner edit");
  assert.equal(updatedOwnerPlan?.tasks[0]?.completed, true);
  assert.equal(unchangedSecondPlan?.summary, "Second user's study plan");
  assert.equal(unchangedSecondPlan?.tasks[0]?.title, "Second user's task");

  // Stage 2d: Study Tasks adapter populated isolation & mutation outcomes
  const user1TasksResponse = await getFirebaseTasksForApi(context, new Date("2027-06-01T12:00:00.000Z"));
  assert.equal(user1TasksResponse.plan?.id, toApiUuid(planId));
  assert.equal(user1TasksResponse.plan?.summary, "Owner edit");
  assert.equal(user1TasksResponse.tasks.length, 1);
  assert.equal(user1TasksResponse.tasks[0]?.id, toApiUuid(taskId));
  assert.equal(user1TasksResponse.tasks[0]?.title, "Owner edit");
  assert.equal(user1TasksResponse.tasks[0]?.completed, true);

  // User 2 reads tasks for the same date -> sees only User 2's tasks and plan (cross-user isolation)
  const user2TasksResponse = await getFirebaseTasksForApi(otherNoteContext, new Date("2027-06-01T12:00:00.000Z"));
  assert.equal(user2TasksResponse.plan?.id, toApiUuid(secondPlanId));
  assert.equal(user2TasksResponse.plan?.summary, "Second user's study plan");
  assert.equal(user2TasksResponse.tasks.length, 1);
  assert.equal(user2TasksResponse.tasks[0]?.id, toApiUuid(secondTaskId));
  assert.equal(user2TasksResponse.tasks[0]?.title, "Second user's task");

  // User 2 cannot create a study task under User 1's plan
  const foreignTaskAttempt = await createFirebaseStudyTaskForApi(otherNoteContext, {
    planId: toApiUuid(planId),
    title: "Unauthorized Task",
    subjectName: "Math",
    date: "2027-06-01T10:00:00.000Z",
    durationMinutes: 30,
  });
  assert.equal(foreignTaskAttempt, null, "User 2 must be denied creating task on User 1's plan");

  // User 2 cannot delete User 1's task
  const foreignDeleteSuccess = await deleteFirebaseStudyTaskForApi(otherNoteContext, toApiUuid(taskId));
  assert.equal(foreignDeleteSuccess, false, "User 2 cannot delete User 1's task");

  // Stage 2f: Plan Page read branch with populated isolation
  const user1PlanPageData = await getFirebasePlanPageData(context);
  assert.equal(user1PlanPageData.activePlan?.id, toApiUuid(planId));
  assert.equal(user1PlanPageData.activePlan?.summary, "Owner edit");
  assert.equal(user1PlanPageData.activePlan?.tasks.length, 1);
  assert.equal(user1PlanPageData.activePlan?.tasks[0]?.id, toApiUuid(taskId));
  assert.equal(user1PlanPageData.activePlan?.tasks[0]?.priority, "MEDIUM");
  assert.equal(user1PlanPageData.activePlan?.tasks[0]?.date, "2027-06-01");
  assert.equal(user1PlanPageData.weekdayMinutes, 90);
  assert.equal(user1PlanPageData.weekendMinutes, 150);
  assert.equal(user1PlanPageData.subjects.some((s) => s.id === toApiUuid(subjectId)), true);

  const user2PlanPageData = await getFirebasePlanPageData(otherNoteContext);
  assert.equal(user2PlanPageData.activePlan?.id, toApiUuid(secondPlanId));
  assert.equal(user2PlanPageData.activePlan?.summary, "Second user's study plan");
  assert.equal(user2PlanPageData.activePlan?.tasks.length, 1);
  assert.equal(user2PlanPageData.activePlan?.tasks[0]?.id, toApiUuid(secondTaskId));
  assert.equal(user2PlanPageData.weekdayMinutes, 60);
  assert.equal(user2PlanPageData.weekendMinutes, 120);
  assert.equal(user2PlanPageData.subjects.some((s) => s.id === toApiUuid(subjectId)), false);

  // User 1 deletes their task via adapter
  const ownDeleteSuccess = await deleteFirebaseStudyTaskForApi(context, toApiUuid(taskId));
  assert.equal(ownDeleteSuccess, true, "User 1 can delete their task via adapter");

  // Post-deletion: User 1 now has 0 tasks for that day
  const postDeleteTasks = await getFirebaseTasksForApi(context, new Date("2027-06-01T12:00:00.000Z"));
  assert.equal(postDeleteTasks.tasks.length, 0);
  assert.equal(postDeleteTasks.plan?.id, toApiUuid(planId));

  // User 2 deletes their task via adapter
  const secondDeleteSuccess = await deleteFirebaseStudyTaskForApi(otherNoteContext, toApiUuid(secondTaskId));
  assert.equal(secondDeleteSuccess, true, "User 2 can delete their task via adapter");

  assert.ok((await deleteMyStudyPlan(dataConnect, { id: planId }, userOptions)).data.studyPlan_delete);
  assert.ok((await deleteMyStudyPlan(dataConnect, { id: secondPlanId }, otherUserOptions)).data.studyPlan_delete);

  // Stage 2f: Plan Page read branch empty state after deletion
  const postDeletePlanPageData = await getFirebasePlanPageData(context);
  assert.equal(postDeletePlanPageData.activePlan, null);

  // Stage 2g: Schedule preferences adapter isolation and upsert parity
  const user1Pref = await getFirebaseStudyPreferenceForApi(context);
  assert.equal(user1Pref?.weekdayMinutes, 90);
  assert.equal(user1Pref?.weekendMinutes, 150);
  assert.equal(user1Pref?.preferredPeriod, "EVENING");

  // User 2 has no preference row yet -> returns null (API will substitute DEFAULT_STUDY_PREFERENCE)
  const user2PrefBefore = await getFirebaseStudyPreferenceForApi(otherNoteContext);
  assert.equal(user2PrefBefore, null);

  // User 2 upserts preferences via adapter (no row existed -> calls createMyStudyPreference)
  const user2PrefUpdated = await updateFirebaseStudyPreferenceForApi(otherNoteContext, {
    weekdayMinutes: 45,
    weekendMinutes: 90,
    preferredPeriod: PreferredStudyPeriod.MORNING,
  });
  assert.equal(user2PrefUpdated.weekdayMinutes, 45);
  assert.equal(user2PrefUpdated.weekendMinutes, 90);
  assert.equal(user2PrefUpdated.preferredPeriod, "MORNING");

  // User 1's preferences remain completely isolated and unchanged
  const user1PrefAfter = await getFirebaseStudyPreferenceForApi(context);
  assert.equal(user1PrefAfter?.weekdayMinutes, 90);
  assert.equal(user1PrefAfter?.weekendMinutes, 150);

  // User 1 updates existing preferences via adapter (row exists -> calls updateMyStudyPreference)
  const user1PrefUpdated = await updateFirebaseStudyPreferenceForApi(context, {
    weekdayMinutes: 100,
    weekendMinutes: 160,
    preferredPeriod: PreferredStudyPeriod.NIGHT,
  });
  assert.equal(user1PrefUpdated.weekdayMinutes, 100);
  assert.equal(user1PrefUpdated.weekendMinutes, 160);
  assert.equal(user1PrefUpdated.preferredPeriod, "NIGHT");

  // User 2's preferences remain unchanged
  const user2PrefFinal = await getFirebaseStudyPreferenceForApi(otherNoteContext);
  assert.equal(user2PrefFinal?.weekdayMinutes, 45);
  assert.equal(user2PrefFinal?.weekendMinutes, 90);
  const quizInput = {
    subjectId,
    topicId,
    noteId,
    title: "First user's quiz",
    difficulty: "MEDIUM",
  };
  const firstQuiz = await createMyQuiz(dataConnect, quizInput, userOptions);
  const firstQuizId = firstQuiz.data.quiz_insert.id;
  const secondQuiz = await createMyQuiz(
    dataConnect,
    { subjectId: null, topicId: null, noteId: null, title: "Second user's quiz", difficulty: "EASY" },
    otherUserOptions
  );
  const secondQuizId = secondQuiz.data.quiz_insert.id;
  const questionInput = {
    question: "What is 2 + 2?",
    type: "MCQ",
    options: '["3","4"]',
    answer: "4",
    explanation: "Addition",
  };
  const firstQuestion = await createMyQuizQuestion(
    dataConnect,
    { quizId: firstQuizId, ...questionInput },
    userOptions
  );
  const firstQuestionId = firstQuestion.data.quizQuestion_insert.id;
  const secondQuestion = await createMyQuizQuestion(
    dataConnect,
    { quizId: secondQuizId, ...questionInput, question: "What is 3 + 3?" },
    otherUserOptions
  );
  const secondQuestionId = secondQuestion.data.quizQuestion_insert.id;
  const firstAttempt = await recordMyQuizAttempt(
    dataConnect,
    { quizId: firstQuizId, score: 1, totalQuestions: 1 },
    userOptions
  );
  assert.ok(firstAttempt.data.quizAttempt_insert.id);
  const secondAttempt = await recordMyQuizAttempt(
    dataConnect,
    { quizId: secondQuizId, score: 0, totalQuestions: 1 },
    otherUserOptions
  );
  assert.ok(secondAttempt.data.quizAttempt_insert.id);

  const firstUserQuizzes = (await getMyQuizzes(
    dataConnect,
    { limit: 10, offset: 0 },
    userOptions
  )).data.quizzes;
  const secondUserQuizzes = (await getMyQuizzes(
    dataConnect,
    { limit: 10, offset: 0 },
    otherUserOptions
  )).data.quizzes;
  assert.equal(firstUserQuizzes.length, 1);
  assert.equal(firstUserQuizzes[0]?.userId, userId);
  assert.equal(firstUserQuizzes[0]?.questions[0]?.id, firstQuestionId);
  assert.equal(firstUserQuizzes[0]?.attempts[0]?.userId, userId);
  assert.equal(secondUserQuizzes.length, 1);
  assert.equal(secondUserQuizzes[0]?.userId, otherUserId);
  assert.equal(secondUserQuizzes[0]?.questions[0]?.id, secondQuestionId);
  assert.equal(secondUserQuizzes[0]?.attempts[0]?.userId, otherUserId);

  const firstQuizApiRows = await getFirebaseQuizzesForApi(context);
  const secondQuizApiRows = await getFirebaseQuizzesForApi({
    ...context,
    userOptions: otherUserOptions,
  });
  assert.equal(firstQuizApiRows.length, 1);
  assert.equal(firstQuizApiRows[0]?.id, firstQuizId.replace(
    /^(.{8})(.{4})(.{4})(.{4})(.{12})$/,
    "$1-$2-$3-$4-$5"
  ));
  assert.equal(firstQuizApiRows[0]?.questions[0]?.id, firstQuestionId.replace(
    /^(.{8})(.{4})(.{4})(.{4})(.{12})$/,
    "$1-$2-$3-$4-$5"
  ));
  assert.equal(firstQuizApiRows[0]?.attempts[0]?.userId, userId);
  assert.equal(secondQuizApiRows.length, 1);
  assert.equal(secondQuizApiRows[0]?.userId, otherUserId);
  assert.equal(secondQuizApiRows[0]?.attempts[0]?.userId, otherUserId);

  await assert.rejects(
    createMyQuiz(
      dataConnect,
      { ...quizInput, title: "Cross-linked quiz" },
      otherUserOptions
    ),
    assertOwnerDenied("Subject not found")
  );
  await assert.rejects(
    createMyQuizQuestion(dataConnect, { quizId: firstQuizId, ...questionInput }, otherUserOptions),
    assertOwnerDenied("Quiz not found")
  );
  await assert.rejects(
    updateMyQuizQuestion(
      dataConnect,
      { id: firstQuestionId, ...questionInput, question: "Foreign edit" },
      otherUserOptions
    ),
    assertOwnerDenied("Quiz question not found")
  );
  await assert.rejects(
    deleteMyQuizQuestion(dataConnect, { id: firstQuestionId }, otherUserOptions),
    assertOwnerDenied("Quiz question not found")
  );
  await assert.rejects(
    recordMyQuizAttempt(dataConnect, { quizId: firstQuizId, score: 0, totalQuestions: 1 }, otherUserOptions),
    assertOwnerDenied("Quiz not found")
  );
  await assert.rejects(
    updateMyQuiz(
      dataConnect,
      { id: secondQuizId, subjectId, topicId, noteId, title: "Cross-linked edit", difficulty: "HARD" },
      otherUserOptions
    ),
    assertOwnerDenied("Subject not found")
  );
  assert.equal(
    (await updateMyQuiz(
      dataConnect,
      { id: firstQuizId, subjectId: null, topicId: null, noteId: null, title: "Foreign edit", difficulty: "HARD" },
      otherUserOptions
    )).data.quiz_update,
    null
  );
  assert.equal(
    (await deleteMyQuiz(dataConnect, { id: firstQuizId }, otherUserOptions)).data.quiz_delete,
    null
  );

  await updateMyQuiz(
    dataConnect,
    { id: firstQuizId, subjectId, topicId, noteId, title: "Owner's revised quiz", difficulty: "HARD" },
    userOptions
  );
  await updateMyQuizQuestion(
    dataConnect,
    { id: firstQuestionId, ...questionInput, question: "Owner's revised question" },
    userOptions
  );
  const revisedFirstQuiz = (await getMyQuizzes(
    dataConnect,
    { limit: 10, offset: 0 },
    userOptions
  )).data.quizzes[0];
  const unchangedSecondQuiz = (await getMyQuizzes(
    dataConnect,
    { limit: 10, offset: 0 },
    otherUserOptions
  )).data.quizzes[0];
  assert.equal(revisedFirstQuiz?.title, "Owner's revised quiz");
  assert.equal(revisedFirstQuiz?.questions[0]?.question, "Owner's revised question");
  assert.equal(unchangedSecondQuiz?.title, "Second user's quiz");
  assert.equal(unchangedSecondQuiz?.questions[0]?.question, "What is 3 + 3?");
  assert.ok((await deleteMyQuizQuestion(dataConnect, { id: firstQuestionId }, userOptions)).data.quizQuestion_delete);
  assert.ok((await deleteMyQuiz(dataConnect, { id: firstQuizId }, userOptions)).data.quiz_delete);
  const firstDeck = await createMyFlashcardDeck(
    dataConnect,
    { subjectId, topicId, title: "First user's deck" },
    userOptions
  );
  const firstDeckId = firstDeck.data.flashcardDeck_insert.id;
  const secondDeck = await createMyFlashcardDeck(
    dataConnect,
    { subjectId: null, topicId: null, title: "Second user's deck" },
    otherUserOptions
  );
  const secondDeckId = secondDeck.data.flashcardDeck_insert.id;
  const firstCard = await createMyFlashcard(
    dataConnect,
    { deckId: firstDeckId, topicId, front: "Question", back: "Answer" },
    userOptions
  );
  const firstCardId = firstCard.data.flashcard_insert.id;
  const secondCard = await createMyFlashcard(
    dataConnect,
    { deckId: secondDeckId, topicId: null, front: "Second question", back: "Second answer" },
    otherUserOptions
  );
  const secondCardId = secondCard.data.flashcard_insert.id;
  const firstUserDecks = (await getMyFlashcardDecks(
    dataConnect,
    { limit: 10, offset: 0 },
    userOptions
  )).data.flashcardDecks;
  const secondUserDecks = (await getMyFlashcardDecks(
    dataConnect,
    { limit: 10, offset: 0 },
    otherUserOptions
  )).data.flashcardDecks;
  assert.equal(firstUserDecks.length, 1);
  assert.equal(firstUserDecks[0]?.userId, userId);
  assert.equal(firstUserDecks[0]?.cards[0]?.id, firstCardId);
  assert.equal(secondUserDecks.length, 1);
  assert.equal(secondUserDecks[0]?.userId, otherUserId);
  assert.equal(secondUserDecks[0]?.cards[0]?.id, secondCardId);

  const firstUserApiDecks = await getFirebaseFlashcardDecksForApi(context);
  const secondUserApiDecks = await getFirebaseFlashcardDecksForApi({
    ...context,
    userOptions: otherUserOptions,
  });
  assert.equal(firstUserApiDecks.length, 1);
  assert.equal(firstUserApiDecks[0]?.userId, userId);
  assert.equal(firstUserApiDecks[0]?.id, firstDeckId.replace(
    /^(.{8})(.{4})(.{4})(.{4})(.{12})$/,
    "$1-$2-$3-$4-$5"
  ));
  assert.equal(firstUserApiDecks[0]?.cards[0]?.id, firstCardId.replace(
    /^(.{8})(.{4})(.{4})(.{4})(.{12})$/,
    "$1-$2-$3-$4-$5"
  ));
  assert.equal(firstUserApiDecks[0]?.cards[0]?.deckId, firstUserApiDecks[0]?.id);
  assert.equal(secondUserApiDecks.length, 1);
  assert.equal(secondUserApiDecks[0]?.userId, otherUserId);
  assert.equal(secondUserApiDecks[0]?.id, secondDeckId.replace(
    /^(.{8})(.{4})(.{4})(.{4})(.{12})$/,
    "$1-$2-$3-$4-$5"
  ));
  assert.equal(secondUserApiDecks[0]?.cards[0]?.id, secondCardId.replace(
    /^(.{8})(.{4})(.{4})(.{4})(.{12})$/,
    "$1-$2-$3-$4-$5"
  ));

  const singleDeck = await getFirebaseFlashcardDeckForApi(context, firstDeckId);
  assert.ok(singleDeck);
  assert.equal(singleDeck.id, firstUserApiDecks[0]?.id);
  const foreignDeckLookup = await getFirebaseFlashcardDeckForApi({
    ...context,
    userOptions: otherUserOptions,
  }, firstDeckId);
  assert.equal(foreignDeckLookup, null);

  await assert.rejects(
    createMyFlashcardDeck(
      dataConnect,
      { subjectId, topicId, title: "Cross-linked deck" },
      otherUserOptions
    ),
    assertOwnerDenied("Subject not found")
  );
  await assert.rejects(
    createMyFlashcard(
      dataConnect,
      { deckId: firstDeckId, topicId: null, front: "Foreign", back: "Denied" },
      otherUserOptions
    ),
    assertOwnerDenied("Flashcard deck not found")
  );
  await assert.rejects(
    updateMyFlashcard(
      dataConnect,
      { id: firstCardId, topicId, front: "Foreign", back: "Denied", reviewStage: 3, lastReviewedAt: null, nextReviewAt: null },
      otherUserOptions
    ),
    assertOwnerDenied("Flashcard not found")
  );
  await assert.rejects(
    deleteMyFlashcard(dataConnect, { id: firstCardId }, otherUserOptions),
    assertOwnerDenied("Flashcard not found")
  );
  assert.equal(
    (await updateMyFlashcardDeck(
      dataConnect,
      { id: firstDeckId, subjectId: null, topicId: null, title: "Foreign deck edit" },
      otherUserOptions
    )).data.flashcardDeck_update,
    null
  );
  assert.equal(
    (await deleteMyFlashcardDeck(dataConnect, { id: firstDeckId }, otherUserOptions))
      .data.flashcardDeck_delete,
    null
  );

  await updateMyFlashcardDeck(
    dataConnect,
    { id: firstDeckId, subjectId, topicId, title: "Owner's revised deck" },
    userOptions
  );
  await updateMyFlashcard(
    dataConnect,
    {
      id: firstCardId,
      topicId,
      front: "Owner's revised question",
      back: "Revised answer",
      reviewStage: 1,
      lastReviewedAt: "2027-06-01T09:00:00.000Z",
      nextReviewAt: "2027-06-02T09:00:00.000Z",
    },
    userOptions
  );
  const revisedFirstDeck = (await getMyFlashcardDecks(
    dataConnect,
    { limit: 10, offset: 0 },
    userOptions
  )).data.flashcardDecks[0];
  const unchangedSecondDeck = (await getMyFlashcardDecks(
    dataConnect,
    { limit: 10, offset: 0 },
    otherUserOptions
  )).data.flashcardDecks[0];
  assert.equal(revisedFirstDeck?.title, "Owner's revised deck");
  assert.equal(revisedFirstDeck?.cards[0]?.front, "Owner's revised question");
  assert.equal(revisedFirstDeck?.cards[0]?.reviewStage, 1);
  assert.equal(unchangedSecondDeck?.title, "Second user's deck");
  assert.equal(unchangedSecondDeck?.cards[0]?.front, "Second question");
  assert.ok((await deleteMyFlashcard(dataConnect, { id: firstCardId }, userOptions)).data.flashcard_delete);
  assert.ok((await deleteMyFlashcardDeck(dataConnect, { id: firstDeckId }, userOptions)).data.flashcardDeck_delete);

  // Stage 2c: Flashcard adapter CRUD operations and two-user isolation
  const adapterDeck = await createFirebaseFlashcardDeckForApi(context, {
    title: "Adapter Created Deck",
    subjectId,
    topicId,
  });
  assert.ok(adapterDeck);
  assert.equal(adapterDeck.title, "Adapter Created Deck");

  const adapterCard = await createFirebaseFlashcardForApi(context, {
    deckId: adapterDeck.id,
    front: "Adapter Card Front",
    back: "Adapter Card Back",
    topicId,
  });
  assert.ok(adapterCard);
  assert.equal(adapterCard.front, "Adapter Card Front");

  // Two-user isolation: second user cannot update or delete first user's deck/card
  const foreignDeckUpdate = await updateFirebaseFlashcardDeckForApi(
    { ...context, userOptions: otherUserOptions },
    adapterDeck.id,
    { title: "Hacked Deck" }
  );
  assert.equal(foreignDeckUpdate, null);

  const foreignCardUpdate = await updateFirebaseFlashcardForApi(
    { ...context, userOptions: otherUserOptions },
    adapterCard.id,
    { front: "Hacked Card", back: "Hacked", reviewStage: 5 }
  );
  assert.equal(foreignCardUpdate, null);

  const foreignCardDelete = await deleteFirebaseFlashcardForApi(
    { ...context, userOptions: otherUserOptions },
    adapterCard.id
  );
  assert.equal(foreignCardDelete, false);

  const foreignDeckDelete = await deleteFirebaseFlashcardDeckForApi(
    { ...context, userOptions: otherUserOptions },
    adapterDeck.id
  );
  assert.equal(foreignDeckDelete, false);

  // Owner update and delete
  const updatedDeck = await updateFirebaseFlashcardDeckForApi(context, adapterDeck.id, {
    title: "Updated Adapter Deck",
  });
  assert.equal(updatedDeck?.title, "Updated Adapter Deck");

  const updatedCard = await updateFirebaseFlashcardForApi(context, adapterCard.id, {
    front: "Updated Card Front",
    back: "Updated Card Back",
    reviewStage: 2,
    lastReviewedAt: "2027-06-01T12:00:00.000Z",
    nextReviewAt: "2027-06-03T12:00:00.000Z",
  });
  assert.equal(updatedCard?.front, "Updated Card Front");
  assert.equal(updatedCard?.reviewStage, 2);

  const deletedCard = await deleteFirebaseFlashcardForApi(context, adapterCard.id);
  assert.equal(deletedCard, true);

  const deletedDeck = await deleteFirebaseFlashcardDeckForApi(context, adapterDeck.id);
  assert.equal(deletedDeck, true);
  await assert.rejects(
    createMyTopic(
      dataConnect,
      { subjectId, name: "Cross-user", confidence: 3, status: TopicStatus.PENDING },
      otherUserOptions
    ),
    assertOwnerDenied("Subject not found")
  );
  await assert.rejects(
    updateMyTopic(dataConnect, { id: topicId, confidence: 4, status: TopicStatus.PENDING }, otherUserOptions),
    assertOwnerDenied("Topic not found")
  );
  await assert.rejects(
    deleteMyTopic(dataConnect, { id: topicId }, otherUserOptions),
    assertOwnerDenied("Topic not found")
  );

  const updateDenied = await updateMySubject(
    dataConnect,
    { id: subjectId, name: "Not yours", examDate: "2027-06-01T00:00:00.000Z" },
    otherUserOptions
  );
  assert.equal(updateDenied.data.subject_update, null);
  const deleteDenied = await deleteMySubject(dataConnect, { id: subjectId }, otherUserOptions);
  assert.equal(deleteDenied.data.subject_delete, null);

  await updateMySubject(
    dataConnect,
    { id: subjectId, name: "Algebra II", examDate: "2027-07-01T00:00:00.000Z" },
    userOptions
  );
  await updateMyTopic(
    dataConnect,
    { id: topicId, confidence: 4, status: TopicStatus.PENDING },
    userOptions
  );
  const updatedSubjects = await getMySubjects(dataConnect, userOptions);
  assert.equal(updatedSubjects.data.subjects[0]?.name, "Algebra II");
  assert.equal(updatedSubjects.data.subjects[0]?.topics[0]?.confidence, 4);

  const adapterSubject = await createFirebaseSubjectForApi(
    context,
    "Adapter subject",
    new Date("2027-08-01T00:00:00.000Z")
  );
  assert.match(adapterSubject.id, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
  assert.equal(adapterSubject.userId, context.user.id);
  assert.equal(adapterSubject.topics.length, 0);
  assert.equal(
    (await getFirebaseSubjectsForApi(context)).some((subject) => subject.id === adapterSubject.id),
    true
  );
  const adapterTopic = await createFirebaseTopicForApi(
    context,
    adapterSubject.id,
    "Adapter topic",
    2
  );
  assert.ok(adapterTopic);
  assert.match(adapterTopic.id, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
  assert.equal(adapterTopic.subjectId, adapterSubject.id);
  assert.equal(adapterTopic.status, TopicStatus.WEAK);
  const adapterTopicUpdated = await updateFirebaseTopicForApi(
    context,
    adapterTopic.id,
    { confidence: 4 }
  );
  assert.equal(adapterTopicUpdated?.status, TopicStatus.PENDING);
  const adapterUpdated = await updateFirebaseSubjectForApi(
    context,
    adapterSubject.id,
    { name: "Adapter subject updated" }
  );
  assert.equal(adapterUpdated?.name, "Adapter subject updated");
  const otherContext = {
    ...context,
    userOptions: otherUserOptions,
    user: {
      id: otherUserId,
      email: otherUserId + "@example.test",
      emailVerified: true,
    },
  };
  const reviewNow = new Date("2026-10-16T12:00:00.000Z");
  const otherReviewSubject = await createMySubject(
    dataConnect,
    { name: "Second review subject", examDate: "2027-08-01T00:00:00.000Z" },
    otherUserOptions
  );
  const otherReviewTopic = await createMyTopic(
    dataConnect,
    {
      subjectId: otherReviewSubject.data.subject_insert.id,
      name: "Second review topic",
      confidence: 3,
      status: TopicStatus.PENDING,
    },
    otherUserOptions
  );
  const firstReviewUpdated = await updateFirebaseReviewTopicForApi(
    context,
    adapterTopic.id,
    reviewNow
  );
  const secondReviewUpdated = await updateFirebaseReviewTopicForApi(
    otherContext,
    otherReviewTopic.data.topic_insert.id,
    reviewNow
  );
  assert.equal(firstReviewUpdated?.reviewStage, 1);
  assert.equal(
    new Date(firstReviewUpdated?.lastReviewedAt ?? "").toISOString(),
    reviewNow.toISOString()
  );
  assert.equal(secondReviewUpdated?.reviewStage, 1);
  const firstReviews = await getFirebaseReviewsForApi(context, reviewNow);
  const secondReviews = await getFirebaseReviewsForApi(otherContext, reviewNow);
  assert.equal(firstReviews.some((review) => review.topicId === adapterTopic.id), true);
  assert.equal(firstReviews.some(
    (review) => review.topicId === otherReviewTopic.data.topic_insert.id.replace(
      /^(.{8})(.{4})(.{4})(.{4})(.{12})$/,
      "$1-$2-$3-$4-$5"
    )
  ), false);
  assert.equal(
    secondReviews.some((review) => review.topicId === otherReviewTopic.data.topic_insert.id.replace(
      /^(.{8})(.{4})(.{4})(.{4})(.{12})$/,
      "$1-$2-$3-$4-$5"
    )),
    true
  );
  let terminalReview: ReviewTopicApiRecord | null = firstReviewUpdated;
  for (let stage = 2; stage <= 5; stage += 1) {
    terminalReview = await updateFirebaseReviewTopicForApi(
      context,
      adapterTopic.id,
      reviewNow
    );
  }
  assert.equal(terminalReview?.reviewStage, 5);
  assert.equal(terminalReview?.nextReviewAt, null);
  assert.equal(
    await updateFirebaseReviewTopicForApi(otherContext, adapterTopic.id, reviewNow),
    null
  );
  assert.equal(
    await updateFirebaseSubjectForApi(otherContext, adapterSubject.id, { name: "Foreign update" }),
    null
  );
  assert.equal(
    await updateFirebaseTopicForApi(otherContext, adapterTopic.id, { confidence: 1 }),
    null
  );
  assert.equal(await deleteFirebaseTopicForApi(otherContext, adapterTopic.id), false);
  assert.equal(await deleteFirebaseTopicForApi(context, adapterTopic.id), true);
  assert.equal(await deleteFirebaseSubjectForApi(otherContext, adapterSubject.id), false);
  assert.equal(await deleteFirebaseSubjectForApi(context, adapterSubject.id), true);
  await deleteMySubject(dataConnect, { id: subjectId }, userOptions);
  const afterCascade = await getMySubjectTopics(dataConnect, { subjectId }, userOptions);
  assert.equal(afterCascade.data.subjects.length, 0);

  await Promise.all([deleteClientApp(clientApp), deleteAdminApp(app)]);
  console.log("PASS: Firebase-authenticated Data Connect context and populated two-user owner-scoped study, content, gamification, reviews, and API adapter checks.");
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "SQL Connect emulator test failed.";
  console.error(error instanceof Error ? error.stack : message);
  process.exitCode = 1;
});
