import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  DISTRACTION_COOLDOWN_MS,
  computeRemainingMs,
  computeRemainingSeconds,
  createInitialFocusState,
  formatAwayDuration,
  formatCountdown,
  rehydrateFocusState,
  serializeFocusState,
  shouldTriggerDistraction,
} from "@/lib/focus/focus-timer";

function run() {
  console.log("==================================================");
  console.log("RUNNING PERSISTENT FOCUS TIMER TESTS");
  console.log("==================================================\n");

  // 1. Wall-clock remaining time immune to throttled background ticks
  {
    const start = 1_700_000_000_000;
    const endsAt = start + 30 * 60_000; // 30 min
    const running = {
      ...createInitialFocusState(30),
      status: "running" as const,
      remainingMs: 30 * 60_000,
      endsAt,
    };

    // Immediate
    assert.strictEqual(computeRemainingMs(running, start), 1_800_000);
    assert.strictEqual(computeRemainingSeconds(1_800_000), 1800);
    assert.strictEqual(formatCountdown(1800), "30:00");

    // Simulate 12 minutes 45.3 seconds passing while browser tab was throttled
    const afterThrottle = start + (12 * 60 + 45) * 1000 + 300;
    const remaining = computeRemainingMs(running, afterThrottle);
    assert.strictEqual(remaining, (17 * 60 + 14) * 1000 + 700);
    assert.strictEqual(computeRemainingSeconds(remaining), 17 * 60 + 15);
    assert.strictEqual(formatCountdown(computeRemainingSeconds(remaining)), "17:15");

    // Past deadline clamps cleanly to 0
    assert.strictEqual(computeRemainingMs(running, endsAt + 42_000), 0);
    assert.strictEqual(computeRemainingSeconds(0), 0);
    assert.strictEqual(formatCountdown(0), "00:00");

    // Paused state ignores wall clock
    const paused = {
      ...createInitialFocusState(30),
      status: "paused" as const,
      remainingMs: 600_000,
      endsAt: null,
    };
    assert.strictEqual(computeRemainingMs(paused, start + 999_999), 600_000);
  }
  console.log("TEST [1. Wall-clock remaining time & throttled-tab immunity] ... PASSED");

  // 2. Serialization & rehydration (running, paused, expired recovery, invalid payloads)
  {
    const now = 1_700_000_000_000;
    const runningState = {
      ...createInitialFocusState(45),
      status: "running" as const,
      endsAt: now + 10 * 60_000,
      remainingMs: 45 * 60_000,
      selectedTaskId: "task-123",
      selectedTaskLabel: "Today — Math: Calculus (45 min)",
      distractionCount: 2,
      awayStartedAt: now - 5_000,
      lastDistractionNotifiedAt: now - 5_000,
      completionPersisted: false,
    };

    const rawRunning = serializeFocusState(runningState);
    const midSession = rehydrateFocusState(rawRunning, now + 2 * 60_000);
    assert.ok(midSession, "Active running session must rehydrate");
    assert.strictEqual(midSession.expiredWhileAway, false);
    assert.strictEqual(midSession.state.status, "running");
    assert.strictEqual(midSession.state.remainingMs, 8 * 60_000);
    assert.strictEqual(midSession.state.selectedTaskId, "task-123");
    assert.strictEqual(midSession.state.distractionCount, 2);

    // Reload after endsAt passed -> expired recovery triggers completion once
    const expired = rehydrateFocusState(rawRunning, now + 15 * 60_000);
    assert.ok(expired, "Expired running session must rehydrate");
    assert.strictEqual(expired.expiredWhileAway, true);
    assert.strictEqual(expired.state.status, "completed");
    assert.strictEqual(expired.state.remainingMs, 0);
    assert.strictEqual(expired.state.endsAt, null);
    assert.strictEqual(expired.state.awayStartedAt, null);
    assert.strictEqual(expired.state.completionPersisted, false);

    // Already completed & persisted session must NOT re-trigger expiredWhileAway
    const alreadySaved = serializeFocusState({
      ...runningState,
      status: "completed",
      remainingMs: 0,
      endsAt: null,
      completionPersisted: true,
    });
    const reloadedCompleted = rehydrateFocusState(alreadySaved, now + 60_000);
    assert.ok(reloadedCompleted);
    assert.strictEqual(reloadedCompleted.expiredWhileAway, false);
    assert.strictEqual(reloadedCompleted.state.status, "completed");
    assert.strictEqual(reloadedCompleted.state.completionPersisted, true);

    // Paused session strips any stale endsAt
    const rawPaused = serializeFocusState({
      ...createInitialFocusState(30),
      status: "paused",
      remainingMs: 900_000,
      endsAt: now + 900_000,
    });
    const pausedRestored = rehydrateFocusState(rawPaused, now + 500_000);
    assert.ok(pausedRestored);
    assert.strictEqual(pausedRestored.expiredWhileAway, false);
    assert.strictEqual(pausedRestored.state.status, "paused");
    assert.strictEqual(pausedRestored.state.endsAt, null);
    assert.strictEqual(pausedRestored.state.remainingMs, 900_000);

    // Running state missing endsAt falls back safely to paused
    const missingEndsAt = serializeFocusState({
      ...createInitialFocusState(30),
      status: "running",
      remainingMs: 300_000,
      endsAt: null,
    });
    const safeFallback = rehydrateFocusState(missingEndsAt, now);
    assert.ok(safeFallback);
    assert.strictEqual(safeFallback.state.status, "paused");
    assert.strictEqual(safeFallback.state.remainingMs, 300_000);

    // Corrupt / wrong-version / out-of-range payloads safely return null
    assert.strictEqual(rehydrateFocusState(null, now), null);
    assert.strictEqual(rehydrateFocusState("{not-json", now), null);
    assert.strictEqual(
      rehydrateFocusState(JSON.stringify({ ...runningState, version: 99 }), now),
      null
    );
    assert.strictEqual(
      rehydrateFocusState(JSON.stringify({ ...runningState, durationMinutes: 0 }), now),
      null
    );
    assert.strictEqual(
      rehydrateFocusState(JSON.stringify({ ...runningState, durationMinutes: 5000 }), now),
      null
    );
  }
  console.log("TEST [2. Persistence serialization, rehydration & expired recovery] ... PASSED");

  // 3. Distraction guard conditions & cooldown
  {
    const t0 = 1_700_000_000_000;

    // Triggers on running focus when tab becomes hidden
    assert.strictEqual(
      shouldTriggerDistraction({
        status: "running",
        mode: "focus",
        visibilityState: "hidden",
        lastNotifiedAt: null,
        now: t0,
      }),
      true
    );

    // Suppressed within 20s cooldown
    assert.strictEqual(
      shouldTriggerDistraction({
        status: "running",
        mode: "focus",
        visibilityState: "hidden",
        lastNotifiedAt: t0,
        now: t0 + DISTRACTION_COOLDOWN_MS - 1,
      }),
      false
    );

    // Allowed again once cooldown elapses
    assert.strictEqual(
      shouldTriggerDistraction({
        status: "running",
        mode: "focus",
        visibilityState: "hidden",
        lastNotifiedAt: t0,
        now: t0 + DISTRACTION_COOLDOWN_MS,
      }),
      true
    );

    // Never triggers when visible, paused, idle, completed, or in break mode
    assert.strictEqual(
      shouldTriggerDistraction({
        status: "running",
        mode: "focus",
        visibilityState: "visible",
        lastNotifiedAt: null,
        now: t0,
      }),
      false
    );
    assert.strictEqual(
      shouldTriggerDistraction({
        status: "paused",
        mode: "focus",
        visibilityState: "hidden",
        lastNotifiedAt: null,
        now: t0,
      }),
      false
    );
    assert.strictEqual(
      shouldTriggerDistraction({
        status: "idle",
        mode: "focus",
        visibilityState: "hidden",
        lastNotifiedAt: null,
        now: t0,
      }),
      false
    );
    assert.strictEqual(
      shouldTriggerDistraction({
        status: "completed",
        mode: "focus",
        visibilityState: "hidden",
        lastNotifiedAt: null,
        now: t0,
      }),
      false
    );
    assert.strictEqual(
      shouldTriggerDistraction({
        status: "running",
        mode: "break",
        visibilityState: "hidden",
        lastNotifiedAt: null,
        now: t0,
      }),
      false
    );
  }
  console.log("TEST [3. Distraction guard conditions & 20s cooldown] ... PASSED");

  // 4. Away-duration formatting
  {
    assert.strictEqual(formatAwayDuration(400), "1s");
    assert.strictEqual(formatAwayDuration(14_600), "15s");
    assert.strictEqual(formatAwayDuration(60_000), "1m");
    assert.strictEqual(formatAwayDuration(65_000), "1m 05s");
    assert.strictEqual(formatAwayDuration(125_000), "2m 05s");
  }
  console.log("TEST [4. Away duration formatting] ... PASSED");

  // 5. Architecture & service-worker safety contracts
  {
    const appShellSrc = fs.readFileSync(
      path.resolve("components/layout/app-shell.tsx"),
      "utf8"
    );
    assert.ok(
      appShellSrc.includes("FocusTimerProvider"),
      "AppShell must mount FocusTimerProvider so timer survives route changes"
    );

    const topBarSrc = fs.readFileSync(
      path.resolve("components/layout/top-bar.tsx"),
      "utf8"
    );
    assert.ok(
      topBarSrc.includes("useFocusTimer") &&
        topBarSrc.includes('pathname !== "/focus"') &&
        topBarSrc.includes('href="/focus"'),
      "TopBar must render live Focus pill only when running/paused off /focus"
    );

    const focusClientSrc = fs.readFileSync(
      path.resolve("app/(app)/focus/focus-client.tsx"),
      "utf8"
    );
    assert.ok(
      focusClientSrc.includes("useFocusTimer") &&
        !focusClientSrc.includes("setInterval("),
      "FocusClient must delegate countdown state to FocusTimerProvider"
    );
    assert.ok(
      focusClientSrc.includes('notificationPermission === "denied"'),
      "FocusClient must show subtle hint when notifications are blocked"
    );

    const providerSrc = fs.readFileSync(
      path.resolve("components/providers/focus-timer-provider.tsx"),
      "utf8"
    );
    assert.ok(
      providerSrc.includes("navigator.serviceWorker.ready") &&
        providerSrc.includes("showNotification") &&
        providerSrc.includes("new Notification(") &&
        providerSrc.includes("Don't get distracted"),
      "FocusTimerProvider must deliver SW notification with desktop Notification fallback"
    );
    assert.ok(
      providerSrc.includes("visibilitychange") &&
        providerSrc.includes("FOCUS_TIMER_STORAGE_KEY"),
      "FocusTimerProvider must listen to visibilitychange and persist via FOCUS_TIMER_STORAGE_KEY"
    );

    const swSrc = fs.readFileSync(path.resolve("public/sw.js"), "utf8");
    assert.ok(
      swSrc.includes('const CACHE_NAME = "outstand-v5";') &&
        swSrc.includes('self.addEventListener("install"') &&
        swSrc.includes('self.addEventListener("activate"') &&
        swSrc.includes('self.addEventListener("fetch"') &&
        swSrc.includes('self.addEventListener("notificationclick"') &&
        swSrc.includes('self.clients.openWindow("/focus")'),
      "sw.js must preserve existing cache/fetch rules and add notificationclick handler"
    );
  }
  console.log("TEST [5. AppShell, TopBar, FocusClient & sw.js contracts] ... PASSED");

  console.log("\n=== ALL PERSISTENT FOCUS TIMER TESTS PASSED ===");
}

run();
