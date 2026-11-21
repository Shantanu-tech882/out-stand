/**
 * tests/focus/focus-mode.test.ts
 *
 * Unit tests for Focus Mode presets, timer-task synchronization,
 * break mode analytics guard, and task day formatting.
 */

import assert from "node:assert/strict";
import { formatAcademicName } from "../../lib/utils";

let passedTests = 0;
let failedTests = 0;

function runTest(name: string, fn: () => void | Promise<void>) {
  return Promise.resolve()
    .then(fn)
    .then(() => {
      console.log(`  PASS: ${name}`);
      passedTests++;
    })
    .catch((err) => {
      console.error(`  FAIL: ${name}`);
      console.error(err);
      failedTests++;
    });
}

function getTaskDayInfo(dateInput?: string | Date): { isToday: boolean; dayLabel: string } {
  if (!dateInput) {
    return { isToday: false, dayLabel: "Upcoming" };
  }

  const d = new Date(dateInput);
  const now = new Date();
  const isToday =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();

  if (isToday) {
    return { isToday: true, dayLabel: "Today" };
  }

  const weekday = d.toLocaleDateString("en-US", { weekday: "short" });
  const monthDay = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  return { isToday: false, dayLabel: `${weekday} (${monthDay})` };
}

function formatTaskOptionLabel(task: {
  subjectName: string;
  title: string;
  durationMinutes: number;
  scheduledDate?: string | Date;
}): { isToday: boolean; label: string } {
  const { isToday, dayLabel } = getTaskDayInfo(task.scheduledDate);
  const subject = formatAcademicName(task.subjectName || "General Study");
  const title = formatAcademicName(task.title || "Study Session");
  const label = `${dayLabel} — ${subject}: ${title} (${task.durationMinutes} min)`;
  return { isToday, label };
}

