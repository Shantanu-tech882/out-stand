export const RAW_LOADER_CYCLE_MS = 1_800; // Matches .outstand-mark-ring & .outstand-progress-bar 1.8s cycle
export const MAX_RELOAD_LOADER_HOLD_MS = 2_500;
export const RELOAD_LOADER_CYCLE_MS = Math.min(
  RAW_LOADER_CYCLE_MS,
  MAX_RELOAD_LOADER_HOLD_MS
);
export const RELOAD_LOADER_FAILSAFE_OFFSET_MS = 400;
export const RELOAD_LOADER_FAILSAFE_MS =
  RELOAD_LOADER_CYCLE_MS + RELOAD_LOADER_FAILSAFE_OFFSET_MS;
export const RELOAD_LOADER_FADE_MS = 280;

export const RELOAD_BOOTSTRAP_ATTR = "data-outstand-reload";

export type ReloadLoaderPhase = "active" | "fading" | "done";

export interface NavigationEntryLike {
  type?: string;
}

export interface ReloadDecisionInput {
  navEntries?: ReadonlyArray<NavigationEntryLike> | null;
  legacyNavType?: number | null;
  prefersReducedMotion?: boolean;
  alreadyHandled?: boolean;
}

export function isReloadNavigation(
  navEntries?: ReadonlyArray<NavigationEntryLike> | null,
  legacyNavType?: number | null
): boolean {
  const firstType = navEntries?.[0]?.type;
  if (typeof firstType === "string") {
    return firstType === "reload";
  }
  return legacyNavType === 1;
}

export function shouldPlayReloadLoader(input: ReloadDecisionInput): boolean {
  if (input.alreadyHandled) return false;
  if (input.prefersReducedMotion) return false;
  return isReloadNavigation(input.navEntries, input.legacyNavType);
}

export function getReloadLoaderDurations(rawCycleMs: number = RAW_LOADER_CYCLE_MS): {
  cycleMs: number;
  failsafeMs: number;
  fadeMs: number;
} {
  const cycleMs = Math.min(
    MAX_RELOAD_LOADER_HOLD_MS,
    Math.max(0, Math.round(rawCycleMs))
  );
  return {
    cycleMs,
    failsafeMs: cycleMs + RELOAD_LOADER_FAILSAFE_OFFSET_MS,
    fadeMs: RELOAD_LOADER_FADE_MS,
  };
}

export interface ReloadTimerApi {
  setTimer: (fn: () => void, ms: number) => unknown;
  clearTimer: (handle: unknown) => void;
}

export interface ReloadLoaderController {
  start: () => void;
  notifyAnimationEnd: () => void;
  cancel: () => void;
  getPhase: () => ReloadLoaderPhase;
}

/**
 * Pure deterministic controller ensuring exactly one fade-out transition
 * triggered by whichever arrives first: animationend, single-cycle timer,
 * or hard failsafe timer.
 */
export function createReloadLoaderController(params: {
  cycleMs?: number;
  failsafeMs?: number;
  fadeMs?: number;
  onFadeStart: () => void;
  onDone: () => void;
  timers?: ReloadTimerApi;
}): ReloadLoaderController {
  const cycleMs = params.cycleMs ?? RELOAD_LOADER_CYCLE_MS;
  const failsafeMs = params.failsafeMs ?? cycleMs + RELOAD_LOADER_FAILSAFE_OFFSET_MS;
  const fadeMs = params.fadeMs ?? RELOAD_LOADER_FADE_MS;
  const timers: ReloadTimerApi = params.timers ?? {
    setTimer: (fn, ms) => globalThis.setTimeout(fn, ms),
    clearTimer: (handle) => globalThis.clearTimeout(handle as ReturnType<typeof setTimeout>),
  };

  let phase: ReloadLoaderPhase = "active";
  let started = false;
  let cycleHandle: unknown = null;
  let failsafeHandle: unknown = null;
  let fadeHandle: unknown = null;

  const clearWaitTimers = () => {
    if (cycleHandle !== null) {
      timers.clearTimer(cycleHandle);
      cycleHandle = null;
    }
    if (failsafeHandle !== null) {
      timers.clearTimer(failsafeHandle);
      failsafeHandle = null;
    }
  };

  const finish = () => {
    if (phase === "done") return;
    phase = "done";
    clearWaitTimers();
    if (fadeHandle !== null) {
      timers.clearTimer(fadeHandle);
      fadeHandle = null;
    }
    params.onDone();
  };

  const beginFade = () => {
    if (phase !== "active") return;
    phase = "fading";
    clearWaitTimers();
    params.onFadeStart();
    fadeHandle = timers.setTimer(finish, fadeMs);
  };

  return {
    start() {
      if (started) return;
      started = true;
      cycleHandle = timers.setTimer(beginFade, cycleMs);
      failsafeHandle = timers.setTimer(beginFade, failsafeMs);
    },
    notifyAnimationEnd() {
      if (!started || phase !== "active") return;
      beginFade();
    },
    cancel() {
      clearWaitTimers();
      if (fadeHandle !== null) {
        timers.clearTimer(fadeHandle);
        fadeHandle = null;
      }
      phase = "done";
    },
    getPhase() {
      return phase;
    },
  };
}
