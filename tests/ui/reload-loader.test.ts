/**
 * tests/ui/reload-loader.test.ts
 *
 * Fast unit tests for the reload-only single-cycle loading screen gate:
 * 1. Navigation type detection (strictly "reload" / legacy type === 1).
 * 2. prefers-reduced-motion and alreadyHandled (Strict Mode) skip logic.
 * 3. Single-cycle duration cap (<= 2.5s) and failsafe offset (+400ms).
 * 4. Controller idempotency across animationend, cycle timer, and hard failsafe.
 * 5. Root layout mounts non-blocking SSR children alongside ReloadLoader + bootstrap script.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  MAX_RELOAD_LOADER_HOLD_MS,
  RAW_LOADER_CYCLE_MS,
  RELOAD_LOADER_CYCLE_MS,
  RELOAD_LOADER_FADE_MS,
  RELOAD_LOADER_FAILSAFE_MS,
  createReloadLoaderController,
  getReloadLoaderDurations,
  isReloadNavigation,
  shouldPlayReloadLoader,
} from "../../lib/ui/reload-loader";

function createFakeTimers() {
  let nextId = 1;
  const tasks = new Map<number, { fn: () => void; at: number }>();
  let now = 0;

  return {
    setTimer(fn: () => void, ms: number) {
      const id = nextId++;
      tasks.set(id, { fn, at: now + ms });
      return id;
    },
    clearTimer(handle: unknown) {
      tasks.delete(handle as number);
    },
    advance(ms: number) {
      const target = now + ms;
      while (true) {
        let earliestId: number | null = null;
        let earliestAt = Infinity;
        for (const [id, task] of tasks.entries()) {
          if (task.at <= target && task.at < earliestAt) {
            earliestAt = task.at;
            earliestId = id;
          }
        }
        if (earliestId === null) break;
        const task = tasks.get(earliestId)!;
        tasks.delete(earliestId);
        now = task.at;
        task.fn();
      }
      now = target;
    },
    pendingCount() {
      return tasks.size;
    },
  };
}

function run() {
  console.log("==================================================");
  console.log("RUNNING RELOAD-ONLY LOADER GATE UNIT TESTS");
  console.log("==================================================\n");

  // 1. Navigation type detection
  assert.equal(isReloadNavigation([{ type: "reload" }]), true);
  assert.equal(isReloadNavigation([{ type: "navigate" }]), false);
  assert.equal(isReloadNavigation([{ type: "back_forward" }]), false);
  assert.equal(isReloadNavigation([{ type: "prerender" }]), false);
  assert.equal(isReloadNavigation([], 1), true);
  assert.equal(isReloadNavigation([], 0), false);
  assert.equal(isReloadNavigation([{ type: "navigate" }], 1), false, "Navigation Timing v2 takes precedence");
  console.log("TEST [1. Strict reload navigation detection] ... PASSED");

  // 2. Reduced motion & once-per-load guard
  assert.equal(
    shouldPlayReloadLoader({ navEntries: [{ type: "reload" }], prefersReducedMotion: false, alreadyHandled: false }),
    true
  );
  assert.equal(
    shouldPlayReloadLoader({ navEntries: [{ type: "reload" }], prefersReducedMotion: true, alreadyHandled: false }),
    false
  );
  assert.equal(
    shouldPlayReloadLoader({ navEntries: [{ type: "reload" }], prefersReducedMotion: false, alreadyHandled: true }),
    false
  );
  assert.equal(
    shouldPlayReloadLoader({ navEntries: [{ type: "navigate" }], prefersReducedMotion: false, alreadyHandled: false }),
    false
  );
  console.log("TEST [2. Reduced-motion & once-per-load skip guards] ... PASSED");

  // 3. Duration cap & failsafe math
  assert.equal(RAW_LOADER_CYCLE_MS, 1800);
  assert.ok(RELOAD_LOADER_CYCLE_MS <= MAX_RELOAD_LOADER_HOLD_MS);
  assert.equal(RELOAD_LOADER_FAILSAFE_MS, RELOAD_LOADER_CYCLE_MS + 400);
  assert.ok(RELOAD_LOADER_FADE_MS >= 250 && RELOAD_LOADER_FADE_MS <= 300);

  const capped = getReloadLoaderDurations(5000);
  assert.equal(capped.cycleMs, 2500);
  assert.equal(capped.failsafeMs, 2900);
  console.log("TEST [3. Cycle duration, 2.5s cap, and failsafe timing] ... PASSED");

  // 4. Controller: animationend triggers fade once, ignores subsequent timers
  {
    const timers = createFakeTimers();
    let fadeCount = 0;
    let doneCount = 0;
    const ctrl = createReloadLoaderController({
      cycleMs: 1800,
      failsafeMs: 2200,
      fadeMs: 280,
      onFadeStart: () => fadeCount++,
      onDone: () => doneCount++,
      timers,
    });
    ctrl.start();
    ctrl.start(); // idempotent start
    assert.equal(ctrl.getPhase(), "active");

    timers.advance(1790);
    ctrl.notifyAnimationEnd();
    assert.equal(ctrl.getPhase(), "fading");
    assert.equal(fadeCount, 1);
    assert.equal(doneCount, 0);

    // Extra animationend / cycle / failsafe must not re-fire fade
    ctrl.notifyAnimationEnd();
    timers.advance(279);
    assert.equal(doneCount, 0);
    timers.advance(1);
    assert.equal(ctrl.getPhase(), "done");
    assert.equal(doneCount, 1);
    assert.equal(fadeCount, 1);
    assert.equal(timers.pendingCount(), 0);
  }

  // 5. Controller: hard failsafe dismisses when animation never emits animationend
  {
    const timers = createFakeTimers();
    let fadeCount = 0;
    let doneCount = 0;
    const ctrl = createReloadLoaderController({
      cycleMs: 9999, // simulate delayed cycle timer
      failsafeMs: 2200,
      fadeMs: 280,
      onFadeStart: () => fadeCount++,
      onDone: () => doneCount++,
      timers,
    });
    ctrl.start();
    timers.advance(2200);
    assert.equal(fadeCount, 1);
    assert.equal(ctrl.getPhase(), "fading");
    timers.advance(280);
    assert.equal(doneCount, 1);
    assert.equal(ctrl.getPhase(), "done");
    assert.equal(timers.pendingCount(), 0);
  }
  console.log("TEST [4. Idempotent single-cycle & hard failsafe controller] ... PASSED");

  // 6. Root layout non-blocking SSR contract & CSS frame-0 gating
  const layoutSrc = fs.readFileSync(path.resolve("app/layout.tsx"), "utf8");
  const globalsCss = fs.readFileSync(path.resolve("app/globals.css"), "utf8");
  assert.ok(layoutSrc.includes("RELOAD_BOOTSTRAP_SCRIPT"));
  assert.ok(layoutSrc.includes("<ReloadLoader />"));
  assert.ok(layoutSrc.includes("{children}"));
  assert.ok(globalsCss.includes('html[data-outstand-reload="active"] .outstand-reload-overlay'));
  assert.ok(globalsCss.includes("animation: outstand-mark-draw 1.8s cubic-bezier(0.4, 0, 0.2, 1) 1 forwards;"));
  assert.ok(globalsCss.includes("animation: outstand-progress-sweep 1.8s ease-in-out 1 forwards;"));
  console.log("TEST [5. Root layout non-blocking SSR & frame-0 CSS gate] ... PASSED");

  console.log("\n=== ALL RELOAD-ONLY LOADER GATE TESTS PASSED ===");
}

run();