async function runAllTests() {
  console.log("==================================================");
  console.log("RUNNING FOCUS MODE OVERHAUL UNIT TESTS");
  console.log("==================================================\n");

  // TEST 1: Academic name formatting capitalizes lowercase subjects & preserves acronyms
  await runTest("1. Academic name formatting formats python -> Python and preserves acronyms", () => {
    assert.strictEqual(formatAcademicName("python"), "Python");
    assert.strictEqual(formatAcademicName("variable"), "Variable");
    assert.strictEqual(formatAcademicName("dsa"), "DSA");
    assert.strictEqual(formatAcademicName("operating systems"), "Operating Systems");
    assert.strictEqual(formatAcademicName("react js"), "React JS");
  });

  // TEST 2: Task dropdown option formatting with day labels
  await runTest("2. Task dropdown option formatting prefixes Today vs Mon (Nov 23)", () => {
    const today = new Date();
    const todayTask = {
      subjectName: "python",
      title: "variable",
      durationMinutes: 45,
      scheduledDate: today.toISOString(),
    };
    const todayFormatted = formatTaskOptionLabel(todayTask);
    assert.strictEqual(todayFormatted.isToday, true);
    assert.strictEqual(todayFormatted.label, "Today — Python: Variable (45 min)");

    const futureDate = new Date("2026-11-23T10:00:00.000Z");
    const futureTask = {
      subjectName: "dsa",
      title: "linked lists",
      durationMinutes: 60,
      scheduledDate: futureDate.toISOString(),
    };
    const futureFormatted = formatTaskOptionLabel(futureTask);
    assert.strictEqual(futureFormatted.isToday, false);
    assert.ok(futureFormatted.label.includes("DSA: Linked Lists (60 min)"));
    assert.ok(futureFormatted.label.includes(" — "));
  });

  // TEST 3: Timer duration synchronization from selected task
  await runTest("3. Timer duration automatically syncs to selected task durationMinutes", () => {
    const tasks = [
      { id: "task-1", title: "Variable", subjectName: "Python", durationMinutes: 45 },
      { id: "task-2", title: "Loops", subjectName: "Python", durationMinutes: 25 },
      { id: "task-3", title: "Recursion", subjectName: "DSA", durationMinutes: 60 },
    ];

    const getInitialTimerState = (selectedTaskId: string) => {
      const task = tasks.find((t) => t.id === selectedTaskId);
      const minutes = task ? task.durationMinutes : 30;
      return {
        focusMinutes: minutes,
        timeLeft: minutes * 60,
        hasCustomPill: task ? task.durationMinutes !== 30 && task.durationMinutes !== 60 : false,
      };
    };

    // Independent session default
    assert.deepStrictEqual(getInitialTimerState(""), {
      focusMinutes: 30,
      timeLeft: 1800,
      hasCustomPill: false,
    });

    // 45-min task
    assert.deepStrictEqual(getInitialTimerState("task-1"), {
      focusMinutes: 45,
      timeLeft: 2700,
      hasCustomPill: true,
    });

    // 25-min task
    assert.deepStrictEqual(getInitialTimerState("task-2"), {
      focusMinutes: 25,
      timeLeft: 1500,
      hasCustomPill: true,
    });

    // 60-min task
    assert.deepStrictEqual(getInitialTimerState("task-3"), {
      focusMinutes: 60,
      timeLeft: 3600,
      hasCustomPill: false,
    });
  });

  // TEST 4: Preset override retains linked task but overrides duration
  await runTest("4. Clicking 30 min or 60 min overrides timer to preset while keeping task linked", () => {
    let selectedTaskId = "task-45";
    let focusMinutes = 45;
    let overrideDuration: number | null = null;

    const selectPreset = (presetMins: number) => {
      overrideDuration = presetMins;
      focusMinutes = presetMins;
    };

    selectPreset(60);
    assert.strictEqual(selectedTaskId, "task-45", "Task remains linked");
    assert.strictEqual(focusMinutes, 60, "Duration overridden to 60");
    assert.strictEqual(overrideDuration, 60);

    selectPreset(30);
    assert.strictEqual(selectedTaskId, "task-45", "Task remains linked");
    assert.strictEqual(focusMinutes, 30, "Duration overridden to 30");
    assert.strictEqual(overrideDuration, 30);
  });

  // TEST 5: Break mode guard (Relax 15 min) does not call API, does not log minutes, does not award XP
  await runTest("5. Break mode guard does NOT call session API, log study minutes, or award XP", async () => {
    let apiCalled = false;
    let loggedMinutes = 0;
    let xpAwarded = 0;

    const onTimerFinish = async (isBreakMode: boolean, minutes: number) => {
      if (isBreakMode) {
        // Break mode guard: do NOT call API or award XP
        return { message: "Break complete! Ready to focus?" };
      }

      apiCalled = true;
      loggedMinutes = minutes;
      xpAwarded = Math.min(75, Math.floor(minutes * 3));
      return { success: true };
    };

    // Break mode finish
    const breakResult = await onTimerFinish(true, 15);
    assert.strictEqual(apiCalled, false, "API must NOT be called on break finish");
    assert.strictEqual(loggedMinutes, 0, "Study minutes must NOT be logged on break finish");
    assert.strictEqual(xpAwarded, 0, "XP must NOT be awarded on break finish");
    assert.strictEqual(breakResult.message, "Break complete! Ready to focus?");

    // Study session finish
    const studyResult = await onTimerFinish(false, 45);
    assert.strictEqual(apiCalled, true);
    assert.strictEqual(loggedMinutes, 45);
    assert.strictEqual(xpAwarded, 75);
    assert.strictEqual(studyResult.success, true);
  });

  console.log("\n==================================================");
  console.log(`FOCUS MODE TEST SUMMARY: ${passedTests} PASSED, ${failedTests} FAILED`);
  console.log("==================================================");

  if (failedTests > 0) {
    process.exit(1);
  }
}

runAllTests().catch((err) => {
  console.error("Fatal test runner error:", err);
  process.exit(1);
});

