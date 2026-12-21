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
  BREAK_MINUTES,
  clampDurationMinutes,
  computeRemainingMs,
  computeRemainingSeconds,
  createInitialFocusState,
  DEFAULT_FOCUS_MINUTES,
  DISTRACTION_COOLDOWN_MS,
  FOCUS_TIMER_STORAGE_KEY,
  formatAwayDuration,
  formatCountdown,
  rehydrateFocusState,
  serializeFocusState,
  shouldTriggerDistraction,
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
  isBreakMode: boolean;
  isRunning: boolean;
  isPaused: boolean;
  isCompleted: boolean;
  submitting: boolean;
  sessionStatus: SessionStatusMessage | null;
  breakCompleteMessage: string | null;
  distractionAlert: DistractionAlertState | null;
  notificationPermission: NotificationPermissionState;
  toggleTimer: () => void;
  resetTimer: () => void;
  selectPreset: (minutes: number, breakMode?: boolean) => void;
  selectTask: (taskId: string, durationMinutes?: number, taskLabel?: string | null) => void;
  syncInitialTask: (taskId: string, durationMinutes: number, taskLabel?: string | null) => void;
  retrySaveSession: () => void;
  dismissSessionStatus: () => void;
  dismissBreakMessage: () => void;
  dismissDistractionAlert: () => void;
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
    const notes = [523.25, 659.25, 783.99]; // Gentle C5-E5-G5 chord arpeggio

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

