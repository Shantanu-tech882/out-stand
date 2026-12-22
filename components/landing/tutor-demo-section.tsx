"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import {
  CheckCircle2,
  FileText,
  FolderOpen,
  Loader2,
  Pause,
  Play,
  Square,
  Volume2,
} from "lucide-react";
import { BrandLogo } from "@/components/ui/brand-logo";
import { ScrollReveal } from "@/components/landing/scroll-reveal";
import {
  TUTOR_DEMO_SAMPLES,
  buildDemoSpokenText,
  type DemoDepth,
} from "@/lib/landing/landing-data";
import { cn } from "@/lib/utils";

const PLAYBACK_SPEEDS = [1, 1.25, 1.5] as const;
type PlaybackSpeed = (typeof PLAYBACK_SPEEDS)[number];
type PlaybackStatus = "idle" | "loading" | "playing" | "paused";

const DEPTH_OPTIONS: readonly { id: DemoDepth; label: string }[] = [
  { id: "beginner", label: "Beginner" },
  { id: "intermediate", label: "Intermediate" },
  { id: "advanced", label: "Advanced" },
];

const EQ_BAR_DELAYS = ["0ms", "160ms", "320ms", "100ms", "260ms"];

function formatSeconds(sec: number): string {
  const safe = Number.isFinite(sec) ? Math.max(0, Math.floor(sec)) : 0;
  const mins = String(Math.floor(safe / 60)).padStart(2, "0");
  const rem = String(safe % 60).padStart(2, "0");
  return `${mins}:${rem}`;
}

