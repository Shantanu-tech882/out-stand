export const FOCUS_TIMER_STORAGE_KEY = "outstand_focus_timer_v1";
export const FOCUS_TIMER_STORAGE_VERSION = 1;
export const DEFAULT_FOCUS_MINUTES = 30;
export const DEFAULT_RELAX_MINUTES = 15;
export const BREAK_MINUTES = DEFAULT_RELAX_MINUTES;
export const MIN_FOCUS_MINUTES = 5;
export const MAX_FOCUS_MINUTES = 240;
export const MIN_RELAX_MINUTES = 1;
export const MAX_RELAX_MINUTES = 60;
export const MAX_DISTRACTIONS = 5;
export const MAX_AWAY_MS = 120_000;
export const MAX_AWAY_SECONDS = 120;
export const DISTRACTION_DEBOUNCE_MS = 2_000;

export type FocusTimerMode = "focus" | "break";
export type FocusTimerStatus = "idle" | "running" | "paused" | "completed";
export type FocusResetReason = "max_distractions" | "away_timeout" | null;

export interface FocusPresetOption {
  minutes: number;
  label: string;
  tagline: string;
}

export interface RelaxPresetOption {
  minutes: number;
  label: string;
}

export const FOCUS_PRESETS: readonly FocusPresetOption[] = [
  { minutes: 30, label: "30 min", tagline: "1 topic, fast learner" },
  { minutes: 60, label: "60 min", tagline: "Dedicated topic focus" },
  { minutes: 120, label: "2 hrs", tagline: "Deep focus" },
  {
    minutes: 180,
    label: "3 hrs",
    tagline: "No distraction, just stay focused",
  },
] as const;

export const RELAX_PRESETS: readonly RelaxPresetOption[] = [
  { minutes: 5, label: "5 min" },
  { minutes: 15, label: "15 min" },
  { minutes: 20, label: "20 min" },
] as const;

export const RELAX_COMPLETE_NOTIFICATION = {
  title: "Feel fresh, start best",
  body: "Your relax break is complete. Ready to lock back into your next study session?",
} as const;

export interface PersistedFocusTimerState {
  version: 1;
  mode: FocusTimerMode;
  status: FocusTimerStatus;
  durationMinutes: number;
  overrideDuration: number | null;
  remainingMs: number;
  endsAt: number | null;
  selectedTaskId: string;
  selectedTaskLabel: string | null;
  distractionCount: number;
  awayStartedAt: number | null;
  lastDistractionNotifiedAt: number | null;
  completionPersisted: boolean;
  resetReason: FocusResetReason;
}

export interface RehydratedFocusTimerResult {
  state: PersistedFocusTimerState;
  expiredWhileAway: boolean;
  resetWhileAway: FocusResetReason;
}

export interface DistractionCheckInput {
  status: FocusTimerStatus;
  mode: FocusTimerMode;
  visibilityState: DocumentVisibilityState | "visible" | "hidden" | "prerender";
  lastNotifiedAt: number | null;
  now: number;
  debounceMs?: number;
}

export interface SystemNotificationPayload {
  title: string;
  body: string;
}

export type HiddenDistractionResult =
  | { action: "none" }
  | {
      action: "warn";
      nextState: PersistedFocusTimerState;
      distractionCount: number;
      remainingDistractions: number;
      notification: SystemNotificationPayload;
    }
  | {
      action: "reset";
      nextState: PersistedFocusTimerState;
      distractionCount: number;
      remainingDistractions: 0;
      notification: SystemNotificationPayload;
      bannerMessage: string;
    };

export type VisibleReturnResult =
  | { action: "none" }
  | {
      action: "warn";
      nextState: PersistedFocusTimerState;
      awayMs: number;
      awaySeconds: number;
      remainingAwaySeconds: number;
      remainingDistractions: number;
      isFinalWarning: boolean;
      bannerMessage: string;
    }
  | {
      action: "reset";
      nextState: PersistedFocusTimerState;
      awayMs: number;
      awaySeconds: number;
      notification: SystemNotificationPayload;
      bannerMessage: string;
    };

