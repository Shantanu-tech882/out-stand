export const FOCUS_TIMER_STORAGE_KEY = "outstand_focus_timer_v1";
export const FOCUS_TIMER_STORAGE_VERSION = 1;
export const DEFAULT_FOCUS_MINUTES = 30;
export const BREAK_MINUTES = 15;
export const DISTRACTION_COOLDOWN_MS = 20_000;
export const MAX_FOCUS_MINUTES = 1440;

export type FocusTimerMode = "focus" | "break";
export type FocusTimerStatus = "idle" | "running" | "paused" | "completed";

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
}

export interface RehydratedFocusTimerResult {
  state: PersistedFocusTimerState;
  expiredWhileAway: boolean;
}

export interface DistractionCheckInput {
  status: FocusTimerStatus;
  mode: FocusTimerMode;
  visibilityState: DocumentVisibilityState | "visible" | "hidden" | "prerender";
  lastNotifiedAt: number | null;
  now: number;
  cooldownMs?: number;
}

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

function toFiniteNonNegative(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    return null;
  }
  return value;
}

export function createInitialFocusState(
  minutes = DEFAULT_FOCUS_MINUTES
): PersistedFocusTimerState {
  const safeMinutes = clampDurationMinutes(minutes);
  return {
    version: FOCUS_TIMER_STORAGE_VERSION,
    mode: "focus",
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
  };
}

export function clampDurationMinutes(minutes: number): number {
  if (!Number.isFinite(minutes)) return DEFAULT_FOCUS_MINUTES;
  return Math.min(MAX_FOCUS_MINUTES, Math.max(1, Math.round(minutes)));
}

export function computeRemainingMs(
  state: Pick<
    PersistedFocusTimerState,
    "status" | "durationMinutes" | "remainingMs" | "endsAt"
  >,
  now = Date.now()
): number {
  const maxMs = clampDurationMinutes(state.durationMinutes) * 60_000;
  if (state.status === "completed") {
    return 0;
  }
  if (state.status === "running" && state.endsAt !== null && Number.isFinite(state.endsAt)) {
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

export function formatCountdown(totalSeconds: number): string {
  const safeSeconds = Number.isFinite(totalSeconds)
    ? Math.max(0, Math.floor(totalSeconds))
    : 0;
  const mins = String(Math.floor(safeSeconds / 60)).padStart(2, "0");
  const secs = String(safeSeconds % 60).padStart(2, "0");
  return `${mins}:${secs}`;
}

export function formatAwayDuration(awayMs: number): string {
  const seconds = Math.max(1, Math.round((Number.isFinite(awayMs) ? awayMs : 1000) / 1000));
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
  if (
    typeof durationMinutesRaw !== "number" ||
    !Number.isFinite(durationMinutesRaw) ||
    durationMinutesRaw < 1 ||
    durationMinutesRaw > MAX_FOCUS_MINUTES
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
      record.overrideDuration < 1 ||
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
  };
}

export function rehydrateFocusState(
  raw: string | null,
  now = Date.now()
): RehydratedFocusTimerResult | null {
  const parsed = parsePersistedFocusState(raw);
  if (!parsed) return null;

  if (parsed.status === "running") {
    if (parsed.endsAt === null) {
      // Defensive fallback if a running state lacks endsAt: pause safely at remainingMs
      return {
        state: {
          ...parsed,
          status: parsed.remainingMs > 0 ? "paused" : "completed",
          endsAt: null,
          awayStartedAt: null,
        },
        expiredWhileAway: parsed.remainingMs <= 0,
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
        },
        expiredWhileAway: true,
      };
    }

    const maxMs = parsed.durationMinutes * 60_000;
    return {
      state: {
        ...parsed,
        remainingMs: Math.min(maxMs, remaining),
      },
      expiredWhileAway: false,
    };
  }

  // Ensure non-running sessions do not carry stale endsAt timestamps
  return {
    state: {
      ...parsed,
      endsAt: null,
    },
    expiredWhileAway: false,
  };
}

export function shouldTriggerDistraction({
  status,
  mode,
  visibilityState,
  lastNotifiedAt,
  now,
  cooldownMs = DISTRACTION_COOLDOWN_MS,
}: DistractionCheckInput): boolean {
  if (status !== "running") return false;
  if (mode !== "focus") return false;
  if (visibilityState !== "hidden") return false;
  if (lastNotifiedAt !== null && Number.isFinite(lastNotifiedAt)) {
    return now - lastNotifiedAt >= cooldownMs;
  }
  return true;
}
