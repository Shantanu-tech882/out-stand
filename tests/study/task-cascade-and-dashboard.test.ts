/**
 * tests/study/task-cascade-and-dashboard.test.ts
 *
 * Verifies:
 * 1. Subject deletion removes only that subject's StudyTask rows (by subjectId, topicId,
 *    or case-insensitive subjectName) while preserving other subjects' tasks in the same StudyPlan.
 * 2. Deleting the last subject in a StudyPlan deletes the empty StudyPlan cleanly.
 * 3. Topic deletion removes tasks linked to that topicId and prunes empty plans.
 * 4. Defensive read filtering excludes orphaned StudyTasks.
 * 5. Idempotent cleanupOrphanedStudyTasks removes orphans and empty plans cleanly.
 * 6. Dashboard and smart recommendations contain zero XP/Level UI or "earn XP" copy.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  buildActiveSubjectTaskIndex,
  cascadeDeleteSubjectStudyTasksInTx,
  cascadeDeleteTopicStudyTasksInTx,
  isStudyTaskLinkedToActiveSubject,
} from "@/lib/study/study-task-cleanup";
import { cleanupOrphanedStudyTasks } from "@/scripts/cleanup-orphaned-study-tasks";

interface MockSubject {
  id: string;
  userId: string;
  name: string;
  topics: Array<{ id: string }>;
}

interface MockPlan {
  id: string;
  userId: string;
  isActive: boolean;
  summary: string | null;
}

interface MockTask {
  id: string;
  planId: string;
  subjectId: string | null;
  topicId: string | null;
  subjectName: string;
  title: string;
}

function createInMemoryStudyDb(seed: {
  subjects: MockSubject[];
  plans: MockPlan[];
  tasks: MockTask[];
}) {
  let subjects = seed.subjects.map((s) => ({
    ...s,
    topics: s.topics.map((t) => ({ ...t })),
  }));
  let plans = seed.plans.map((p) => ({ ...p }));
  let tasks = seed.tasks.map((t) => ({ ...t }));

  const matchesOrClause = (task: MockTask, clause: Record<string, any>): boolean => {
    if (clause.subjectId !== undefined) {
      return task.subjectId === clause.subjectId;
    }
    if (clause.topicId?.in) {
      return task.topicId !== null && clause.topicId.in.includes(task.topicId);
    }
    if (clause.subjectName?.equals !== undefined) {
      const target = String(clause.subjectName.equals);
      return clause.subjectName.mode === "insensitive"
        ? task.subjectName.toLowerCase() === target.toLowerCase()
        : task.subjectName === target;
    }
    return false;
  };

  const db: any = {
    subject: {
      findMany: async () =>
        subjects.map((s) => ({
          id: s.id,
          userId: s.userId,
          name: s.name,
          topics: s.topics.map((t) => ({ id: t.id })),
        })),
      delete: async ({ where }: any) => {
        subjects = subjects.filter((s) => s.id !== where.id);
        return { id: where.id };
      },
    },
    studyTask: {
      findMany: async () =>
        tasks.map((t) => {
          const plan = plans.find((p) => p.id === t.planId);
          return {
            ...t,
            plan: { userId: plan?.userId ?? "" },
          };
        }),
      deleteMany: async ({ where }: any) => {
        const before = tasks.length;
        tasks = tasks.filter((t) => {
          if (where?.plan?.userId) {
            const ownerPlan = plans.find((p) => p.id === t.planId);
            if (!ownerPlan || ownerPlan.userId !== where.plan.userId) return true;
          }
          if (where?.id?.in) {
            return !where.id.in.includes(t.id);
          }
          if (where?.topicId !== undefined) {
            return t.topicId !== where.topicId;
          }
          if (Array.isArray(where?.OR)) {
            const matched = where.OR.some((c: Record<string, any>) => matchesOrClause(t, c));
            return !matched;
          }
          return true;
        });
        return { count: before - tasks.length };
      },
    },
    studyPlan: {
      deleteMany: async ({ where }: any) => {
        const before = plans.length;
        plans = plans.filter((p) => {
          if (where?.userId && p.userId !== where.userId) return true;
          if (where?.tasks?.none !== undefined) {
            const hasRemainingTasks = tasks.some((t) => t.planId === p.id);
            return hasRemainingTasks;
          }
          return true;
        });
        return { count: before - plans.length };
      },
    },
    $transaction: async (cb: any) => cb(db),
    getState: () => ({ subjects, plans, tasks }),
  };

  return db;
}

async function run() {
  console.log("=== STARTING STUDY TASK CASCADE & DASHBOARD CLEANUP TESTS ===\n");

  // Test 1: Subject deletion removes only that subject's tasks, then cleans empty plan when last subject is removed
  {
    const db = createInMemoryStudyDb({
      subjects: [
        { id: "sub_phys", userId: "u1", name: "Physics", topics: [{ id: "top_kin" }] },
        { id: "sub_chem", userId: "u1", name: "Chemistry", topics: [{ id: "top_org" }] },
        { id: "sub_other", userId: "u2", name: "Physics", topics: [{ id: "top_u2" }] },
      ],
      plans: [
        { id: "plan_u1", userId: "u1", isActive: true, summary: "Physics + Chem week" },
        { id: "plan_u2", userId: "u2", isActive: true, summary: "User 2 plan" },
      ],
      tasks: [
        // Linked by subjectId
        { id: "t1", planId: "plan_u1", subjectId: "sub_phys", topicId: "top_kin", subjectName: "Physics", title: "Kinematics" },
        // Linked only by case-insensitive subjectName
        { id: "t2", planId: "plan_u1", subjectId: null, topicId: null, subjectName: "physics", title: "Physics Mock" },
        // Linked by topicId only
        { id: "t3", planId: "plan_u1", subjectId: null, topicId: "top_kin", subjectName: "Legacy Phys", title: "Laws of Motion" },
        // Remaining subject task in same plan
        { id: "t4", planId: "plan_u1", subjectId: "sub_chem", topicId: "top_org", subjectName: "Chemistry", title: "Organic Intro" },
        // Other user's same-named subject task must be untouched
        { id: "t5", planId: "plan_u2", subjectId: "sub_other", topicId: "top_u2", subjectName: "Physics", title: "User 2 Physics" },
      ],
    });

    const firstDelete = await cascadeDeleteSubjectStudyTasksInTx(db, {
      userId: "u1",
      subjectId: "sub_phys",
      subjectName: "Physics",
      topicIds: ["top_kin"],
    });
    assert.equal(firstDelete.deletedTasks, 3);
    assert.equal(firstDelete.deletedPlans, 0, "StudyPlan with remaining Chemistry tasks must survive");

    const midState = db.getState();
    assert.deepEqual(
      midState.tasks.map((t: MockTask) => t.id),
      ["t4", "t5"]
    );
    assert.equal(midState.plans.length, 2);

    // Delete the final subject (Chemistry) in u1's StudyPlan -> empty plan must be deleted
    const secondDelete = await cascadeDeleteSubjectStudyTasksInTx(db, {
      userId: "u1",
      subjectId: "sub_chem",
      subjectName: "Chemistry",
      topicIds: ["top_org"],
    });
    assert.equal(secondDelete.deletedTasks, 1);
    assert.equal(secondDelete.deletedPlans, 1, "Empty StudyPlan must be removed once last subject is deleted");

    const finalState = db.getState();
    assert.deepEqual(finalState.plans.map((p: MockPlan) => p.id), ["plan_u2"]);
    assert.deepEqual(finalState.tasks.map((t: MockTask) => t.id), ["t5"]);
    console.log("TEST [1. Subject delete cascades StudyTasks and prunes empty StudyPlan] ... PASSED");
  }

  // Test 2: Topic deletion removes tasks linked to topicId and prunes empty plan if needed
  {
    const db = createInMemoryStudyDb({
      subjects: [
        { id: "sub_math", userId: "u1", name: "Mathematics", topics: [{ id: "t_calc" }, { id: "t_alg" }] },
      ],
      plans: [{ id: "plan_1", userId: "u1", isActive: true, summary: "Math plan" }],
      tasks: [
        { id: "task_calc", planId: "plan_1", subjectId: "sub_math", topicId: "t_calc", subjectName: "Mathematics", title: "Calculus" },
        { id: "task_alg", planId: "plan_1", subjectId: "sub_math", topicId: "t_alg", subjectName: "Mathematics", title: "Algebra" },
      ],
    });

    const del1 = await cascadeDeleteTopicStudyTasksInTx(db, { userId: "u1", topicId: "t_calc" });
    assert.equal(del1.deletedTasks, 1);
    assert.equal(del1.deletedPlans, 0);

    const del2 = await cascadeDeleteTopicStudyTasksInTx(db, { userId: "u1", topicId: "t_alg" });
    assert.equal(del2.deletedTasks, 1);
    assert.equal(del2.deletedPlans, 1);
    console.log("TEST [2. Topic delete cascades linked StudyTasks and prunes empty StudyPlan] ... PASSED");
  }

  // Test 3: Defensive read filtering
  {
    const index = buildActiveSubjectTaskIndex([
      { id: "sub_bio", name: "Biology", topics: [{ id: "top_cell" }] },
    ]);

    assert.equal(
      isStudyTaskLinkedToActiveSubject(
        { subjectId: "sub_bio", topicId: "top_cell", subjectName: "Biology" },
        index
      ),
      true
    );
    assert.equal(
      isStudyTaskLinkedToActiveSubject(
        { subjectId: null, topicId: null, subjectName: "  biology " },
        index
      ),
      true
    );
    assert.equal(
      isStudyTaskLinkedToActiveSubject(
        { subjectId: "sub_deleted", topicId: null, subjectName: "History" },
        index
      ),
      false
    );
    assert.equal(
      isStudyTaskLinkedToActiveSubject(
        { subjectId: "sub_bio", topicId: "top_deleted", subjectName: "Biology" },
        index
      ),
      false
    );
    assert.equal(
      isStudyTaskLinkedToActiveSubject(
        { subjectId: null, topicId: null, subjectName: "Physics" },
        index
      ),
      false
    );
    console.log("TEST [3. Defensive read filter rejects orphaned subject/topic tasks] ... PASSED");
  }

  // Test 4: Idempotent one-time cleanup script
  {
    const db = createInMemoryStudyDb({
      subjects: [
        { id: "sub_1", userId: "u1", name: "Operating Systems", topics: [{ id: "top_1" }] },
      ],
      plans: [
        { id: "plan_mixed", userId: "u1", isActive: true, summary: "Mixed" },
        { id: "plan_orphan_only", userId: "u2", isActive: true, summary: "All deleted" },
      ],
      tasks: [
        { id: "valid_1", planId: "plan_mixed", subjectId: "sub_1", topicId: "top_1", subjectName: "Operating Systems", title: "Scheduling" },
        { id: "orphan_topic", planId: "plan_mixed", subjectId: "sub_1", topicId: "deleted_topic", subjectName: "Operating Systems", title: "Deadlocks" },
        { id: "orphan_name", planId: "plan_mixed", subjectId: null, topicId: null, subjectName: "Deleted Subject", title: "Old Topic" },
        { id: "orphan_u2", planId: "plan_orphan_only", subjectId: "gone", topicId: "gone", subjectName: "Removed", title: "Ghost Task" },
      ],
    });

    const pass1 = await cleanupOrphanedStudyTasks(db);
    assert.deepEqual(pass1, {
      inspectedTasks: 4,
      deletedTasks: 3,
      deletedPlans: 1,
    });
    assert.deepEqual(
      db.getState().tasks.map((t: MockTask) => t.id),
      ["valid_1"]
    );
    assert.deepEqual(
      db.getState().plans.map((p: MockPlan) => p.id),
      ["plan_mixed"]
    );

    const pass2 = await cleanupOrphanedStudyTasks(db);
    assert.deepEqual(pass2, {
      inspectedTasks: 1,
      deletedTasks: 0,
      deletedPlans: 0,
    });
    console.log("TEST [4. Idempotent orphaned task cleanup script removes orphans & empty plans] ... PASSED");
  }

  // Test 5: Dashboard XP/Level UI removed & Smart Recommendations clean
  {
    const dashClientSrc = fs.readFileSync(
      path.resolve("app/(app)/dashboard/dashboard-client.tsx"),
      "utf8"
    );
    const dashPageSrc = fs.readFileSync(
      path.resolve("app/(app)/dashboard/page.tsx"),
      "utf8"
    );
    const recSrc = fs.readFileSync(
      path.resolve("lib/services/smart-recommendations.ts"),
      "utf8"
    );

    assert(!dashClientSrc.includes("XP"), "DashboardClient must not render XP");
    assert(!/Level\s+\{?gamification/.test(dashClientSrc), "DashboardClient must not render Level");
    assert(!dashClientSrc.includes("Trophy"), "DashboardClient must not render XP Trophy card");
    assert(dashClientSrc.includes("Consistency"), "DashboardClient must keep Consistency card");
    assert(dashClientSrc.includes("Streak"), "DashboardClient must keep Streak card");

    assert(!dashPageSrc.includes("gamification={gamification}"), "DashboardPage must not pass full XP/level gamification object");
    assert(!/earn XP/i.test(recSrc), "smart-recommendations must not mention 'earn XP'");
    assert(!/\bXP\b/.test(recSrc), "smart-recommendations must not reference XP");

    // Verify all defensive read loaders import cleanup helper
    for (const file of [
      "lib/services/daily-metrics.ts",
      "lib/services/analytics-engine.ts",
      "app/(app)/plan/page.tsx",
      "app/(app)/focus/page.tsx",
      "app/api/tasks/route.ts",
      "app/api/subjects/[id]/route.ts",
      "app/api/topics/route.ts",
    ]) {
      const content = fs.readFileSync(path.resolve(file), "utf8");
      assert(
        content.includes("study-task-cleanup"),
        `${file} must use shared study-task-cleanup helper`
      );
    }

    console.log("TEST [5. Dashboard XP/Level removal & defensive route contracts] ... PASSED");
  }

  console.log("\n=== ALL STUDY TASK CASCADE & DASHBOARD CLEANUP TESTS PASSED ===");
}

run().catch((err) => {
  console.error("Test failed:", err);
  process.exit(1);
});