async function showDistractionSystemNotification(): Promise<void> {
  if (typeof window === "undefined" || !("Notification" in window)) return;
  if (Notification.permission !== "granted") return;

  const title = "Don't get distracted";
  const options: NotificationOptions = {
    body: "Your OUT-STAND Focus session is still running. Come back and stay locked in.",
    icon: "/icon-192.png",
    badge: "/icon-192.png",
    tag: "outstand-focus-distraction",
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
    createInitialFocusState(DEFAULT_FOCUS_MINUTES)
  );
  const [hydrated, setHydrated] = useState(false);
  const [remainingMs, setRemainingMs] = useState(DEFAULT_FOCUS_MINUTES * 60_000);
  const [submitting, setSubmitting] = useState(false);
  const [sessionStatus, setSessionStatus] = useState<SessionStatusMessage | null>(null);
  const [breakCompleteMessage, setBreakCompleteMessage] = useState<string | null>(null);
  const [distractionAlert, setDistractionAlert] = useState<DistractionAlertState | null>(null);
  const [notificationPermission, setNotificationPermission] =
    useState<NotificationPermissionState>("default");

  const stateRef = useRef<PersistedFocusTimerState>(state);
  const finishingRef = useRef(false);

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
            actualMinutes: clampDurationMinutes(durationMinutes),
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
            text: `Focus session completed! ${clampDurationMinutes(durationMinutes)} minutes logged.`,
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
        }));
        return;
      }

      applyState((prev) => ({
        ...prev,
        status: "completed",
        remainingMs: 0,
        endsAt: null,
        awayStartedAt: null,
      }));

      if (!snapshot.completionPersisted) {
        void commitSessionSave(snapshot.selectedTaskId, snapshot.durationMinutes);
      }
    },
    [applyState, commitSessionSave]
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
      if (restored.expiredWhileAway) {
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

  // Wall-clock countdown ticker (immune to background tab throttling)
  useEffect(() => {
    if (!hydrated || state.status !== "running") return;

    const tick = () => {
      const current = stateRef.current;
      if (current.status !== "running") return;

      const nextRemaining = computeRemainingMs(current, Date.now());
      setRemainingMs(nextRemaining);

      if (nextRemaining <= 0) {
        handleSessionCompletion(current);
      }
    };

    tick();
    const intervalId = window.setInterval(tick, 250);
    return () => window.clearInterval(intervalId);
  }, [hydrated, state.status, state.endsAt, handleSessionCompletion]);

  // Distraction detection on document visibilitychange (active ONLY during running focus)
  useEffect(() => {
    if (!hydrated) return;

    const handleVisibilityChange = () => {
      const current = stateRef.current;
      const now = Date.now();

      if (document.visibilityState === "hidden") {
        if (
          shouldTriggerDistraction({
            status: current.status,
            mode: current.mode,
            visibilityState: document.visibilityState,
            lastNotifiedAt: current.lastDistractionNotifiedAt,
            now,
            cooldownMs: DISTRACTION_COOLDOWN_MS,
          })
        ) {
          applyState((prev) => ({
            ...prev,
            distractionCount: prev.distractionCount + 1,
            awayStartedAt: now,
            lastDistractionNotifiedAt: now,
          }));
          void showDistractionSystemNotification();
        }
        return;
      }

      if (document.visibilityState === "visible") {
        // Snap remaining time immediately after returning from background tab
        if (current.status === "running") {
          const nextRemaining = computeRemainingMs(current, now);
          setRemainingMs(nextRemaining);
          if (nextRemaining <= 0) {
            handleSessionCompletion(current);
            return;
          }
        }

        if (
          current.status === "running" &&
          current.mode === "focus" &&
          current.awayStartedAt !== null
        ) {
          const awayMs = Math.max(1000, now - current.awayStartedAt);
          applyState((prev) => ({
            ...prev,
            awayStartedAt: null,
          }));
          setDistractionAlert({
            awayMs,
            message: `Don't get distracted — you stepped away for ${formatAwayDuration(awayMs)}. Stay locked in.`,
          });
        }
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [hydrated, applyState, handleSessionCompletion]);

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

    setBreakCompleteMessage(null);
    setSessionStatus(null);

    if (current.status === "running") {
      const nextRemaining = computeRemainingMs(current, now);
      setRemainingMs(nextRemaining);
      applyState((prev) => ({
        ...prev,
        status: "paused",
        remainingMs: nextRemaining,
        endsAt: null,
        awayStartedAt: null,
      }));
      return;
    }

    // Starting or resuming from idle / paused / completed (break restart)
    if (current.mode === "focus") {
      requestNotificationPermissionOnStart();
    }

    const baseRemaining =
      current.status === "paused" && current.remainingMs > 0
        ? current.remainingMs
        : current.durationMinutes * 60_000;

    setRemainingMs(baseRemaining);
    applyState((prev) => ({
      ...prev,
      status: "running",
      remainingMs: baseRemaining,
      endsAt: now + baseRemaining,
      awayStartedAt: null,
      ...(current.status === "idle" || current.status === "completed"
        ? {
            distractionCount: 0,
            lastDistractionNotifiedAt: null,
            completionPersisted: false,
          }
        : {}),
    }));
  }, [applyState, requestNotificationPermissionOnStart]);

  const resetTimer = useCallback(() => {
    const current = stateRef.current;
    const fullMs = current.durationMinutes * 60_000;
    setBreakCompleteMessage(null);
    setSessionStatus(null);
    setDistractionAlert(null);
    setRemainingMs(fullMs);
    applyState((prev) => ({
      ...prev,
      status: "idle",
      remainingMs: fullMs,
      endsAt: null,
      distractionCount: 0,
      awayStartedAt: null,
      lastDistractionNotifiedAt: null,
      completionPersisted: false,
    }));
  }, [applyState]);

  const selectPreset = useCallback((minutes: number, breakMode = false) => {
    setBreakCompleteMessage(null);
    setSessionStatus(null);
    setDistractionAlert(null);

    const safeMinutes = breakMode ? BREAK_MINUTES : clampDurationMinutes(minutes);
    const fullMs = safeMinutes * 60_000;
    setRemainingMs(fullMs);

    applyState((prev) => ({
      ...prev,
      mode: breakMode ? "break" : "focus",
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
    }));
  }, [applyState]);

  const selectTask = useCallback(
    (taskId: string, durationMinutes?: number, taskLabel?: string | null) => {
      setBreakCompleteMessage(null);
      setSessionStatus(null);
      setDistractionAlert(null);

      const nextMinutes = taskId
        ? clampDurationMinutes(durationMinutes ?? DEFAULT_FOCUS_MINUTES)
        : DEFAULT_FOCUS_MINUTES;
      const fullMs = nextMinutes * 60_000;
      setRemainingMs(fullMs);

      applyState({
        ...createInitialFocusState(nextMinutes),
        selectedTaskId: taskId || "",
        selectedTaskLabel: taskId ? taskLabel ?? null : null,
      });
    },
    [applyState]
  );

  const syncInitialTask = useCallback(
    (taskId: string, durationMinutes: number, taskLabel?: string | null) => {
      if (!hydrated || !taskId) return;
      const current = stateRef.current;
      // Never clobber an active, paused, or completed session
      if (current.status !== "idle") return;
      if (current.selectedTaskId === taskId) return;

      const safeMinutes = clampDurationMinutes(durationMinutes);
      const fullMs = safeMinutes * 60_000;
      setRemainingMs(fullMs);
      applyState({
        ...createInitialFocusState(safeMinutes),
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
      isBreakMode: state.mode === "break",
      isRunning: state.status === "running",
      isPaused: state.status === "paused",
      isCompleted: state.status === "completed",
      submitting,
      sessionStatus,
      breakCompleteMessage,
      distractionAlert,
      notificationPermission,
      toggleTimer,
      resetTimer,
      selectPreset,
      selectTask,
      syncInitialTask,
      retrySaveSession,
      dismissSessionStatus: () => setSessionStatus(null),
      dismissBreakMessage: () => setBreakCompleteMessage(null),
      dismissDistractionAlert: () => setDistractionAlert(null),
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
      notificationPermission,
      toggleTimer,
      resetTimer,
      selectPreset,
      selectTask,
      syncInitialTask,
      retrySaveSession,
    ]
  );

  return (
    <FocusTimerContext.Provider value={value}>
      {children}

      {distractionAlert && (
        <div
          role="alert"
          className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))] md:bottom-5 left-1/2 -translate-x-1/2 z-[90] w-[calc(100vw-2rem)] max-w-md rounded-xl border border-amber-500/40 bg-card/95 backdrop-blur-md shadow-2xl px-4 py-3 flex items-start justify-between gap-3 text-foreground"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <AppIcon
              name="warning"
              className="text-amber-400 text-[18px] mt-0.5 shrink-0"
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