function isValidMode(value: unknown): value is FocusTimerMode {
  return value === "focus" || value === "break";
}

function isValidStatus(value: unknown): value is FocusTimerStatus {
  return (
    value === "idle" ||
    value === "running" ||
    value === "paused" ||
    value === "completed"
  );
}

function isValidResetReason(value: unknown): value is FocusResetReason {
  return (
    value === null ||
    value === "max_distractions" ||
    value === "away_timeout"
  );
}

function toFiniteNonNegative(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    return null;
  }
  return value;
}

export function clampFocusMinutes(minutes: number): number {
  if (!Number.isFinite(minutes)) return DEFAULT_FOCUS_MINUTES;
  return Math.min(MAX_FOCUS_MINUTES, Math.max(MIN_FOCUS_MINUTES, Math.round(minutes)));
}

export function clampRelaxMinutes(minutes: number): number {
  if (!Number.isFinite(minutes)) return DEFAULT_RELAX_MINUTES;
  return Math.min(MAX_RELAX_MINUTES, Math.max(MIN_RELAX_MINUTES, Math.round(minutes)));
}

export function clampDurationMinutes(
  minutes: number,
  mode: FocusTimerMode = "focus"
): number {
  return mode === "break"
    ? clampRelaxMinutes(minutes)
    : clampFocusMinutes(minutes);
}

export function validateCustomDuration(
  rawValue: string | number,
  mode: FocusTimerMode
): { ok: true; minutes: number } | { ok: false; error: string } {
  const min = mode === "break" ? MIN_RELAX_MINUTES : MIN_FOCUS_MINUTES;
  const max = mode === "break" ? MAX_RELAX_MINUTES : MAX_FOCUS_MINUTES;
  const parsed =
    typeof rawValue === "number" ? rawValue : Number(rawValue.trim());

  if (
    rawValue === "" ||
    (typeof rawValue === "string" && rawValue.trim() === "") ||
    !Number.isFinite(parsed) ||
    !Number.isInteger(parsed)
  ) {
    return {
      ok: false,
      error: `Enter a whole number between ${min} and ${max} minutes.`,
    };
  }

  if (parsed < min || parsed > max) {
    return {
      ok: false,
      error: `${mode === "break" ? "Relax" : "Focus"} duration must be between ${min} and ${max} minutes.`,
    };
  }

  return { ok: true, minutes: parsed };
}

export function getFocusPresetTagline(minutes: number): string {
  const matched = FOCUS_PRESETS.find((preset) => preset.minutes === minutes);
  return matched ? matched.tagline : "Custom focus session";
}

export function createInitialFocusState(
  minutes = DEFAULT_FOCUS_MINUTES,
  mode: FocusTimerMode = "focus"
): PersistedFocusTimerState {
  const safeMinutes = clampDurationMinutes(minutes, mode);
  return {
    version: FOCUS_TIMER_STORAGE_VERSION,
    mode,
    status: "idle",
    durationMinutes: safeMinutes,
    overrideDuration: null,
    remainingMs: safeMinutes * 60_000,
    endsAt: null,
    selectedTaskId: "",
    selectedTaskLabel: null,
    distractionCount: 0,
    awayStartedAt: null,
    lastDistractionNotifiedAt: null,
    completionPersisted: false,
    resetReason: null,
  };
}

export function buildResetFocusState(
  state: PersistedFocusTimerState,
  reason: FocusResetReason = null
): PersistedFocusTimerState {
  const safeMinutes = clampDurationMinutes(state.durationMinutes, state.mode);
  return {
    ...state,
    status: "idle",
    durationMinutes: safeMinutes,
    remainingMs: safeMinutes * 60_000,
    endsAt: null,
    distractionCount: 0,
    awayStartedAt: null,
    lastDistractionNotifiedAt: null,
    completionPersisted: false,
    resetReason: reason,
  };
}

