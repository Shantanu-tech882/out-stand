"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AppIcon } from "@/components/ui/app-icon";
import {
  buildAwayTimeoutResetMessage,
  buildResetFocusState,
  clampDurationMinutes,
  computeRemainingMs,
  computeRemainingSeconds,
  createInitialFocusState,
  DEFAULT_FOCUS_MINUTES,
  DEFAULT_RELAX_MINUTES,
  DISTRACTION_DEBOUNCE_MS,
  evaluateHiddenDistraction,
  evaluateVisibleReturn,
  FOCUS_TIMER_STORAGE_KEY,
  formatCountdown,
  MAX_AWAY_MS,
  rehydrateFocusState,
  RELAX_COMPLETE_NOTIFICATION,
  serializeFocusState,
  type FocusResetReason,
  type FocusTimerMode,
  type FocusTimerStatus,
  type PersistedFocusTimerState,
} from "@/lib/focus/focus-timer";

export type NotificationPermissionState =
  | "default"
  | "granted"
  | "denied"
  | "unsupported";

export interface SessionStatusMessage {
  type: "success" | "error";
  text: string;
}

export interface DistractionAlertState {
  awayMs: number;
  isFinalWarning: boolean;
  message: string;
}

export interface FocusResetBannerState {
  reason: Exclude<FocusResetReason, null>;
  message: string;
}

interface FocusTimerContextValue {
  hydrated: boolean;
  mode: FocusTimerMode;
  status: FocusTimerStatus;
  durationMinutes: number;
  overrideDuration: number | null;
  remainingMs: number;
  remainingSeconds: number;
  formattedTime: string;
  selectedTaskId: string;
  selectedTaskLabel: string | null;
  distractionCount: number;
  resetReason: FocusResetReason;
  isBreakMode: boolean;
  isRunning: boolean;
  isPaused: boolean;
  isCompleted: boolean;
  submitting: boolean;
  sessionStatus: SessionStatusMessage | null;
  breakCompleteMessage: string | null;
  distractionAlert: DistractionAlertState | null;
  resetBanner: FocusResetBannerState | null;
  notificationPermission: NotificationPermissionState;
  toggleTimer: () => void;
  resetTimer: () => void;
  switchMode: (mode: FocusTimerMode) => void;
  selectPreset: (minutes: number, breakMode?: boolean) => void;
  setCustomDuration: (minutes: number, mode?: FocusTimerMode) => void;
  selectTask: (taskId: string, durationMinutes?: number, taskLabel?: string | null) => void;
  syncInitialTask: (taskId: string, durationMinutes: number, taskLabel?: string | null) => void;
  retrySaveSession: () => void;
  dismissSessionStatus: () => void;
  dismissBreakMessage: () => void;
  dismissDistractionAlert: () => void;
  dismissResetBanner: () => void;
}

const FocusTimerContext = createContext<FocusTimerContextValue | null>(null);

function playCompletionChime(): void {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99];

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.12);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.08, now + idx * 0.12 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.12 + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.12);
      osc.stop(now + idx * 0.12 + 0.48);
    });

    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 1000);
  } catch {
    // Audio playback is best-effort only
  }
}

async function showSystemNotification(
  title: string,
  body: string,
  tag: string
): Promise<void> {
  if (typeof window === "undefined" || !("Notification" in window)) return;
  if (Notification.permission !== "granted") return;

  const options: NotificationOptions = {
    body,
    icon: "/icon-192.png",
    badge: "/icon-192.png",
    tag,
  };

  try {
    if ("serviceWorker" in navigator) {
      const registration = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 1500)),
      ]);
      if (registration && typeof registration.showNotification === "function") {
        await registration.showNotification(title, options);
        return;
      }
    }
  } catch {
    // Fall back to Notification constructor below
  }

  try {
    new Notification(title, options);
  } catch {
    // Some mobile browsers disallow direct Notification constructor calls
  }
}

