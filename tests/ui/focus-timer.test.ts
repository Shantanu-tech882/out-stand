import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  DISTRACTION_DEBOUNCE_MS,
  FOCUS_PRESETS,
  MAX_AWAY_MS,
  MAX_DISTRACTIONS,
  RELAX_COMPLETE_NOTIFICATION,
  RELAX_PRESETS,
  computeRemainingMs,
  computeRemainingSeconds,
  createInitialFocusState,
  evaluateHiddenDistraction,
  evaluateVisibleReturn,
  formatAwayDuration,
  formatCountdown,
  getFocusPresetTagline,
  rehydrateFocusState,
  serializeFocusState,
  shouldTriggerDistraction,
  validateCustomDuration,
  type PersistedFocusTimerState,
} from "@/lib/focus/focus-timer";

function run() {
  console.log("==================================================");
  console.log("RUNNING PERSISTENT FOCUS TIMER TESTS");
  console.log("==================================================\n");

  // 1. Recommended presets, taglines & custom duration bounds
  {
    assert.deepStrictEqual(
      FOCUS_PRESETS.map((p) => [p.minutes, p.label, p.tagline]),
      [
        [30, "30 min", "1 topic, fast learner"],
        [60, "60 min", "Dedicated topic focus"],
        [120, "2 hrs", "Deep focus"],
        [180, "3 hrs", "No distraction, just stay focused"],
      ]
    );
    assert.deepStrictEqual(
      RELAX_PRESETS.map((p) => p.minutes),
      [5, 15, 20]
    );
    assert.strictEqual(getFocusPresetTagline(120), "Deep focus");
    assert.strictEqual(getFocusPresetTagline(45), "Custom focus session");

    // Custom Focus bounds: 5..240
    assert.deepStrictEqual(validateCustomDuration("5", "focus"), { ok: true, minutes: 5 });
    assert.deepStrictEqual(validateCustomDuration("240", "focus"), { ok: true, minutes: 240 });
    assert.strictEqual(validateCustomDuration("4", "focus").ok, false);
    assert.strictEqual(validateCustomDuration("241", "focus").ok, false);
    assert.strictEqual(validateCustomDuration("45.5", "focus").ok, false);
    assert.strictEqual(validateCustomDuration("", "focus").ok, false);

    // Custom Relax bounds: 1..60
    assert.deepStrictEqual(validateCustomDuration("1", "break"), { ok: true, minutes: 1 });
    assert.deepStrictEqual(validateCustomDuration("60", "break"), { ok: true, minutes: 60 });
    assert.strictEqual(validateCustomDuration("0", "break").ok, false);
    assert.strictEqual(validateCustomDuration("61", "break").ok, false);
  }
  console.log("TEST [1. Presets, taglines & custom Focus/Relax bounds] ... PASSED");

  // 2. Wall-clock remaining time & H:MM:SS / MM:SS formatting
  {
    const start = 1_700_000_000_000;
    const endsAt = start + 180 * 60_000; // 3 hrs
    const running = {
      ...createInitialFocusState(180, "focus"),
      status: "running" as const,
      remainingMs: 180 * 60_000,
      endsAt,
    };

    assert.strictEqual(formatCountdown(0), "00:00");
    assert.strictEqual(formatCountdown(59), "00:59");
    assert.strictEqual(formatCountdown(1800), "30:00");
    assert.strictEqual(formatCountdown(3600), "60:00");
    assert.strictEqual(formatCountdown(3601), "1:00:01");
    assert.strictEqual(formatCountdown(7200), "2:00:00");
    assert.strictEqual(formatCountdown(10800), "3:00:00");

    // 45m 12.2s elapsed while throttled
    const afterThrottle = start + (45 * 60 + 12) * 1000 + 200;
    const remaining = computeRemainingMs(running, afterThrottle);
    assert.strictEqual(formatCountdown(computeRemainingSeconds(remaining)), "2:14:48");

    // Past deadline clamps cleanly to 0
    assert.strictEqual(computeRemainingMs(running, endsAt + 10_000), 0);

    // Paused state ignores wall clock
    const paused = {
      ...createInitialFocusState(30, "focus"),
      status: "paused" as const,
      remainingMs: 600_000,
      endsAt: null,
    };
    assert.strictEqual(computeRemainingMs(paused, start + 999_999), 600_000);
  }
  console.log("TEST [2. Wall-clock remaining time & MM:SS / H:MM:SS formatting] ... PASSED");

  // 3. Serialization, rehydration & >120s away reset on reload
  {
    const now = 1_700_000_000_000;
    const runningState = {
      ...createInitialFocusState(120, "focus"),
      status: "running" as const,
      endsAt: now + 90 * 60_000,
      remainingMs: 90 * 60_000,
      selectedTaskId: "task-123",
      selectedTaskLabel: "Today — Math: Calculus (120 min)",
      distractionCount: 2,
      awayStartedAt: now - 10_000,
      lastDistractionNotifiedAt: now - 10_000,
      completionPersisted: false,
    };

    // Survives reload when away <= 120_000ms (exact boundary)
    const atExactLimit = rehydrateFocusState(
      serializeFocusState(runningState),
      runningState.awayStartedAt! + MAX_AWAY_MS
    );
    assert.ok(atExactLimit);
    assert.strictEqual(atExactLimit.resetWhileAway, null);
    assert.strictEqual(atExactLimit.state.status, "running");
    assert.strictEqual(atExactLimit.state.distractionCount, 2);

    // Resets on reload when away > 120_000ms
    const overLimit = rehydrateFocusState(
      serializeFocusState(runningState),
      runningState.awayStartedAt! + MAX_AWAY_MS + 1
    );
    assert.ok(overLimit);
    assert.strictEqual(overLimit.resetWhileAway, "away_timeout");
    assert.strictEqual(overLimit.expiredWhileAway, false);
    assert.strictEqual(overLimit.state.status, "idle");
    assert.strictEqual(overLimit.state.resetReason, "away_timeout");
    assert.strictEqual(overLimit.state.distractionCount, 0);
    assert.strictEqual(overLimit.state.remainingMs, 120 * 60_000);
    assert.strictEqual(overLimit.state.selectedTaskId, "task-123");

    // Expired normally when awayStartedAt is null
    const expiredRaw = serializeFocusState({
      ...runningState,
      awayStartedAt: null,
      endsAt: now + 5_000,
    });
    const expired = rehydrateFocusState(expiredRaw, now + 10_000);
    assert.ok(expired);
    assert.strictEqual(expired.expiredWhileAway, true);
    assert.strictEqual(expired.resetWhileAway, null);
    assert.strictEqual(expired.state.status, "completed");
    assert.strictEqual(expired.state.remainingMs, 0);

    // Corrupt / wrong-version / out-of-range payloads return null safely
    assert.strictEqual(rehydrateFocusState(null, now), null);
    assert.strictEqual(rehydrateFocusState("{bad-json", now), null);
    assert.strictEqual(
      rehydrateFocusState(JSON.stringify({ ...runningState, version: 99 }), now),
      null
    );
    assert.strictEqual(
      rehydrateFocusState(JSON.stringify({ ...runningState, durationMinutes: 241 }), now),
      null
    );
    assert.strictEqual(
      rehydrateFocusState(
        JSON.stringify({ ...createInitialFocusState(15, "break"), durationMinutes: 61 }),
        now
      ),
      null
    );
  }
  console.log("TEST [3. Rehydration, 120s boundary & corrupt-payload safety] ... PASSED");

  // 4. Strict distraction warnings (1..5), final warning (5/5), full reset on #6, debounce (2s)
  {
    const t0 = 1_700_000_000_000;
    let state: PersistedFocusTimerState = {
      ...createInitialFocusState(60, "focus"),
      status: "running",
      endsAt: t0 + 60 * 60_000,
      selectedTaskId: "task-1",
    };

    // Debounce check (< 2s ignored)
    const first = evaluateHiddenDistraction(state, t0);
    assert.strictEqual(first.action, "warn");
    assert.strictEqual(first.distractionCount, 1);
    assert.strictEqual(first.remainingDistractions, 4);
    assert.strictEqual(first.notification.title, "Don't get distracted");
    assert.ok(first.notification.body.includes("1/5 (4 left)"));
    assert.ok(first.notification.body.includes("120s"));

    const tooSoon = evaluateHiddenDistraction(
      first.nextState,
      t0 + DISTRACTION_DEBOUNCE_MS - 1
    );
    assert.strictEqual(tooSoon.action, "none");

    // Walk distractions 2..5 and verify return math
    state = first.nextState;
    for (let expectedCount = 2; expectedCount <= MAX_DISTRACTIONS; expectedCount++) {
      const hiddenAt = t0 + expectedCount * 5_000;
      const hiddenRes = evaluateHiddenDistraction(state, hiddenAt);
      assert.strictEqual(hiddenRes.action, "warn");
      assert.strictEqual(hiddenRes.distractionCount, expectedCount);
      assert.strictEqual(hiddenRes.remainingDistractions, MAX_DISTRACTIONS - expectedCount);
      if (expectedCount === MAX_DISTRACTIONS) {
        assert.ok(hiddenRes.notification.body.includes("Final warning (5/5)"));
        assert.ok(hiddenRes.notification.body.includes("0 distractions left"));
      }

      const returnedAt = hiddenAt + 35_000;
      const ret = evaluateVisibleReturn(hiddenRes.nextState, returnedAt);
      assert.strictEqual(ret.action, "warn");
      assert.strictEqual(ret.awaySeconds, 35);
      assert.strictEqual(ret.remainingAwaySeconds, 85);
      assert.strictEqual(ret.remainingDistractions, MAX_DISTRACTIONS - expectedCount);
      assert.ok(ret.bannerMessage.includes("35s"));
      assert.ok(ret.bannerMessage.includes("85s under the 120s limit"));
      if (expectedCount === MAX_DISTRACTIONS) {
        assert.strictEqual(ret.isFinalWarning, true);
        assert.ok(ret.bannerMessage.includes("next distraction resets your timer"));
      }
      state = ret.nextState;
    }

    // 6th distraction (> 5) triggers IMMEDIATE full reset
    const sixth = evaluateHiddenDistraction(state, t0 + 100_000);
    assert.strictEqual(sixth.action, "reset");
    assert.strictEqual(sixth.nextState.status, "idle");
    assert.strictEqual(sixth.nextState.resetReason, "max_distractions");
    assert.strictEqual(sixth.nextState.distractionCount, 0);
    assert.strictEqual(sixth.nextState.remainingMs, 60 * 60_000);
    assert.strictEqual(sixth.notification.title, "Focus timer reset");
    assert.ok(sixth.notification.body.includes("exceeded 5 distractions"));

    // Returning after > 120s away triggers full reset
    const warnBeforeAway = evaluateHiddenDistraction(
      {
        ...createInitialFocusState(60, "focus"),
        status: "running" as const,
        endsAt: t0 + 60 * 60_000,
      },
      t0
    );
    assert.strictEqual(warnBeforeAway.action, "warn");
    const exact120Return = evaluateVisibleReturn(warnBeforeAway.nextState, t0 + MAX_AWAY_MS);
    assert.strictEqual(exact120Return.action, "warn", "Exactly 120s away must survive");
    const over120Return = evaluateVisibleReturn(warnBeforeAway.nextState, t0 + MAX_AWAY_MS + 1);
    assert.strictEqual(over120Return.action, "reset", "> 120s away must reset timer");
    assert.strictEqual(over120Return.nextState.resetReason, "away_timeout");
    assert.strictEqual(over120Return.nextState.status, "idle");

    // Zero distractions/resets during Relax (break), paused, or idle
    for (const nonFocusState of [
      { ...createInitialFocusState(15, "break"), status: "running" as const, endsAt: t0 + 900_000 },
      { ...createInitialFocusState(30, "focus"), status: "paused" as const, endsAt: null },
      createInitialFocusState(30, "focus"),
    ]) {
      assert.strictEqual(evaluateHiddenDistraction(nonFocusState, t0).action, "none");
      assert.strictEqual(
        evaluateVisibleReturn({ ...nonFocusState, awayStartedAt: t0 - 300_000 }, t0).action,
        "none"
      );
      assert.strictEqual(
        shouldTriggerDistraction({
          status: nonFocusState.status,
          mode: nonFocusState.mode,
          visibilityState: "hidden",
          lastNotifiedAt: null,
          now: t0,
        }),
        false
      );
    }
  }
  console.log("TEST [4. Distractions 1..5, reset on #6, >120s reset & Relax/Paused guards] ... PASSED");

  // 5. Formatting helper
  {
    assert.strictEqual(formatAwayDuration(400), "1s");
    assert.strictEqual(formatAwayDuration(14_600), "15s");
    assert.strictEqual(formatAwayDuration(60_000), "1m");
    assert.strictEqual(formatAwayDuration(65_000), "1m 05s");
  }
  console.log("TEST [5. Away duration formatting] ... PASSED");

  // 6. Contracts: Relax notification, Wake Lock, TopBar pill, backend limit
  {
    assert.strictEqual(RELAX_COMPLETE_NOTIFICATION.title, "Feel fresh, start best");

    const providerSrc = fs.readFileSync(
      path.resolve("components/providers/focus-timer-provider.tsx"),
      "utf8"
    );
    assert.ok(
      providerSrc.includes("RELAX_COMPLETE_NOTIFICATION") &&
        providerSrc.includes("outstand-relax-complete") &&
        providerSrc.includes("wakeLock") &&
        providerSrc.includes("showNotification") &&
        providerSrc.includes("new Notification("),
      "Provider must send Relax completion alert, manage Wake Lock, and support SW + desktop notifications"
    );
    assert.ok(
      providerSrc.includes("evaluateHiddenDistraction") &&
        providerSrc.includes("evaluateVisibleReturn") &&
        providerSrc.includes("MAX_AWAY_MS"),
      "Provider must enforce distraction limits and away timeout reset"
    );

    const focusClientSrc = fs.readFileSync(
      path.resolve("app/(app)/focus/focus-client.tsx"),
      "utf8"
    );
    assert.ok(
      focusClientSrc.includes("FOCUS_PRESETS") &&
        focusClientSrc.includes("RELAX_PRESETS") &&
        focusClientSrc.includes("validateCustomDuration") &&
        focusClientSrc.includes('notificationPermission === "denied"'),
      "FocusClient must render Focus/Relax presets, custom duration validation, and denied-notification hint"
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

    const swSrc = fs.readFileSync(path.resolve("public/sw.js"), "utf8");
    assert.ok(
      swSrc.includes('self.addEventListener("notificationclick"') &&
        swSrc.includes('self.clients.openWindow("/focus")'),
      "sw.js notificationclick listener must remain intact"
    );
  }
  console.log("TEST [6. Relax alert, Wake Lock, FocusClient, TopBar & sw.js contracts] ... PASSED");

  console.log("\n=== ALL PERSISTENT FOCUS TIMER TESTS PASSED ===");
}

run();