export function computeRemainingMs(
  state: Pick<
    PersistedFocusTimerState,
    "mode" | "status" | "durationMinutes" | "remainingMs" | "endsAt"
  >,
  now = Date.now()
): number {
  const maxMs = clampDurationMinutes(state.durationMinutes, state.mode) * 60_000;
  if (state.status === "completed") {
    return 0;
  }
  if (
    state.status === "running" &&
    state.endsAt !== null &&
    Number.isFinite(state.endsAt)
  ) {
    return Math.min(maxMs, Math.max(0, state.endsAt - now));
  }
  if (!Number.isFinite(state.remainingMs)) {
    return maxMs;
  }
  return Math.min(maxMs, Math.max(0, state.remainingMs));
}

export function computeRemainingSeconds(remainingMs: number): number {
  if (!Number.isFinite(remainingMs) || remainingMs <= 0) return 0;
  return Math.ceil(remainingMs / 1000);
}

/**
 * Formats durations <= 3600s (up to 60:00) as MM:SS and durations > 3600s as H:MM:SS.
 */
export function formatCountdown(totalSeconds: number): string {
  const safeSeconds = Number.isFinite(totalSeconds)
    ? Math.max(0, Math.floor(totalSeconds))
    : 0;
  if (safeSeconds > 3600) {
    const hours = Math.floor(safeSeconds / 3600);
    const remMins = String(Math.floor((safeSeconds % 3600) / 60)).padStart(2, "0");
    const remSecs = String(safeSeconds % 60).padStart(2, "0");
    return `${hours}:${remMins}:${remSecs}`;
  }
  const mins = String(Math.floor(safeSeconds / 60)).padStart(2, "0");
  const secs = String(safeSeconds % 60).padStart(2, "0");
  return `${mins}:${secs}`;
}

export function formatAwayDuration(awayMs: number): string {
  const seconds = Math.max(
    1,
    Math.round((Number.isFinite(awayMs) ? awayMs : 1000) / 1000)
  );
  if (seconds < 60) {
    return `${seconds}s`;
  }
  const mins = Math.floor(seconds / 60);
  const remSeconds = seconds % 60;
  if (remSeconds === 0) {
    return `${mins}m`;
  }
  return `${mins}m ${String(remSeconds).padStart(2, "0")}s`;
}

export function serializeFocusState(state: PersistedFocusTimerState): string {
  return JSON.stringify({
    ...state,
    version: FOCUS_TIMER_STORAGE_VERSION,
  });
}

