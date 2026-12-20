import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import type { FirebaseDataConnectContext } from "../../lib/firebase/data-connect";
import { deleteFirebaseSubjectForApi } from "../../lib/firebase/subject-data";
import { deleteFirebaseTopicForApi } from "../../lib/firebase/topic-data";

const ROOT = path.resolve(__dirname, "..", "..");

function makeTestContext(uid = "firebase_user_1"): FirebaseDataConnectContext {
  return {
    dataConnect: {} as any,
    user: { id: uid, email: `${uid}@smartstudy.ai`, emailVerified: true },
    userOptions: { impersonate: { authClaims: { sub: uid } } },
  };
}

async function run() {
  console.log("==================================================");
  console.log("RUNNING WAVE 3 HARDENING & DATA CONNECT PARITY SUITE");
  console.log("==================================================");

  // 1. Firebase Data Connect subject cascade parity (AUD-20)
  {
    const subId = "11111111-1111-1111-1111-111111111111";
    const subCompact = "11111111111111111111111111111111";
    const otherSubCompact = "99999999999999999999999999999999";
    const topic1Compact = "22222222222222222222222222222222";
    const planSingleCompact = "33333333333333333333333333333333";
    const planMixedCompact = "44444444444444444444444444444444";
    const deckCompact = "55555555555555555555555555555555";
    const cardCompact = "66666666666666666666666666666666";

    const deletedTaskIds: string[] = [];
    const deletedPlanIds: string[] = [];
    const updatedDecks: Array<Record<string, unknown>> = [];
    const updatedCards: Array<Record<string, unknown>> = [];
    let deletedSubjectId: string | null = null;

    const ok = await deleteFirebaseSubjectForApi(makeTestContext(), subId, {
      getMySubjects: (async () => ({
        data: {
          subjects: [
            {
              id: subCompact,
              userId: "firebase_user_1",
              name: "  Organic Chemistry  ",
              examDate: "2027-01-01T00:00:00.000Z",
              createdAt: "2026-12-01T00:00:00.000Z",
              updatedAt: "2026-12-01T00:00:00.000Z",
              topics: [
                {
                  id: topic1Compact,
                  subjectId: subCompact,
                  name: "Alkenes",
                  confidence: 3,
                  status: "PENDING",
                  reviewStage: 0,
                  lastReviewedAt: null,
                  nextReviewAt: null,
                  createdAt: "2026-12-01T00:00:00.000Z",
                  updatedAt: "2026-12-01T00:00:00.000Z",
                },
              ],
            },
          ],
        },
      })) as any,
      getMyStudyPlans: (async () => ({
        data: {
          studyPlans: [
            {
              id: planSingleCompact,
              userId: "firebase_user_1",
              version: 1,
              isActive: true,
              summary: "Chem only plan",
              createdAt: "2026-12-01T00:00:00.000Z",
              updatedAt: "2026-12-01T00:00:00.000Z",
              tasks: [
                {
                  id: "aaaaaaaa111111111111111111111111",
                  planId: planSingleCompact,
                  subjectId: subCompact,
                  topicId: null,
                  title: "Task by subjectId",
                  subjectName: "Organic Chemistry",
                  date: "2026-12-10T00:00:00.000Z",
                  durationMinutes: 30,
                  actualMinutes: 0,
                  priority: "HIGH",
                  taskType: "STUDY",
                  reason: null,
                  completed: false,
                  completedAt: null,
                  createdAt: "2026-12-01T00:00:00.000Z",
                  updatedAt: "2026-12-01T00:00:00.000Z",
                },
                {
                  id: "aaaaaaaa222222222222222222222222",
                  planId: planSingleCompact,
                  subjectId: null,
                  topicId: null,
                  title: "Task by subjectName",
                  subjectName: "organic   chemistry",
                  date: "2026-12-11T00:00:00.000Z",
                  durationMinutes: 30,
                  actualMinutes: 0,
                  priority: "MEDIUM",
                  taskType: "STUDY",
                  reason: null,
                  completed: false,
                  completedAt: null,
                  createdAt: "2026-12-01T00:00:00.000Z",
                  updatedAt: "2026-12-01T00:00:00.000Z",
                },
              ],
            },
            {
              id: planMixedCompact,
              userId: "firebase_user_1",
              version: 2,
              isActive: false,
              summary: "Mixed plan",
              createdAt: "2026-12-01T00:00:00.000Z",
              updatedAt: "2026-12-01T00:00:00.000Z",
              tasks: [
                {
                  id: "bbbbbbbb111111111111111111111111",
                  planId: planMixedCompact,
                  subjectId: null,
                  topicId: topic1Compact,
                  title: "Task by topicId",
                  subjectName: "Chem Renamed",
                  date: "2026-12-12T00:00:00.000Z",
                  durationMinutes: 25,
                  actualMinutes: 0,
                  priority: "REVIEW",
                  taskType: "STUDY",
                  reason: null,
                  completed: false,
                  completedAt: null,
                  createdAt: "2026-12-01T00:00:00.000Z",
                  updatedAt: "2026-12-01T00:00:00.000Z",
                },
                {
                  id: "bbbbbbbb222222222222222222222222",
                  planId: planMixedCompact,
                  subjectId: otherSubCompact,
                  topicId: null,
                  title: "Physics survives",
                  subjectName: "Physics",
                  date: "2026-12-13T00:00:00.000Z",
                  durationMinutes: 45,
                  actualMinutes: 0,
                  priority: "HIGH",
                  taskType: "STUDY",
                  reason: null,
                  completed: false,
                  completedAt: null,
                  createdAt: "2026-12-01T00:00:00.000Z",
                  updatedAt: "2026-12-01T00:00:00.000Z",
                },
              ],
            },
          ],
        },
      })) as any,
      deleteMyStudyTask: (async (_dc: any, vars: any) => {
        deletedTaskIds.push(vars.id);
        return { data: { studyTask_delete: { id: vars.id } } };
      }) as any,
      deleteMyStudyPlan: (async (_dc: any, vars: any) => {
        deletedPlanIds.push(vars.id);
        return { data: { studyPlan_delete: { id: vars.id } } };
      }) as any,
      getMyFlashcardDecks: (async () => ({
        data: {
          flashcardDecks: [
            {
              id: deckCompact,
              userId: "firebase_user_1",
              subjectId: subCompact,
              topicId: topic1Compact,
              title: "Chem Deck",
              createdAt: "2026-12-01T00:00:00.000Z",
              cards: [
                {
                  id: cardCompact,
                  deckId: deckCompact,
                  topicId: topic1Compact,
                  front: "Q1",
                  back: "A1",
                  reviewStage: 1,
                  lastReviewedAt: null,
                  nextReviewAt: null,
                  createdAt: "2026-12-01T00:00:00.000Z",
                  updatedAt: "2026-12-01T00:00:00.000Z",
                },
              ],
            },
          ],
        },
      })) as any,
      updateMyFlashcard: (async (_dc: any, vars: any) => {
        updatedCards.push(vars);
        return { data: { flashcard_update: { id: vars.id } } };
      }) as any,
      updateMyFlashcardDeck: (async (_dc: any, vars: any) => {
        updatedDecks.push(vars);
        return { data: { flashcardDeck_update: { id: vars.id } } };
      }) as any,
      deleteMySubject: (async (_dc: any, vars: any) => {
        deletedSubjectId = vars.id;
        return { data: { subject_delete: { id: vars.id } } };
      }) as any,
    });

    assert.equal(ok, true);
    assert.deepEqual(deletedTaskIds.sort(), [
      "aaaaaaaa111111111111111111111111",
      "aaaaaaaa222222222222222222222222",
      "bbbbbbbb111111111111111111111111",
    ]);
    assert.deepEqual(deletedPlanIds, [planSingleCompact]);
    assert.equal(updatedCards.length, 1);
    assert.equal(updatedCards[0]?.topicId, null);
    assert.equal(updatedDecks.length, 1);
    assert.equal(updatedDecks[0]?.subjectId, null);
    assert.equal(updatedDecks[0]?.topicId, null);
    assert.equal(deletedSubjectId, subCompact);

    // Unowned / missing subject returns false without mutating tasks
    const missing = await deleteFirebaseSubjectForApi(makeTestContext(), otherSubCompact, {
      getMySubjects: (async () => ({ data: { subjects: [] } })) as any,
    });
    assert.equal(missing, false);
    console.log("  PASS: 1. AUD-20 Firebase Data Connect subject delete cascades tasks/plans and unlinks flashcards cleanly");
  }

  // 2. Firebase Data Connect topic cascade parity (AUD-20)
  {
    const topicId = "77777777-7777-7777-7777-777777777777";
    const topicCompact = "77777777777777777777777777777777";
    const planCompact = "88888888888888888888888888888888";
    const deckCompact = "99999999999999999999999999999999";

    const deletedTasks: string[] = [];
    const deletedPlans: string[] = [];
    const unlinkedDecks: Array<Record<string, unknown>> = [];
    const unlinkedCards: Array<Record<string, unknown>> = [];

    const deleted = await deleteFirebaseTopicForApi(makeTestContext(), topicId, {
      findTopic: async () => ({
        id: topicId,
        subjectId: "11111111-1111-1111-1111-111111111111",
        name: "Graph Traversal",
        confidence: 3,
        status: "PENDING" as any,
        reviewStage: 0,
        lastReviewedAt: null,
        nextReviewAt: null,
        createdAt: "2026-12-01T00:00:00.000Z",
        updatedAt: "2026-12-01T00:00:00.000Z",
      }),
      getMyStudyPlans: (async () => ({
        data: {
          studyPlans: [
            {
              id: planCompact,
              tasks: [
                { id: "cccccccc111111111111111111111111", topicId: topicCompact, subjectName: "CS" },
              ],
            },
          ],
        },
      })) as any,
      deleteMyStudyTask: (async (_dc: any, vars: any) => {
        deletedTasks.push(vars.id);
        return { data: { studyTask_delete: { id: vars.id } } };
      }) as any,
      deleteMyStudyPlan: (async (_dc: any, vars: any) => {
        deletedPlans.push(vars.id);
        return { data: { studyPlan_delete: { id: vars.id } } };
      }) as any,
      getMyFlashcardDecks: (async () => ({
        data: {
          flashcardDecks: [
            {
              id: deckCompact,
              subjectId: "11111111111111111111111111111111",
              topicId: topicCompact,
              title: "CS Deck",
              cards: [
                {
                  id: "dddddddd111111111111111111111111",
                  deckId: deckCompact,
                  topicId: topicCompact,
                  front: "BFS",
                  back: "Queue",
                  reviewStage: 0,
                  lastReviewedAt: null,
                  nextReviewAt: null,
                },
              ],
            },
          ],
        },
      })) as any,
      updateMyFlashcard: (async (_dc: any, vars: any) => {
        unlinkedCards.push(vars);
        return { data: { flashcard_update: { id: vars.id } } };
      }) as any,
      updateMyFlashcardDeck: (async (_dc: any, vars: any) => {
        unlinkedDecks.push(vars);
        return { data: { flashcardDeck_update: { id: vars.id } } };
      }) as any,
      deleteMyTopic: (async (_dc: any, vars: any) => ({
        data: { topic_delete: { id: vars.id } },
      })) as any,
    });

    assert.equal(deleted, true);
    assert.deepEqual(deletedTasks, ["cccccccc111111111111111111111111"]);
    assert.deepEqual(deletedPlans, [planCompact]);
    assert.equal(unlinkedCards[0]?.topicId, null);
    assert.equal(unlinkedDecks[0]?.topicId, null);
    assert.equal(unlinkedDecks[0]?.subjectId, "11111111111111111111111111111111");
    console.log("  PASS: 2. AUD-20 Firebase Data Connect topic delete cascades tasks/plans and unlinks topic references");
  }

  // 3. Single-hop root redirect, error boundary, and loading skeletons (AUD-21)
  {
    const rootPage = fs.readFileSync(path.join(ROOT, "app/page.tsx"), "utf8");
    assert.ok(rootPage.includes("FIREBASE_SESSION_COOKIE_NAME"), "app/page.tsx must inspect session cookie");
    assert.ok(rootPage.includes("getAuthenticatedUser"), "app/page.tsx must verify session cookie server-side");
    assert.ok(rootPage.includes('redirect(user ? "/dashboard" : "/login?session_expired=1")'), "app/page.tsx must redirect in 1 hop and clear stale cookies");

    const globalError = fs.readFileSync(path.join(ROOT, "app/global-error.tsx"), "utf8");
    assert.ok(globalError.includes("#0d1117"), "app/global-error.tsx must match dark theme");
    assert.ok(globalError.includes("Try Again"), "app/global-error.tsx must expose Try Again action");
    assert.ok(!globalError.includes("error.message") && !globalError.includes("error.stack"), "global-error must not leak raw errors");

    const loadingFiles = [
      "app/(app)/focus/loading.tsx",
      "app/(app)/pricing/loading.tsx",
      "app/(app)/settings/loading.tsx",
      "app/(app)/subjects/[id]/loading.tsx",
    ];
    for (const rel of loadingFiles) {
      assert.ok(fs.existsSync(path.join(ROOT, rel)), `Missing loading boundary ${rel}`);
      const content = fs.readFileSync(path.join(ROOT, rel), "utf8");
      assert.ok(content.includes("animate-pulse"), `${rel} must render skeleton animation`);
    }
    console.log("  PASS: 3. AUD-21 Single-hop root redirect, global-error boundary, and 4 loading skeletons verified");
  }

  // 4. Dead code, stale comment cleanup, Data Connect schema parity & root artifact hygiene
  {
    assert.equal(fs.existsSync(path.join(ROOT, "lib/ai/claude-service.ts")), false);
    assert.equal(fs.existsSync(path.join(ROOT, "components/study/phase3-modal.tsx")), false);
    assert.equal(fs.existsSync(path.join(ROOT, "dataconnect-debug.log")), false);
    assert.equal(fs.existsSync(path.join(ROOT, "pglite-debug.log")), false);

    const strayDirs = fs
      .readdirSync(ROOT)
      .filter((entry) => entry.startsWith("D") && entry.includes("SmartStudy-AI"));
    assert.equal(strayDirs.length, 0, `Stray root directory remains: ${strayDirs.join(", ")}`);

    const gitignore = fs.readFileSync(path.join(ROOT, ".gitignore"), "utf8");
    assert.ok(gitignore.includes("dataconnect-debug.log"));
    assert.ok(gitignore.includes("pglite-debug.log"));
    assert.ok(gitignore.includes("*-debug.log"));

    const aiRouteFiles = [
      "app/api/ai/generate-plan/route.ts",
      "app/api/ai/summarize-note/route.ts",
      "app/api/quizzes/generate/route.ts",
      "app/api/flashcards/generate/route.ts",
    ];
    for (const rel of aiRouteFiles) {
      const content = fs.readFileSync(path.join(ROOT, rel), "utf8");
      assert.ok(!content.includes("create linked AIUsageLog"), `Stale AIUsageLog comment still in ${rel}`);
    }

    const dcSchema = fs.readFileSync(path.join(ROOT, "dataconnect/schema/schema.gql"), "utf8");
    assert.ok(dcSchema.includes("type AIUsageSummary"));
    assert.ok(dcSchema.includes("type TutorSession"));
    assert.ok(dcSchema.includes("type TutorMessage"));
    assert.ok(dcSchema.includes("activePaymentId"));
    console.log("  PASS: 4. Dead files, root artifacts, stale comments, and schema additions verified cleanly");
  }

  console.log("\n=== ALL WAVE 3 HARDENING TESTS PASSED ===");
}

run().catch((err) => {
  console.error("Wave 3 hardening test failed:", err);
  process.exit(1);
});
