/**
 * tests/notifications/notification-builder.test.ts
 *
 * Unit & contract tests for the Notification Center builder, API route, and UI integration.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  buildNotificationCenterPayload,
  getNextPlanUpgrade,
} from "../../lib/notifications/notification-builder";
import { maskDatabaseUrl } from "../helpers/test-db-guard";

let passed = 0;
let failed = 0;

function test(name: string, fn: () => void) {
  try {
    fn();
    console.log(`  PASS: ${name}`);
    passed++;
  } catch (err) {
    console.error(`  FAIL: ${name}`);
    console.error(err);
    failed++;
  }
}

console.log("==================================================");
console.log("RUNNING NOTIFICATION CENTER UNIT TESTS");
console.log("==================================================\n");

test("1. Upcoming exam ignores past exams and flags hasPastExamsOnly without stale 0-day countdown", () => {
  const now = new Date("2026-12-13T13:00:00.000Z");
  const payload = buildNotificationCenterPayload({
    now,
    subjects: [
      {
        id: "sub-past-1",
        name: "operating systems",
        examDate: new Date("2026-12-10T00:00:00.000Z"),
        topics: [{ status: "COMPLETED" }],
      },
      {
        id: "sub-past-2",
        name: "dbms",
        examDate: new Date("2026-12-12T23:59:59.000Z"),
        topics: [{ status: "PENDING" }],
      },
    ],
    subscription: { tier: "FREE", creditsRemaining: 8, monthlyCredits: 10 },
  });

  assert.strictEqual(payload.upcomingExam, null);
  assert.strictEqual(payload.hasPastExamsOnly, true);

  const examItem = payload.items.find((i) => i.type === "EXAM");
  assert.ok(examItem);
  assert.strictEqual(examItem.title, "No Upcoming Exams");
  assert.strictEqual(examItem.href, "/subjects");
  assert.ok(!examItem.badge.includes("0 day"));
});

test("2. Today exam formats Today · Xh left and normalizes academic subject names", () => {
  const now = new Date("2026-12-13T13:00:00.000Z");
  const payload = buildNotificationCenterPayload({
    now,
    subjects: [
      {
        id: "sub-past",
        name: "calculus",
        examDate: new Date("2026-12-01T00:00:00.000Z"),
        topics: [],
      },
      {
        id: "sub-today",
        name: "data structures and dbms",
        examDate: new Date("2026-12-13T18:00:00.000Z"),
        topics: [{ status: "PENDING" }],
      },
    ],
    subscription: { tier: "PRO", creditsRemaining: 400, monthlyCredits: 500 },
  });

  assert.ok(payload.upcomingExam);
  assert.strictEqual(payload.upcomingExam.subjectId, "sub-today");
  assert.strictEqual(payload.upcomingExam.subjectName, "Data Structures And DBMS");
  assert.strictEqual(payload.upcomingExam.isToday, true);
  assert.strictEqual(payload.upcomingExam.daysRemaining, 0);
  assert.strictEqual(payload.upcomingExam.hoursRemaining, 5);
  assert.strictEqual(payload.upcomingExam.countdownLabel, "Today · 5h left");
  assert.strictEqual(payload.hasPastExamsOnly, false);

  const examItem = payload.items.find((i) => i.id === "upcoming-exam");
  assert.ok(examItem);
  assert.strictEqual(examItem.href, "/subjects/sub-today");
  assert.strictEqual(examItem.severity, "critical");
});

test("3. Future exams format 1 day + hours and multi-day countdowns accurately", () => {
  const now = new Date("2026-12-13T16:00:00.000Z");

  const oneDayEightHours = buildNotificationCenterPayload({
    now,
    subjects: [
      {
        id: "sub-1d8h",
        name: "algorithms",
        examDate: new Date("2026-12-15T00:00:00.000Z"),
        topics: [],
      },
    ],
    subscription: { tier: "FREE", creditsRemaining: 10, monthlyCredits: 10 },
  });

  assert.ok(oneDayEightHours.upcomingExam);
  assert.strictEqual(oneDayEightHours.upcomingExam.daysRemaining, 1);
  assert.strictEqual(oneDayEightHours.upcomingExam.hoursRemaining, 8);
  assert.strictEqual(oneDayEightHours.upcomingExam.countdownLabel, "1 day, 8h left");

  const twelveDays = buildNotificationCenterPayload({
    now: new Date("2026-12-13T10:00:00.000Z"),
    subjects: [
      {
        id: "sub-12d",
        name: "computer networks",
        examDate: new Date("2026-12-25T10:00:00.000Z"),
        topics: [],
      },
    ],
    subscription: { tier: "FREE", creditsRemaining: 10, monthlyCredits: 10 },
  });

  assert.ok(twelveDays.upcomingExam);
  assert.strictEqual(twelveDays.upcomingExam.daysRemaining, 12);
  assert.strictEqual(twelveDays.upcomingExam.countdownLabel, "12 days left");
});

test("4. Subject and topic completed/incomplete counts handle 0-topic and mixed-status edge cases", () => {
  const payload = buildNotificationCenterPayload({
    now: new Date("2026-12-13T10:00:00.000Z"),
    subjects: [
      {
        id: "s1",
        name: "Subject Complete",
        examDate: null,
        topics: [{ status: "COMPLETED" }, { status: "COMPLETED" }],
      },
      {
        id: "s2",
        name: "Subject Mixed",
        examDate: null,
        topics: [{ status: "COMPLETED" }, { status: "WEAK" }, { status: "PENDING" }],
      },
      {
        id: "s3",
        name: "Subject Zero Topics",
        examDate: null,
        topics: [],
      },
    ],
    subscription: { tier: "FREE", creditsRemaining: 10, monthlyCredits: 10 },
  });

  assert.deepStrictEqual(payload.progress, {
    totalSubjects: 3,
    completedSubjects: 1,
    incompleteSubjects: 2,
    totalTopics: 5,
    completedTopics: 3,
    incompleteTopics: 2,
    completionPercent: 60,
  });

  const emptyPayload = buildNotificationCenterPayload({
    now: new Date("2026-12-13T10:00:00.000Z"),
    subjects: [],
    subscription: { tier: "FREE", creditsRemaining: 10, monthlyCredits: 10 },
  });

  assert.deepStrictEqual(emptyPayload.progress, {
    totalSubjects: 0,
    completedSubjects: 0,
    incompleteSubjects: 0,
    totalTopics: 0,
    completedTopics: 0,
    incompleteTopics: 0,
    completionPercent: 0,
  });
});

test("5. Next-plan upgrade logic maps FREE -> PRO, PRO -> ULTRA, ULTRA -> null and handles low/limit credits", () => {
  assert.deepStrictEqual(getNextPlanUpgrade("FREE"), {
    tier: "PRO",
    name: "Pro Scholar",
    priceInr: 399,
    monthlyCredits: 500,
    modelName: "Advance",
    href: "/pricing",
  });
  assert.deepStrictEqual(getNextPlanUpgrade("PRO"), {
    tier: "ULTRA",
    name: "Ultra Researcher",
    priceInr: 899,
    monthlyCredits: 1000,
    modelName: "Thinking",
    href: "/pricing",
  });
  assert.strictEqual(getNextPlanUpgrade("ULTRA"), null);

  // FREE with 2/10 credits (<= 20%) -> low credits alert + Upgrade to Pro
  const freeLow = buildNotificationCenterPayload({
    subjects: [],
    subscription: { tier: "FREE", creditsRemaining: 2, monthlyCredits: 10 },
  });
  assert.strictEqual(freeLow.subscription.isLowCredits, true);
  assert.strictEqual(freeLow.subscription.isLimitReached, false);
  assert.ok(freeLow.items.some((i) => i.id === "credit-alert" && i.href === "/billing"));
  assert.ok(freeLow.items.some((i) => i.id === "upgrade-plan" && i.title === "Upgrade to Pro" && i.href === "/pricing"));

  // PRO with 0 credits -> limit reached + Upgrade to Ultra
  const proLimit = buildNotificationCenterPayload({
    subjects: [],
    subscription: { tier: "PRO", creditsRemaining: 0, monthlyCredits: 500 },
  });
  assert.strictEqual(proLimit.subscription.isLimitReached, true);
  assert.strictEqual(proLimit.subscription.isLowCredits, true);
  assert.ok(proLimit.items.some((i) => i.id === "credit-alert" && i.severity === "critical"));
  assert.ok(proLimit.items.some((i) => i.id === "upgrade-plan" && i.title === "Upgrade to Ultra"));

  // ULTRA with healthy credits -> no upgrade card, no top-up card
  const ultraHealthy = buildNotificationCenterPayload({
    subjects: [],
    subscription: { tier: "ULTRA", creditsRemaining: 800, monthlyCredits: 1000 },
  });
  assert.strictEqual(ultraHealthy.subscription.nextPlan, null);
  assert.strictEqual(ultraHealthy.subscription.isLowCredits, false);
  assert.ok(!ultraHealthy.items.some((i) => i.type === "UPGRADE" || i.type === "TOPUP"));

  // ULTRA with low credits -> Top-Up Credits card
  const ultraLow = buildNotificationCenterPayload({
    subjects: [],
    subscription: { tier: "ULTRA", creditsRemaining: 100, monthlyCredits: 1000 },
  });
  assert.strictEqual(ultraLow.subscription.isLowCredits, true);
  assert.ok(ultraLow.items.some((i) => i.id === "topup-credits" && i.href === "/billing"));
});

test("6. API route & TopBar/NotificationCenter integration contracts hold", () => {
  const root = process.cwd();
  const routeContent = fs.readFileSync(
    path.join(root, "app/api/notifications/route.ts"),
    "utf8"
  );
  assert.ok(routeContent.includes("getAuthenticatedUser(request)"));
  assert.ok(routeContent.includes("status: 401"));
  assert.ok(routeContent.includes("Promise.all"));
  assert.ok(routeContent.includes("buildNotificationCenterPayload"));

  const centerContent = fs.readFileSync(
    path.join(root, "components/layout/notification-center.tsx"),
    "utf8"
  );
  assert.ok(centerContent.includes("/api/notifications"));
  assert.ok(centerContent.includes("formatAcademicName"));
  assert.ok(centerContent.includes("Mark all read"));
  assert.ok(centerContent.includes("All caught up"));
  assert.ok(centerContent.includes("fixed inset-x-3 top-[calc(4rem+env(safe-area-inset-top,0px)+0.5rem)] max-h-[75dvh]"));
  assert.ok(centerContent.includes("sm:absolute sm:inset-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96"));
  assert.ok(centerContent.includes("Escape"));

  const topBarContent = fs.readFileSync(
    path.join(root, "components/layout/top-bar.tsx"),
    "utf8"
  );
  assert.ok(topBarContent.includes("NotificationCenter"));
  assert.ok(topBarContent.includes("clearNotificationCache"));
  assert.ok(!topBarContent.includes("No unread notifications"));
});

test("7. Midnight-stored exam happening today renders Today without 0h left", () => {
  const now = new Date("2026-12-13T15:30:00.000Z");
  const payload = buildNotificationCenterPayload({
    now,
    subjects: [
      {
        id: "sub-midnight-today",
        name: "linear algebra",
        examDate: new Date("2026-12-13T00:00:00.000Z"),
        topics: [{ status: "PENDING" }],
      },
    ],
    subscription: { tier: "FREE", creditsRemaining: 10, monthlyCredits: 10 },
  });

  assert.ok(payload.upcomingExam);
  assert.strictEqual(payload.upcomingExam.isToday, true);
  assert.strictEqual(payload.upcomingExam.hoursRemaining, 0);
  assert.strictEqual(payload.upcomingExam.countdownLabel, "Today");
  assert.ok(!payload.upcomingExam.countdownLabel.includes("0h"));
});

test("8. Production hardening contracts: flashcard review, cron timingSafeEqual/GET, credential masking, and cache isolation", () => {
  const root = process.cwd();

  // Flashcard review uses updateMany + clears stale topicId
  const reviewRoute = fs.readFileSync(
    path.join(root, "app/api/flashcards/review/route.ts"),
    "utf8"
  );
  assert.ok(reviewRoute.includes("prisma.topic.updateMany"));
  assert.ok(reviewRoute.includes("topicUpdate.count === 0"));
  assert.ok(!reviewRoute.includes("prisma.topic.update("));

  // Cron billing & reconcile-credits both trim CRON_SECRET and use timingSafeEqual; billing exports GET
  const cronBilling = fs.readFileSync(path.join(root, "app/api/cron/billing/route.ts"), "utf8");
  assert.ok(cronBilling.includes("export async function GET"));
  assert.ok(cronBilling.includes("process.env.CRON_SECRET?.trim()"));
  assert.ok(cronBilling.includes("timingSafeEqual"));

  const cronReconcile = fs.readFileSync(
    path.join(root, "app/api/cron/reconcile-credits/route.ts"),
    "utf8"
  );
  assert.ok(cronReconcile.includes("process.env.CRON_SECRET?.trim()"));
  assert.ok(cronReconcile.includes("timingSafeEqual"));

  // test-db-guard masks passwords in error messages
  const masked = maskDatabaseUrl("postgresql://postgres:SuperSecretPass123@db.example.supabase.co:5432/postgres");
  assert.ok(!masked.includes("SuperSecretPass123"), "Password must be redacted");
  assert.ok(masked.includes("***"), "Masked URL must replace password with ***");

  // NotificationCenter & Settings invoke clearNotificationCache
  const centerContent = fs.readFileSync(
    path.join(root, "components/layout/notification-center.tsx"),
    "utf8"
  );
  assert.ok(centerContent.includes("export function clearNotificationCache"));
  assert.ok(centerContent.includes("sharedCacheByUser"));
  const settingsContent = fs.readFileSync(path.join(root, "app/(app)/settings/page.tsx"), "utf8");
  assert.ok(settingsContent.includes("clearNotificationCache"));
});

console.log("\n==================================================");
console.log(`NOTIFICATION CENTER SUMMARY: ${passed} PASSED, ${failed} FAILED`);
console.log("==================================================");

if (failed > 0) {
  process.exit(1);
}