export function parsePersistedFocusState(
  raw: string | null
): PersistedFocusTimerState | null {
  if (!raw || typeof raw !== "string") return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  if (!parsed || typeof parsed !== "object") return null;
  const record = parsed as Record<string, unknown>;

  if (record.version !== FOCUS_TIMER_STORAGE_VERSION) return null;
  if (!isValidMode(record.mode) || !isValidStatus(record.status)) return null;

  const durationMinutesRaw = record.durationMinutes;
  const maxAllowed = record.mode === "break" ? MAX_RELAX_MINUTES : MAX_FOCUS_MINUTES;
  const minAllowed = record.mode === "break" ? MIN_RELAX_MINUTES : 1;
  if (
    typeof durationMinutesRaw !== "number" ||
    !Number.isFinite(durationMinutesRaw) ||
    durationMinutesRaw < minAllowed ||
    durationMinutesRaw > maxAllowed
  ) {
    return null;
  }
  const durationMinutes = Math.round(durationMinutesRaw);
  const maxMs = durationMinutes * 60_000;

  const remainingMsRaw = toFiniteNonNegative(record.remainingMs);
  if (remainingMsRaw === null) return null;
  const remainingMs = Math.min(maxMs, remainingMsRaw);

  let endsAt: number | null = null;
  if (record.endsAt !== null && record.endsAt !== undefined) {
    if (typeof record.endsAt !== "number" || !Number.isFinite(record.endsAt)) {
      return null;
    }
    endsAt = record.endsAt;
  }

  let overrideDuration: number | null = null;
  if (record.overrideDuration !== null && record.overrideDuration !== undefined) {
    if (
      typeof record.overrideDuration !== "number" ||
      !Number.isFinite(record.overrideDuration) ||
      record.overrideDuration < MIN_FOCUS_MINUTES ||
      record.overrideDuration > MAX_FOCUS_MINUTES
    ) {
      return null;
    }
    overrideDuration = Math.round(record.overrideDuration);
  }

  const selectedTaskId =
    typeof record.selectedTaskId === "string" ? record.selectedTaskId : "";
  const selectedTaskLabel =
    typeof record.selectedTaskLabel === "string" ? record.selectedTaskLabel : null;

  const distractionCountRaw = toFiniteNonNegative(record.distractionCount);
  const distractionCount =
    distractionCountRaw !== null ? Math.floor(distractionCountRaw) : 0;

  const awayStartedAt =
    typeof record.awayStartedAt === "number" && Number.isFinite(record.awayStartedAt)
      ? record.awayStartedAt
      : null;

  const lastDistractionNotifiedAt =
    typeof record.lastDistractionNotifiedAt === "number" &&
    Number.isFinite(record.lastDistractionNotifiedAt)
      ? record.lastDistractionNotifiedAt
      : null;

  const completionPersisted = record.completionPersisted === true;
  const resetReason = isValidResetReason(record.resetReason)
    ? record.resetReason
    : null;

  return {
    version: FOCUS_TIMER_STORAGE_VERSION,
    mode: record.mode,
    status: record.status,
    durationMinutes,
    overrideDuration,
    remainingMs,
    endsAt,
    selectedTaskId,
    selectedTaskLabel,
    distractionCount,
    awayStartedAt,
    lastDistractionNotifiedAt,
    completionPersisted,
    resetReason,
  };
}

export function rehydrateFocusState(
  raw: string | null,
  now = Date.now()
): RehydratedFocusTimerResult | null {
  const parsed = parsePersistedFocusState(raw);
  if (!parsed) return null;

  if (parsed.status === "running") {
    // Enforce > 120s away timeout during active Focus even if tab/browser was closed
    if (
      parsed.mode === "focus" &&
      parsed.awayStartedAt !== null &&
      now - parsed.awayStartedAt > MAX_AWAY_MS
    ) {
      return {
        state: buildResetFocusState(parsed, "away_timeout"),
        expiredWhileAway: false,
        resetWhileAway: "away_timeout",
      };
    }

    if (parsed.endsAt === null) {
      return {
        state: {
          ...parsed,
          status: parsed.remainingMs > 0 ? "paused" : "completed",
          endsAt: null,
          awayStartedAt: null,
        },
        expiredWhileAway: parsed.remainingMs <= 0,
        resetWhileAway: null,
      };
    }

    const remaining = parsed.endsAt - now;
    if (remaining <= 0) {
      return {
        state: {
          ...parsed,
          status: "completed",
          remainingMs: 0,
          endsAt: null,
          awayStartedAt: null,
          resetReason: null,
        },
        expiredWhileAway: true,
        resetWhileAway: null,
      };
    }

    const maxMs = parsed.durationMinutes * 60_000;
    return {
      state: {
        ...parsed,
        remainingMs: Math.min(maxMs, remaining),
      },
      expiredWhileAway: false,
      resetWhileAway: null,
    };
  }

  return {
    state: {
      ...parsed,
      endsAt: null,
    },
    expiredWhileAway: false,
    resetWhileAway: null,
  };
}

export function shouldTriggerDistraction({
  status,
  mode,
  visibilityState,
  lastNotifiedAt,
  now,
  debounceMs = DISTRACTION_DEBOUNCE_MS,
}: DistractionCheckInput): boolean {
  if (status !== "running") return false;
  if (mode !== "focus") return false;
  if (visibilityState !== "hidden") return false;
  if (lastNotifiedAt !== null && Number.isFinite(lastNotifiedAt)) {
    return now - lastNotifiedAt >= debounceMs;
  }
  return true;
}