function readNotificationPermission(): NotificationPermissionState {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }
  return Notification.permission;
}

export function FocusTimerProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PersistedFocusTimerState>(() =>
    createInitialFocusState(DEFAULT_FOCUS_MINUTES, "focus")
  );
  const [hydrated, setHydrated] = useState(false);
  const [remainingMs, setRemainingMs] = useState(DEFAULT_FOCUS_MINUTES * 60_000);
  const [submitting, setSubmitting] = useState(false);
  const [sessionStatus, setSessionStatus] = useState<SessionStatusMessage | null>(null);
  const [breakCompleteMessage, setBreakCompleteMessage] = useState<string | null>(null);
  const [distractionAlert, setDistractionAlert] = useState<DistractionAlertState | null>(null);
  const [resetBanner, setResetBanner] = useState<FocusResetBannerState | null>(null);
  const [notificationPermission, setNotificationPermission] =
    useState<NotificationPermissionState>("default");

  const stateRef = useRef<PersistedFocusTimerState>(state);
  const finishingRef = useRef(false);
  const awayTimeoutRef = useRef<number | null>(null);
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const applyState = useCallback(
    (
      updater:
        | PersistedFocusTimerState
        | ((prev: PersistedFocusTimerState) => PersistedFocusTimerState)
    ) => {
      const next =
        typeof updater === "function" ? updater(stateRef.current) : updater;
      stateRef.current = next;
      setState(next);
    },
    []
  );

  const clearAwayTimeout = useCallback(() => {
    if (awayTimeoutRef.current !== null) {
      window.clearTimeout(awayTimeoutRef.current);
      awayTimeoutRef.current = null;
    }
  }, []);

  const releaseWakeLock = useCallback(async () => {
    const sentinel = wakeLockRef.current;
    wakeLockRef.current = null;
    if (sentinel) {
      try {
        await sentinel.release();
      } catch {
        // Ignore release errors when browser already released lock
      }
    }
  }, []);

  const requestWakeLock = useCallback(async () => {
    if (
      typeof window === "undefined" ||
      typeof navigator === "undefined" ||
      !("wakeLock" in navigator) ||
      document.visibilityState !== "visible"
    ) {
      return;
    }
    const current = stateRef.current;
    if (current.mode !== "focus" || current.status !== "running") return;
    if (wakeLockRef.current && !wakeLockRef.current.released) return;

    try {
      const sentinel = await navigator.wakeLock.request("screen");
      sentinel.addEventListener("release", () => {
        if (wakeLockRef.current === sentinel) {
          wakeLockRef.current = null;
        }
      });
      wakeLockRef.current = sentinel;
    } catch {
      // Wake Lock can be denied on battery-saver or unsupported browsers
    }
  }, []);

  const persistState = useCallback((next: PersistedFocusTimerState) => {
    try {
      window.localStorage.setItem(
        FOCUS_TIMER_STORAGE_KEY,
        serializeFocusState(next)
      );
    } catch {
      // Ignore storage quota / privacy mode failures
    }
  }, []);

  const commitSessionSave = useCallback(
    async (taskId: string, durationMinutes: number) => {
      if (finishingRef.current) return;
      finishingRef.current = true;
      setSubmitting(true);
      setSessionStatus(null);

      try {
        const res = await fetch("/api/tasks/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            taskId: taskId || null,
            actualMinutes: clampDurationMinutes(durationMinutes, "focus"),
            completed: true,
          }),
        });

        if (res.ok) {
          applyState((prev) => ({
            ...prev,
            completionPersisted: true,
          }));
          setSessionStatus({
            type: "success",
            text: `Focus session completed! ${clampDurationMinutes(durationMinutes, "focus")} minutes logged.`,
          });
        } else {
          setSessionStatus({
            type: "error",
            text: "Unable to save your focus session right now. Please try again.",
          });
        }
      } catch (e) {
        console.error("Error logging focus session:", e);
        setSessionStatus({
          type: "error",
          text: "Network error while saving your focus session. Please check your connection and try again.",
        });
      } finally {
        setSubmitting(false);
        finishingRef.current = false;
      }
    },
    [applyState]
  );

  const handleSessionCompletion = useCallback(
    (snapshot: PersistedFocusTimerState) => {
      clearAwayTimeout();
      void releaseWakeLock();
      playCompletionChime();

      if (snapshot.mode === "break") {
        setBreakCompleteMessage("Break complete! Ready to focus?");
        applyState((prev) => ({
          ...prev,
          status: "completed",
          remainingMs: 0,
          endsAt: null,
          awayStartedAt: null,
          completionPersisted: true,
          resetReason: null,
        }));
        void showSystemNotification(
          RELAX_COMPLETE_NOTIFICATION.title,
          RELAX_COMPLETE_NOTIFICATION.body,
          "outstand-relax-complete"
        );
        return;
      }

      applyState((prev) => ({
        ...prev,
        status: "completed",
        remainingMs: 0,
        endsAt: null,
        awayStartedAt: null,
        resetReason: null,
      }));

      if (!snapshot.completionPersisted) {
        void commitSessionSave(snapshot.selectedTaskId, snapshot.durationMinutes);
      }
    },
    [applyState, clearAwayTimeout, commitSessionSave, releaseWakeLock]
  );

  const performForcedReset = useCallback(
    (
      nextState: PersistedFocusTimerState,
      reason: Exclude<FocusResetReason, null>,
      bannerMessage: string,
      notificationTitle: string,
      notificationBody: string
    ) => {
      clearAwayTimeout();
      void releaseWakeLock();
      setDistractionAlert(null);
      setBreakCompleteMessage(null);
      setSessionStatus(null);
      setRemainingMs(nextState.remainingMs);
      applyState(nextState);
      setResetBanner({ reason, message: bannerMessage });
      void showSystemNotification(
        notificationTitle,
        notificationBody,
        "outstand-focus-reset"
      );
    },
    [applyState, clearAwayTimeout, releaseWakeLock]
  );

  // Hydrate persisted session & notification permission after mount (zero SSR mismatch)
  useEffect(() => {
    setNotificationPermission(readNotificationPermission());

    let restored: ReturnType<typeof rehydrateFocusState> = null;
    try {
      const raw = window.localStorage.getItem(FOCUS_TIMER_STORAGE_KEY);
      restored = rehydrateFocusState(raw, Date.now());
    } catch {
      restored = null;
    }

    if (restored) {
      applyState(restored.state);
      setRemainingMs(computeRemainingMs(restored.state, Date.now()));

      if (restored.resetWhileAway === "away_timeout") {
        setResetBanner({
          reason: "away_timeout",
          message: buildAwayTimeoutResetMessage(),
        });
      } else if (restored.expiredWhileAway) {
        if (restored.state.mode === "break") {
          setBreakCompleteMessage("Break complete! Ready to focus?");
        } else if (!restored.state.completionPersisted) {
          void commitSessionSave(
            restored.state.selectedTaskId,
            restored.state.durationMinutes
          );
        }
      }
    }

    setHydrated(true);
  }, [applyState, commitSessionSave]);

  // Persist every state change after hydration completes
  useEffect(() => {
    if (!hydrated) return;
    persistState(state);
  }, [hydrated, state, persistState]);

  // Manage Screen Wake Lock strictly while Focus session is running
  useEffect(() => {
    if (!hydrated) return;
    if (state.mode === "focus" && state.status === "running") {
      void requestWakeLock();
    } else {
      void releaseWakeLock();
    }
    return () => {
      if (state.mode !== "focus" || state.status !== "running") {
        void releaseWakeLock();
      }
    };
  }, [hydrated, state.mode, state.status, requestWakeLock, releaseWakeLock]);

  // Ensure wake lock & away timeout clean up on unmount
  useEffect(() => {
    return () => {
      clearAwayTimeout();
      void releaseWakeLock();
    };
  }, [clearAwayTimeout, releaseWakeLock]);

  // Wall-clock countdown ticker (immune to background tab throttling)
  useEffect(() => {
    if (!hydrated || state.status !== "running") return;

    const tick = () => {
      const current = stateRef.current;
      if (current.status !== "running") return;

      // Enforce > 120s away timeout if a timer ticks while backgrounded
      if (
        current.mode === "focus" &&
        current.awayStartedAt !== null &&
        Date.now() - current.awayStartedAt > MAX_AWAY_MS
      ) {
        const resetState = buildResetFocusState(current, "away_timeout");
        performForcedReset(
          resetState,
          "away_timeout",
          buildAwayTimeoutResetMessage(),
          "Focus timer reset",
          "You left for more than 2 minutes (120s). Your timer has been fully reset."
        );
        return;
      }

      const nextRemaining = computeRemainingMs(current, Date.now());
      setRemainingMs(nextRemaining);

      if (nextRemaining <= 0) {
        handleSessionCompletion(current);
      }
    };

    tick();
    const intervalId = window.setInterval(tick, 250);
    return () => window.clearInterval(intervalId);
  }, [hydrated, state.status, state.endsAt, handleSessionCompletion, performForcedReset]);

  // Strict distraction detection (ONLY during active Focus mode)
  useEffect(() => {
    if (!hydrated) return;

    const scheduleAwayTimeout = () => {
      clearAwayTimeout();
      awayTimeoutRef.current = window.setTimeout(() => {
        const current = stateRef.current;
        if (
          current.status === "running" &&
          current.mode === "focus" &&
          current.awayStartedAt !== null &&
          Date.now() - current.awayStartedAt > MAX_AWAY_MS
        ) {
          const resetState = buildResetFocusState(current, "away_timeout");
          performForcedReset(
            resetState,
            "away_timeout",
            buildAwayTimeoutResetMessage(),
            "Focus timer reset",
            "You left for more than 2 minutes (120s). Your timer has been fully reset."
          );
        }
      }, MAX_AWAY_MS + 50);
    };

    const handleVisibilityChange = () => {
      const current = stateRef.current;
      const now = Date.now();

      if (document.visibilityState === "hidden") {
        const outcome = evaluateHiddenDistraction(
          current,
          now,
          DISTRACTION_DEBOUNCE_MS
        );
        if (outcome.action === "reset") {
          performForcedReset(
            outcome.nextState,
            "max_distractions",
            outcome.bannerMessage,
            outcome.notification.title,
            outcome.notification.body
          );
          return;
        }
        if (outcome.action === "warn") {
          applyState(outcome.nextState);
          scheduleAwayTimeout();
          void showSystemNotification(
            outcome.notification.title,
            outcome.notification.body,
            "outstand-focus-distraction"
          );
        }
        return;
      }

      if (document.visibilityState === "visible") {
        clearAwayTimeout();

        // Check away timeout / warnings before snapping countdown
        const returnOutcome = evaluateVisibleReturn(current, now);
        if (returnOutcome.action === "reset") {
          performForcedReset(
            returnOutcome.nextState,
            "away_timeout",
            returnOutcome.bannerMessage,
            returnOutcome.notification.title,
            returnOutcome.notification.body
          );
          return;
        }

        if (returnOutcome.action === "warn") {
          applyState(returnOutcome.nextState);
          setDistractionAlert({
            awayMs: returnOutcome.awayMs,
            isFinalWarning: returnOutcome.isFinalWarning,
            message: returnOutcome.bannerMessage,
          });
        }

        // Re-acquire Screen Wake Lock when returning to active Focus
        if (current.status === "running" && current.mode === "focus") {
          void requestWakeLock();
        }

        // Snap remaining time immediately after returning from background tab
        if (current.status === "running") {
          const nextRemaining = computeRemainingMs(current, now);
          setRemainingMs(nextRemaining);
          if (nextRemaining <= 0) {
            handleSessionCompletion(current);
          }
        }
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [
    hydrated,
    applyState,
    clearAwayTimeout,
    handleSessionCompletion,
    performForcedReset,
    requestWakeLock,
  ]);

  const requestNotificationPermissionOnStart = useCallback(() => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setNotificationPermission("unsupported");
      return;
    }

    const currentPermission = Notification.permission;
    setNotificationPermission(currentPermission);
    if (currentPermission === "default") {
      try {
        const result = Notification.requestPermission();
        if (result && typeof result.then === "function") {
          result
            .then((perm) => setNotificationPermission(perm))
            .catch(() => {});
        }
      } catch {
        // Ignore browsers throwing synchronously on permission request
      }
    }
  }, []);

  const toggleTimer = useCallback(() => {
    const current = stateRef.current;
    const now = Date.now();

    clearAwayTimeout();
    setBreakCompleteMessage(null);
    setSessionStatus(null);
    setResetBanner(null);

    if (current.status === "running") {
      const nextRemaining = computeRemainingMs(current, now);
      setRemainingMs(nextRemaining);
      void releaseWakeLock();
      applyState((prev) => ({
        ...prev,
        status: "paused",
        remainingMs: nextRemaining,
        endsAt: null,
        awayStartedAt: null,
      }));
      return;
    }

    // Request notification permission when starting either Focus or Relax
    requestNotificationPermissionOnStart();

    const baseRemaining =
      current.status === "paused" && current.remainingMs > 0
        ? current.remainingMs
        : clampDurationMinutes(current.durationMinutes, current.mode) * 60_000;

    setRemainingMs(baseRemaining);
    applyState((prev) => ({
      ...prev,
      status: "running",
      remainingMs: baseRemaining,
      endsAt: now + baseRemaining,
      awayStartedAt: null,
      resetReason: null,
      ...(current.status === "idle" || current.status === "completed"
        ? {
            distractionCount: 0,
            lastDistractionNotifiedAt: null,
            completionPersisted: false,
          }
        : {}),
    }));
  }, [applyState, clearAwayTimeout, releaseWakeLock, requestNotificationPermissionOnStart]);

  const resetTimer = useCallback(() => {
    const current = stateRef.current;
    clearAwayTimeout();
    void releaseWakeLock();
    setBreakCompleteMessage(null);
    setSessionStatus(null);
    setDistractionAlert(null);
    setResetBanner(null);
    const next = buildResetFocusState(current, null);
    setRemainingMs(next.remainingMs);
    applyState(next);
  }, [applyState, clearAwayTimeout, releaseWakeLock]);

  const switchMode = useCallback(
    (targetMode: FocusTimerMode) => {
      const current = stateRef.current;
      if (current.mode === targetMode) return;
      clearAwayTimeout();
      void releaseWakeLock();
      setBreakCompleteMessage(null);
      setSessionStatus(null);
      setDistractionAlert(null);
      setResetBanner(null);

      const nextMinutes =
        targetMode === "break" ? DEFAULT_RELAX_MINUTES : DEFAULT_FOCUS_MINUTES;
      const fullMs = nextMinutes * 60_000;
      setRemainingMs(fullMs);
      applyState((prev) => ({
        ...prev,
        mode: targetMode,
        status: "idle",
        durationMinutes: nextMinutes,
        remainingMs: fullMs,
        endsAt: null,
        overrideDuration:
          targetMode === "focus" && prev.selectedTaskId ? nextMinutes : null,
        distractionCount: 0,
        awayStartedAt: null,
        lastDistractionNotifiedAt: null,
        completionPersisted: false,
        resetReason: null,
      }));
    },
    [applyState, clearAwayTimeout, releaseWakeLock]
  );

  const selectPreset = useCallback(
    (minutes: number, breakMode = false) => {
      clearAwayTimeout();
      void releaseWakeLock();
      setBreakCompleteMessage(null);
      setSessionStatus(null);
      setDistractionAlert(null);
      setResetBanner(null);

      const mode: FocusTimerMode = breakMode ? "break" : "focus";
      const safeMinutes = clampDurationMinutes(minutes, mode);
      const fullMs = safeMinutes * 60_000;
      setRemainingMs(fullMs);

      applyState((prev) => ({
        ...prev,
        mode,
        status: "idle",
        durationMinutes: safeMinutes,
        remainingMs: fullMs,
        endsAt: null,
        overrideDuration: breakMode
          ? null
          : prev.selectedTaskId
          ? safeMinutes
          : null,
        distractionCount: 0,
        awayStartedAt: null,
        lastDistractionNotifiedAt: null,
        completionPersisted: false,
        resetReason: null,
      }));
    },
    [applyState, clearAwayTimeout, releaseWakeLock]
  );

  const setCustomDuration = useCallback(
    (minutes: number, targetMode?: FocusTimerMode) => {
      clearAwayTimeout();
      void releaseWakeLock();
      setBreakCompleteMessage(null);
      setSessionStatus(null);
      setDistractionAlert(null);
      setResetBanner(null);

      const mode: FocusTimerMode = targetMode ?? stateRef.current.mode;
      const safeMinutes = clampDurationMinutes(minutes, mode);
      const fullMs = safeMinutes * 60_000;
      setRemainingMs(fullMs);

      applyState((prev) => ({
        ...prev,
        mode,
        status: "idle",
        durationMinutes: safeMinutes,
        remainingMs: fullMs,
        endsAt: null,
        overrideDuration:
          mode === "focus" && prev.selectedTaskId ? safeMinutes : null,
        distractionCount: 0,
        awayStartedAt: null,
        lastDistractionNotifiedAt: null,
        completionPersisted: false,
        resetReason: null,
      }));
    },
    [applyState, clearAwayTimeout, releaseWakeLock]
  );

  const selectTask = useCallback(
    (taskId: string, durationMinutes?: number, taskLabel?: string | null) => {
      clearAwayTimeout();
      void releaseWakeLock();
      setBreakCompleteMessage(null);
      setSessionStatus(null);
      setDistractionAlert(null);
      setResetBanner(null);

      const nextMinutes = taskId
        ? clampDurationMinutes(durationMinutes ?? DEFAULT_FOCUS_MINUTES, "focus")
        : DEFAULT_FOCUS_MINUTES;
      const fullMs = nextMinutes * 60_000;
      setRemainingMs(fullMs);

      applyState({
        ...createInitialFocusState(nextMinutes, "focus"),
        selectedTaskId: taskId || "",
        selectedTaskLabel: taskId ? taskLabel ?? null : null,
      });
    },
    [applyState, clearAwayTimeout, releaseWakeLock]
  );

  const syncInitialTask = useCallback(
    (taskId: string, durationMinutes: number, taskLabel?: string | null) => {
      if (!hydrated || !taskId) return;
      const current = stateRef.current;
      if (current.status !== "idle") return;
      if (current.selectedTaskId === taskId) return;

      const safeMinutes = clampDurationMinutes(durationMinutes, "focus");
      const fullMs = safeMinutes * 60_000;
      setRemainingMs(fullMs);
      applyState({
        ...createInitialFocusState(safeMinutes, "focus"),
        selectedTaskId: taskId,
        selectedTaskLabel: taskLabel ?? null,
      });
    },
    [hydrated, applyState]
  );

  const retrySaveSession = useCallback(() => {
    const current = stateRef.current;
    if (current.mode !== "focus" || current.completionPersisted) return;
    void commitSessionSave(current.selectedTaskId, current.durationMinutes);
  }, [commitSessionSave]);

  const remainingSeconds = useMemo(
    () => computeRemainingSeconds(remainingMs),
    [remainingMs]
  );

  const formattedTime = useMemo(
    () => formatCountdown(remainingSeconds),
    [remainingSeconds]
  );

  const value = useMemo<FocusTimerContextValue>(
    () => ({
      hydrated,
      mode: state.mode,
      status: state.status,
      durationMinutes: state.durationMinutes,
      overrideDuration: state.overrideDuration,
      remainingMs,
      remainingSeconds,
      formattedTime,
      selectedTaskId: state.selectedTaskId,
      selectedTaskLabel: state.selectedTaskLabel,
      distractionCount: state.distractionCount,
      resetReason: state.resetReason,
      isBreakMode: state.mode === "break",
      isRunning: state.status === "running",
      isPaused: state.status === "paused",
      isCompleted: state.status === "completed",
      submitting,
      sessionStatus,
      breakCompleteMessage,
      distractionAlert,
      resetBanner,
      notificationPermission,
      toggleTimer,
      resetTimer,
      switchMode,
      selectPreset,
      setCustomDuration,
      selectTask,
      syncInitialTask,
      retrySaveSession,
      dismissSessionStatus: () => setSessionStatus(null),
      dismissBreakMessage: () => setBreakCompleteMessage(null),
      dismissDistractionAlert: () => setDistractionAlert(null),
      dismissResetBanner: () => setResetBanner(null),
    }),
    [
      hydrated,
      state,
      remainingMs,
      remainingSeconds,
      formattedTime,
      submitting,
      sessionStatus,
      breakCompleteMessage,
      distractionAlert,
      resetBanner,
      notificationPermission,
      toggleTimer,
      resetTimer,
      switchMode,
      selectPreset,
      setCustomDuration,
      selectTask,
      syncInitialTask,
      retrySaveSession,
    ]
  );

  return (
    <FocusTimerContext.Provider value={value}>
      {children}

      {resetBanner && (
        <div
          role="alert"
          className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))] md:bottom-5 left-1/2 -translate-x-1/2 z-[95] w-[calc(100vw-2rem)] max-w-md rounded-xl border border-destructive/40 bg-card/95 backdrop-blur-md shadow-2xl px-4 py-3 flex items-start justify-between gap-3 text-foreground"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <AppIcon
              name="error"
              className="text-destructive text-[18px] mt-0.5 shrink-0"
            />
            <p className="text-xs sm:text-sm font-medium leading-snug break-words">
              {resetBanner.message}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setResetBanner(null)}
            aria-label="Dismiss reset alert"
            className="min-w-[44px] min-h-[44px] -my-2 -mr-2 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-accent transition-colors shrink-0"
          >
            <AppIcon name="close" className="text-[16px]" />
          </button>
        </div>
      )}

      {!resetBanner && distractionAlert && (
        <div
          role="alert"
          className={`fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))] md:bottom-5 left-1/2 -translate-x-1/2 z-[90] w-[calc(100vw-2rem)] max-w-md rounded-xl border backdrop-blur-md shadow-2xl px-4 py-3 flex items-start justify-between gap-3 text-foreground ${
            distractionAlert.isFinalWarning
              ? "border-destructive/50 bg-card/95"
              : "border-amber-500/40 bg-card/95"
          }`}
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <AppIcon
              name="warning"
              className={`text-[18px] mt-0.5 shrink-0 ${
                distractionAlert.isFinalWarning
                  ? "text-destructive"
                  : "text-amber-400"
              }`}
            />
            <p className="text-xs sm:text-sm font-medium leading-snug break-words">
              {distractionAlert.message}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setDistractionAlert(null)}
            aria-label="Dismiss distraction warning"
            className="min-w-[44px] min-h-[44px] -my-2 -mr-2 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-accent transition-colors shrink-0"
          >
            <AppIcon name="close" className="text-[16px]" />
          </button>
        </div>
      )}
    </FocusTimerContext.Provider>
  );
}

export function useFocusTimer(): FocusTimerContextValue {
  const ctx = useContext(FocusTimerContext);
  if (!ctx) {
    throw new Error("useFocusTimer must be used within a FocusTimerProvider");
  }
  return ctx;
}