export function TutorDemoSection() {
  const [sampleId, setSampleId] = useState<string>(TUTOR_DEMO_SAMPLES[0].id);
  const [depth, setDepth] = useState<DemoDepth>("intermediate");
  const [attachmentEnabled, setAttachmentEnabled] = useState<boolean>(true);

  const [playbackStatus, setPlaybackStatus] = useState<PlaybackStatus>("idle");
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [mediaDuration, setMediaDuration] = useState<number | null>(null);
  const [speed, setSpeed] = useState<PlaybackSpeed>(1);
  const [usingFallback, setUsingFallback] = useState<boolean>(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const loadedSrcRef = useRef<string | null>(null);
  const wantsPlayRef = useRef<boolean>(false);
  const playRequestIdRef = useRef<number>(0);
  const speedRef = useRef<PlaybackSpeed>(1);
  const fallbackTimerRef = useRef<number | null>(null);
  const fallbackElapsedRef = useRef<number>(0);
  const fallbackLastTickRef = useRef<number>(0);
  const usingFallbackRef = useRef<boolean>(false);

  const activeSample =
    TUTOR_DEMO_SAMPLES.find((item) => item.id === sampleId) ??
    TUTOR_DEMO_SAMPLES[0];
  const activeResponse = activeSample.responses[depth];
  const activeClip = activeSample.audioClips[depth];
  const totalSeconds = mediaDuration ?? activeClip.durationSeconds;

  const clearFallbackTimer = useCallback(() => {
    if (fallbackTimerRef.current !== null) {
      window.clearInterval(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
  }, []);

  const cancelSpeechFallback = useCallback(() => {
    clearFallbackTimer();
    fallbackElapsedRef.current = 0;
    usingFallbackRef.current = false;
    setUsingFallback(false);
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore browser speech synthesis cancellation failures
      }
    }
  }, [clearFallbackTimer]);

  const stopPlayback = useCallback(() => {
    playRequestIdRef.current += 1;
    wantsPlayRef.current = false;
    cancelSpeechFallback();

    const audio = audioRef.current;
    if (audio) {
      try {
        audio.pause();
        if (audio.readyState > 0) {
          audio.currentTime = 0;
        }
      } catch {
        // Ignore media reset errors during unmount/switch
      }
    }

    setPlaybackStatus("idle");
    setElapsedSeconds(0);
  }, [cancelSpeechFallback]);

  const startSpeechFallbackTimer = useCallback(
    (estimatedDuration: number) => {
      clearFallbackTimer();
      fallbackLastTickRef.current = Date.now();
      fallbackTimerRef.current = window.setInterval(() => {
        const now = Date.now();
        const deltaSec = Math.max(0, (now - fallbackLastTickRef.current) / 1000);
        fallbackLastTickRef.current = now;
        const next = Math.min(
          estimatedDuration,
          fallbackElapsedRef.current + deltaSec * speedRef.current
        );
        fallbackElapsedRef.current = next;
        setElapsedSeconds(next);
      }, 200);
    },
    [clearFallbackTimer]
  );

  const startSpeechFallback = useCallback(
    (spokenText: string, rate: PlaybackSpeed, estimatedDuration: number) => {
      if (
        typeof window === "undefined" ||
        !("speechSynthesis" in window) ||
        typeof SpeechSynthesisUtterance === "undefined"
      ) {
        wantsPlayRef.current = false;
        setPlaybackStatus("idle");
        setElapsedSeconds(0);
        return;
      }

      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore cancellation errors
      }

      usingFallbackRef.current = true;
      setUsingFallback(true);
      fallbackElapsedRef.current = 0;
      setElapsedSeconds(0);
      setMediaDuration(estimatedDuration);

      const utterance = new SpeechSynthesisUtterance(spokenText);
      utterance.rate = rate;
      utterance.lang = "en-US";
      const requestId = playRequestIdRef.current;

      utterance.onstart = () => {
        if (playRequestIdRef.current !== requestId) return;
        setPlaybackStatus("playing");
        startSpeechFallbackTimer(estimatedDuration);
      };
      utterance.onend = () => {
        if (playRequestIdRef.current !== requestId) return;
        clearFallbackTimer();
        wantsPlayRef.current = false;
        usingFallbackRef.current = false;
        setUsingFallback(false);
        fallbackElapsedRef.current = 0;
        setElapsedSeconds(0);
        setPlaybackStatus("idle");
      };
      utterance.onerror = () => {
        if (playRequestIdRef.current !== requestId) return;
        clearFallbackTimer();
        wantsPlayRef.current = false;
        usingFallbackRef.current = false;
        setUsingFallback(false);
        fallbackElapsedRef.current = 0;
        setElapsedSeconds(0);
        setPlaybackStatus("idle");
      };

      setPlaybackStatus("playing");
      startSpeechFallbackTimer(estimatedDuration);
      try {
        window.speechSynthesis.speak(utterance);
      } catch {
        clearFallbackTimer();
        wantsPlayRef.current = false;
        usingFallbackRef.current = false;
        setUsingFallback(false);
        setPlaybackStatus("idle");
      }
    },
    [clearFallbackTimer, startSpeechFallbackTimer]
  );

  // Stop any playing audio on unmount
  useEffect(() => {
    return () => {
      stopPlayback();
    };
  }, [stopPlayback]);

  const handleTogglePlay = () => {
    if (playbackStatus === "loading") {
      stopPlayback();
      return;
    }

    if (playbackStatus === "playing") {
      wantsPlayRef.current = false;
      if (usingFallbackRef.current) {
        clearFallbackTimer();
        try {
          window.speechSynthesis.pause();
        } catch {
          stopPlayback();
          return;
        }
      } else {
        audioRef.current?.pause();
      }
      setPlaybackStatus("paused");
      return;
    }

    if (playbackStatus === "paused" && usingFallbackRef.current) {
      wantsPlayRef.current = true;
      setPlaybackStatus("playing");
      startSpeechFallbackTimer(activeClip.durationSeconds);
      try {
        window.speechSynthesis.resume();
      } catch {
        stopPlayback();
      }
      return;
    }

    const audio = audioRef.current;
    const spokenText = buildDemoSpokenText(activeSample, depth);

    if (!audio) {
      playRequestIdRef.current += 1;
      wantsPlayRef.current = true;
      startSpeechFallback(spokenText, speedRef.current, activeClip.durationSeconds);
      return;
    }

    const requestId = ++playRequestIdRef.current;
    wantsPlayRef.current = true;
    usingFallbackRef.current = false;
    setUsingFallback(false);
    setPlaybackStatus("loading");

    // Load strictly on-demand inside the user click/tap gesture (preload="none")
    if (loadedSrcRef.current !== activeClip.src) {
      audio.src = activeClip.src;
      loadedSrcRef.current = activeClip.src;
      setMediaDuration(null);
      setElapsedSeconds(0);
      audio.load();
    }

    audio.playbackRate = speedRef.current;

    const playPromise = audio.play();
    if (playPromise && typeof playPromise.then === "function") {
      playPromise
        .then(() => {
          if (playRequestIdRef.current !== requestId) {
            audio.pause();
            return;
          }
          audio.playbackRate = speedRef.current;
          setPlaybackStatus("playing");
        })
        .catch((err: unknown) => {
          if (playRequestIdRef.current !== requestId) return;
          const errName = err instanceof Error ? err.name : "";
          if (errName === "AbortError") {
            return;
          }
          // Automatic fallback only if the static audio clip fails to load/play
          startSpeechFallback(spokenText, speedRef.current, activeClip.durationSeconds);
        });
    }
  };

  const handleCycleSpeed = () => {
    const idx = PLAYBACK_SPEEDS.indexOf(speed);
    const nextSpeed = PLAYBACK_SPEEDS[(idx + 1) % PLAYBACK_SPEEDS.length];
    speedRef.current = nextSpeed;
    setSpeed(nextSpeed);

    if (audioRef.current && !usingFallbackRef.current) {
      audioRef.current.playbackRate = nextSpeed;
    } else if (usingFallbackRef.current && playbackStatus === "playing") {
      const spokenText = buildDemoSpokenText(activeSample, depth);
      startSpeechFallback(spokenText, nextSpeed, activeClip.durationSeconds);
    }
  };

  const handleSelectSample = (nextId: string) => {
    stopPlayback();
    loadedSrcRef.current = null;
    setMediaDuration(null);
    setSampleId(nextId);
  };

  const handleSelectDepth = (nextDepth: DemoDepth) => {
    stopPlayback();
    loadedSrcRef.current = null;
    setMediaDuration(null);
    setDepth(nextDepth);
  };

  const handleDepthKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    currentIdx: number
  ) => {
    let nextIdx: number | null = null;
    if (event.key === "ArrowRight") nextIdx = (currentIdx + 1) % DEPTH_OPTIONS.length;
    else if (event.key === "ArrowLeft")
      nextIdx = (currentIdx - 1 + DEPTH_OPTIONS.length) % DEPTH_OPTIONS.length;
    else if (event.key === "Home") nextIdx = 0;
    else if (event.key === "End") nextIdx = DEPTH_OPTIONS.length - 1;
    if (nextIdx === null) return;

    event.preventDefault();
    const nextOption = DEPTH_OPTIONS[nextIdx];
    handleSelectDepth(nextOption.id);
    const tabs = event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>(
      '[role="tab"]'
    );
    tabs?.[nextIdx]?.focus();
  };

  const progressPercent =
    totalSeconds > 0 ? Math.min(100, (elapsedSeconds / totalSeconds) * 100) : 0;

  return (
    <section
      id="demo"
      className="scroll-mt-20 py-14 sm:py-24 border-t border-border/60"
    >
      {/* Hidden on-demand HTMLAudioElement — zero bytes fetched until Listen is clicked */}
      <audio
        ref={audioRef}
        preload="none"
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) {
            setMediaDuration(d);
          }
          e.currentTarget.playbackRate = speedRef.current;
        }}
        onTimeUpdate={(e) => {
          if (!usingFallbackRef.current) {
            setElapsedSeconds(e.currentTarget.currentTime);
          }
        }}
        onWaiting={() => {
          if (wantsPlayRef.current && !usingFallbackRef.current) {
            setPlaybackStatus("loading");
          }
        }}
        onPlaying={(e) => {
          if (wantsPlayRef.current && !usingFallbackRef.current) {
            e.currentTarget.playbackRate = speedRef.current;
            setPlaybackStatus("playing");
          }
        }}
        onEnded={() => {
          if (usingFallbackRef.current) return;
          wantsPlayRef.current = false;
          setPlaybackStatus("idle");
          setElapsedSeconds(0);
          if (audioRef.current) {
            audioRef.current.currentTime = 0;
          }
        }}
        onError={() => {
          if (!wantsPlayRef.current || usingFallbackRef.current) return;
          if (loadedSrcRef.current !== activeClip.src) return;
          const spokenText = buildDemoSpokenText(activeSample, depth);
          startSpeechFallback(spokenText, speedRef.current, activeClip.durationSeconds);
        }}
      />

      <div className="mx-auto max-w-6xl safe-main-px">
        <ScrollReveal className="max-w-2xl">
          <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-cyan-400">
            Interactive Tutor Sandbox
          </p>
          <h2 className="mt-2 text-[26px] sm:text-headline-lg font-bold tracking-tight text-foreground">
            Same question. Three levels of understanding.
          </h2>
          <p className="mt-3 text-body-md text-muted-foreground">
            Pick an academic topic, toggle the attached lecture file, adjust the
            explanation depth, or click{" "}
            <span className="text-foreground font-medium">Listen</span> to hear
            the real voice preview.
          </p>
        </ScrollReveal>

        <ScrollReveal delayMs={80} className="mt-8 sm:mt-10">
          <div className="rounded-2xl border border-border bg-surface-1/90 overflow-hidden shadow-xl shadow-black/30">
            {/* Top Toolbar: Sample Topic Selector + Depth Switcher */}
            <div className="p-3.5 sm:p-5 border-b border-border bg-sidebar/70 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3.5 sm:gap-4">
              {/* Sample Topic Pills */}
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                {TUTOR_DEMO_SAMPLES.map((sample) => {
                  const selected = sample.id === activeSample.id;
                  return (
                    <button
                      key={sample.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => handleSelectSample(sample.id)}
                      className={cn(
                        "min-h-[40px] sm:min-h-0 px-3 sm:px-3.5 py-2 rounded-lg text-[12px] sm:text-[13px] font-medium border transition-colors",
                        selected
                          ? "bg-primary/15 border-primary/50 text-foreground"
                          : "bg-surface-1 border-border text-muted-foreground hover:text-foreground hover:border-border-hover"
                      )}
                    >
                      {sample.shortLabel}
                    </button>
                  );
                })}
              </div>

              {/* Explanation Depth Switcher */}
              <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto max-w-full">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground shrink-0">
                  Depth
                </span>
                <div
                  role="tablist"
                  aria-label="Tutor explanation depth"
                  className="inline-flex flex-wrap items-center p-1 rounded-lg bg-surface-0 border border-border max-w-full"
                >
                  {DEPTH_OPTIONS.map((opt, idx) => (
                    <button
                      key={opt.id}
                      id={`demo-depth-tab-${opt.id}`}
                      type="button"
                      role="tab"
                      aria-selected={depth === opt.id}
                      aria-controls="demo-depth-panel"
                      tabIndex={depth === opt.id ? 0 : -1}
                      onClick={() => handleSelectDepth(opt.id)}
                      onKeyDown={(e) => handleDepthKeyDown(e, idx)}
                      className={cn(
                        "min-h-[38px] sm:min-h-0 px-2.5 sm:px-3 py-1.5 rounded-md text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        depth === opt.id
                          ? "bg-primary text-primary-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Sandbox Body */}
            <div className="p-3.5 sm:p-6 lg:p-7 space-y-4 sm:space-y-5">
              {/* Context & Attachment Toggle Row */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 text-[12px] text-muted-foreground min-w-0">
                  <span className="px-2.5 py-1 rounded-md bg-surface-2 border border-border text-foreground font-medium">
                    {activeSample.subject}
                  </span>
                  <span className="truncate">{activeSample.topic}</span>
                </div>

                {/* Clickable Attachment Chip */}
                <button
                  type="button"
                  aria-pressed={attachmentEnabled}
                  onClick={() => setAttachmentEnabled((prev) => !prev)}
                  className={cn(
                    "inline-flex items-center gap-2 min-h-[40px] sm:min-h-0 px-3 py-1.5 rounded-lg border text-[12px] font-medium transition-colors self-start sm:self-auto max-w-full min-w-0",
                    attachmentEnabled
                      ? "bg-cyan-500/10 border-cyan-500/35 text-cyan-200 hover:bg-cyan-500/15"
                      : "bg-surface-0 border-border text-muted-foreground hover:text-foreground hover:border-border-hover"
                  )}
                >
                  {activeSample.attachment.kind === "drive" ? (
                    <FolderOpen className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <FileText className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span className="truncate">{activeSample.attachment.name}</span>
                  <span
                    className={cn(
                      "px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide shrink-0",
                      attachmentEnabled
                        ? "bg-cyan-400/20 text-cyan-300"
                        : "bg-surface-2 text-muted-foreground"
                    )}
                  >
                    {attachmentEnabled ? "Attached" : "Off"}
                  </span>
                </button>
              </div>

              {/* Student Prompt Bubble */}
              <div className="flex justify-end">
                <div className="max-w-[95%] sm:max-w-[78%] rounded-2xl rounded-tr-sm bg-primary/15 border border-primary/30 px-3.5 sm:px-4 py-3 text-body-sm text-foreground">
                  {activeSample.prompt}
                </div>
              </div>

              {/* Tutor Response Card (smooth cross-fade on sample/depth change) */}
              <div
                key={`${activeSample.id}-${depth}`}
                id="demo-depth-panel"
                role="tabpanel"
                aria-labelledby={`demo-depth-tab-${depth}`}
                className="landing-crossfade flex items-start gap-2.5 sm:gap-4 min-w-0"
              >
                <BrandLogo size={24} boxed className="mt-0.5 shrink-0 hidden min-[390px]:inline-flex" />

                <div className="flex-1 min-w-0 rounded-2xl rounded-tl-sm border border-border bg-surface-0/85 p-3.5 sm:p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-[15px] sm:text-[17px] font-semibold text-foreground leading-snug">
                      {activeResponse.headline}
                    </h3>
                    <span className="px-2 py-0.5 rounded-full bg-surface-2 border border-border text-[10px] uppercase tracking-wider font-semibold text-muted-foreground">
                      {depth}
                    </span>
                  </div>

                  <p className="text-body-sm text-foreground/90 leading-relaxed">
                    {activeResponse.summary}
                  </p>

                  <ul className="space-y-2">
                    {activeResponse.bullets.map((bullet, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2.5 text-body-sm text-muted-foreground leading-relaxed"
                      >
                        <CheckCircle2 className="w-4 h-4 text-cyan-400/90 mt-0.5 shrink-0" />
                        <span>{bullet}</span>
                      </li>
                    ))}
                  </ul>

                  {activeResponse.formula && (
                    <div className="px-3 sm:px-3.5 py-2.5 rounded-xl bg-surface-2 border border-border/80 font-mono text-[11px] sm:text-[12px] text-cyan-300 overflow-x-auto">
                      {activeResponse.formula}
                    </div>
                  )}

                  <div className="rounded-lg border border-border/80 bg-surface-1/70 px-3.5 py-2.5 text-[13px] text-foreground/90">
                    <span className="font-semibold text-primary mr-1.5">
                      Key takeaway:
                    </span>
                    {activeResponse.takeaway}
                  </div>

                  {/* Grounded Document Context Indicator */}
                  <p className="text-[12px] text-muted-foreground flex items-start gap-2">
                    <FileText
                      className={cn(
                        "w-3.5 h-3.5 mt-0.5 shrink-0",
                        attachmentEnabled ? "text-cyan-400" : "text-muted-foreground/70"
                      )}
                    />
                    <span>
                      {attachmentEnabled
                        ? activeSample.attachment.groundedNote
                        : activeSample.generalNote}
                    </span>
                  </p>

                  {/* Real Read-Aloud Listen Narration Bar (on-demand HTMLAudioElement + speechSynthesis fallback) */}
                  <div className="pt-3 border-t border-border/70 flex flex-wrap items-center gap-2.5">
                    {playbackStatus === "idle" ? (
                      <>
                        <button
                          type="button"
                          onClick={handleTogglePlay}
                          aria-label="Listen to AI voice preview"
                          className="inline-flex items-center gap-1.5 min-h-[42px] sm:min-h-0 px-3.5 py-2 sm:py-1.5 rounded-lg border border-border bg-surface-1 text-[12px] font-medium text-foreground hover:border-primary/50 hover:bg-surface-2 transition-colors"
                        >
                          <Volume2 className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                          <span>Listen</span>
                          <span className="text-muted-foreground text-[11px] ml-0.5 tabular-nums">
                            ({formatSeconds(totalSeconds)})
                          </span>
                        </button>
                        <span className="text-[11px] text-muted-foreground leading-snug">
                          Real AI voice preview — click Listen to hear this explanation
                        </span>
                      </>
                    ) : (
                      <div className="w-full flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={handleTogglePlay}
                          aria-label={
                            playbackStatus === "loading"
                              ? "Cancel loading audio"
                              : playbackStatus === "playing"
                                ? "Pause audio narration"
                                : "Resume audio narration"
                          }
                          className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-0 px-3 sm:px-2.5 py-1.5 rounded-lg border border-primary/40 bg-primary/15 text-[12px] font-semibold text-foreground hover:bg-primary/20 transition-colors shrink-0"
                        >
                          {playbackStatus === "loading" ? (
                            <>
                              <Loader2 className="w-3 h-3 animate-spin shrink-0" />
                              <span>Loading...</span>
                            </>
                          ) : playbackStatus === "playing" ? (
                            <>
                              <Pause className="w-3 h-3 shrink-0" />
                              <span>Pause</span>
                            </>
                          ) : (
                            <>
                              <Play className="w-3 h-3 shrink-0" />
                              <span>Resume</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={stopPlayback}
                          aria-label="Stop audio narration"
                          className="inline-flex items-center justify-center min-h-[40px] min-w-[40px] sm:min-h-0 sm:min-w-0 w-9 h-9 sm:w-7 sm:h-7 rounded-lg border border-border bg-surface-1 text-muted-foreground hover:text-foreground transition-colors shrink-0"
                        >
                          <Square className="w-2.5 h-2.5 fill-current" />
                        </button>

                        {/* Animated Equalizer Bars (driven by live playbackState) */}
                        <div
                          aria-hidden="true"
                          className="flex items-end gap-[3px] h-4 px-1 shrink-0"
                        >
                          {EQ_BAR_DELAYS.map((delay, i) => (
                            <span
                              key={i}
                              className={cn(
                                "w-[3px] h-full rounded-full bg-cyan-400",
                                playbackStatus === "playing"
                                  ? "landing-eq-bar"
                                  : "scale-y-[0.35] opacity-60"
                              )}
                              style={{ animationDelay: delay }}
                            />
                          ))}
                        </div>

                        {/* Speed Pill */}
                        <button
                          type="button"
                          onClick={handleCycleSpeed}
                          aria-label={`Change playback speed (currently ${speed}x)`}
                          className="ml-auto sm:ml-0 sm:order-last min-h-[40px] sm:min-h-0 px-2.5 sm:px-2 py-1 rounded-md border border-border bg-surface-1 text-[11px] font-semibold text-foreground hover:border-primary/50 transition-colors tabular-nums shrink-0"
                        >
                          {speed}x
                        </button>

                        {/* Progress Track (wraps cleanly full-width on narrow phones) */}
                        <div className="basis-full sm:basis-auto flex-1 min-w-[110px] flex items-center gap-2 pt-0.5 sm:pt-0">
                          <div
                            role="progressbar"
                            aria-label="Audio playback progress"
                            aria-valuemin={0}
                            aria-valuemax={Math.round(totalSeconds)}
                            aria-valuenow={Math.round(elapsedSeconds)}
                            className="flex-1 h-1.5 rounded-full bg-surface-2 overflow-hidden"
                          >
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-primary to-cyan-400 transition-[width] duration-200 ease-linear"
                              style={{ width: `${progressPercent}%` }}
                            />
                          </div>
                          <span className="font-mono text-[11px] text-muted-foreground tabular-nums shrink-0">
                            {formatSeconds(elapsedSeconds)} /{" "}
                            {formatSeconds(totalSeconds)}
                          </span>
                        </div>
                      </div>
                    )}

                    {playbackStatus !== "idle" && (
                      <span className="text-[11px] text-muted-foreground">
                        {usingFallback
                          ? "Playing via browser voice fallback"
                          : "Real AI voice preview — click Pause or Stop anytime"}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Subtle Footer Note */}
            <div className="px-4 sm:px-6 py-3 border-t border-border/70 bg-sidebar/50 flex flex-wrap items-center justify-between gap-2 text-[12px] text-muted-foreground">
              <span>
                Interactive sample preview — sign in to ask your own questions.
              </span>
              <span className="text-[11px] text-muted-foreground/80">
                Pre-recorded clips · No credits used
              </span>
            </div>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}