export function evaluateHiddenDistraction(
  state: PersistedFocusTimerState,
  now: number,
  debounceMs = DISTRACTION_DEBOUNCE_MS
): HiddenDistractionResult {
  if (
    !shouldTriggerDistraction({
      status: state.status,
      mode: state.mode,
      visibilityState: "hidden",
      lastNotifiedAt: state.lastDistractionNotifiedAt,
      now,
      debounceMs,
    })
  ) {
    return { action: "none" };
  }

  const nextCount = state.distractionCount + 1;
  if (nextCount > MAX_DISTRACTIONS) {
    return {
      action: "reset",
      nextState: buildResetFocusState(state, "max_distractions"),
      distractionCount: nextCount,
      remainingDistractions: 0,
      notification: {
        title: "Focus timer reset",
        body: "You exceeded 5 distractions. Your timer has been fully reset — refocus and start fresh.",
      },
      bannerMessage:
        "Focus timer reset — you exceeded 5 distractions. Refocus and start fresh.",
    };
  }

  const remainingDistractions = MAX_DISTRACTIONS - nextCount;
  const body =
    remainingDistractions > 0
      ? `Distraction ${nextCount}/${MAX_DISTRACTIONS} (${remainingDistractions} left). Return within ${MAX_AWAY_SECONDS}s or your timer will fully reset.`
      : `Final warning (${MAX_DISTRACTIONS}/${MAX_DISTRACTIONS}) — 0 distractions left. Return within ${MAX_AWAY_SECONDS}s or leave once more and your timer will fully reset.`;

  return {
    action: "warn",
    nextState: {
      ...state,
      distractionCount: nextCount,
      awayStartedAt: now,
      lastDistractionNotifiedAt: now,
      resetReason: null,
    },
    distractionCount: nextCount,
    remainingDistractions,
    notification: {
      title: "Don't get distracted",
      body,
    },
  };
}

export function evaluateVisibleReturn(
  state: PersistedFocusTimerState,
  now: number
): VisibleReturnResult {
  if (
    state.status !== "running" ||
    state.mode !== "focus" ||
    state.awayStartedAt === null
  ) {
    return { action: "none" };
  }

  const awayMs = Math.max(0, now - state.awayStartedAt);
  const awaySeconds = Math.max(1, Math.round(awayMs / 1000));

  if (awayMs > MAX_AWAY_MS) {
    return {
      action: "reset",
      nextState: buildResetFocusState(state, "away_timeout"),
      awayMs,
      awaySeconds,
      notification: {
        title: "Focus timer reset",
        body: "You left for more than 2 minutes (120s). Your timer has been fully reset.",
      },
      bannerMessage:
        "Focus timer reset — you left for more than 2 minutes (120s). Refocus and start fresh.",
    };
  }

  const remainingAwaySeconds = Math.max(0, MAX_AWAY_SECONDS - awaySeconds);
  const remainingDistractions = Math.max(
    0,
    MAX_DISTRACTIONS - state.distractionCount
  );
  const isFinalWarning = remainingDistractions === 0;
  const bannerMessage = isFinalWarning
    ? `Final warning — away for ${awaySeconds}s (${remainingAwaySeconds}s under the ${MAX_AWAY_SECONDS}s limit). 0 of ${MAX_DISTRACTIONS} distractions left — next distraction resets your timer.`
    : `Don't get distracted — away for ${awaySeconds}s (${remainingAwaySeconds}s under the ${MAX_AWAY_SECONDS}s limit). ${remainingDistractions} of ${MAX_DISTRACTIONS} distractions left before full reset.`;

  return {
    action: "warn",
    nextState: {
      ...state,
      awayStartedAt: null,
    },
    awayMs,
    awaySeconds,
    remainingAwaySeconds,
    remainingDistractions,
    isFinalWarning,
    bannerMessage,
  };
}

export function buildAwayTimeoutResetMessage(): string {
  return "Focus timer reset — you left for more than 2 minutes (120s). Refocus and start fresh.";
}
