"use client";

import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  CalendarCheck2,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  Layers,
  ListChecks,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  StickyNote,
  Timer,
  Volume2,
  XCircle,
} from "lucide-react";
import { ScrollReveal } from "@/components/landing/scroll-reveal";
import {
  FLASHCARD_DEMO_CARDS,
  PLANNER_DEMO_TASKS,
  QUIZ_DEMO_QUESTIONS,
  SUBJECT_PROGRESS_DEMO,
  TUTOR_SOURCE_CHIPS,
} from "@/lib/landing/landing-data";
import {
  DEFAULT_RELAX_MINUTES,
  FOCUS_PRESETS,
  formatCountdown,
} from "@/lib/focus/focus-timer";
import { cn } from "@/lib/utils";

const SOURCE_ICON_MAP = {
  pdf: FileText,
  docx: FileText,
  image: ImageIcon,
  drive: FolderOpen,
  notes: StickyNote,
} as const;

const FOCUS_DEMO_PRESETS = FOCUS_PRESETS.slice(0, 3); // 30m, 60m, 2h

export function BentoFeaturesSection() {
  // 1. Tutor Source Chips
  const [selectedSourceId, setSelectedSourceId] = useState<string>(
    TUTOR_SOURCE_CHIPS[0].id
  );
  const selectedSource =
    TUTOR_SOURCE_CHIPS.find((c) => c.id === selectedSourceId) ??
    TUTOR_SOURCE_CHIPS[0];

  // 2. Flashcard Flip Micro-Widget
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [ratingNotice, setRatingNotice] = useState<string | null>(null);
  const currentCard = FLASHCARD_DEMO_CARDS[cardIndex];

  const handleStepCard = (delta: number) => {
    setFlipped(false);
    setRatingNotice(null);
    setCardIndex(
      (prev) =>
        (prev + delta + FLASHCARD_DEMO_CARDS.length) %
        FLASHCARD_DEMO_CARDS.length
    );
  };

  const handleRateCard = (label: string, interval: string) => {
    setRatingNotice(`${label} · scheduled ${interval}`);
    setFlipped(false);
    setCardIndex((prev) => (prev + 1) % FLASHCARD_DEMO_CARDS.length);
  };

  // 3. Quiz MCQ Micro-Widget
  const [quizIndex, setQuizIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const currentQuiz = QUIZ_DEMO_QUESTIONS[quizIndex];

  const handleNextQuiz = () => {
    setSelectedOption(null);
    setQuizIndex((prev) => (prev + 1) % QUIZ_DEMO_QUESTIONS.length);
  };

  // 4. Focus Timer Micro-Widget
  const [focusMode, setFocusMode] = useState<"focus" | "break">("focus");
  const [focusMinutes, setFocusMinutes] = useState<number>(
    FOCUS_DEMO_PRESETS[0].minutes
  );
  const [remainingSeconds, setRemainingSeconds] = useState<number>(
    FOCUS_DEMO_PRESETS[0].minutes * 60
  );
  const [timerRunning, setTimerRunning] = useState<boolean>(false);
  const remainingRef = useRef<number>(FOCUS_DEMO_PRESETS[0].minutes * 60);
  const endsAtRef = useRef<number>(0);

  const setSyncedRemaining = (seconds: number) => {
    remainingRef.current = seconds;
    setRemainingSeconds(seconds);
  };

  useEffect(() => {
    if (!timerRunning) return;

    endsAtRef.current = Date.now() + remainingRef.current * 1000;
    const id = window.setInterval(() => {
      const next = Math.max(0, Math.ceil((endsAtRef.current - Date.now()) / 1000));
      if (next <= 0) {
        remainingRef.current = 0;
        setRemainingSeconds(0);
        setTimerRunning(false);
        return;
      }
      if (next !== remainingRef.current) {
        remainingRef.current = next;
        setRemainingSeconds(next);
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const activeTotalSeconds =
    (focusMode === "break" ? DEFAULT_RELAX_MINUTES : focusMinutes) * 60;

  const handleToggleTimer = () => {
    if (timerRunning) {
      setTimerRunning(false);
      return;
    }
    if (remainingRef.current <= 0) {
      setSyncedRemaining(activeTotalSeconds);
    }
    setTimerRunning(true);
  };

  const handleSwitchFocusMode = (nextMode: "focus" | "break") => {
    setTimerRunning(false);
    setFocusMode(nextMode);
    setSyncedRemaining(
      (nextMode === "break" ? DEFAULT_RELAX_MINUTES : focusMinutes) * 60
    );
  };

  const handleSelectFocusPreset = (minutes: number) => {
    setTimerRunning(false);
    setFocusMode("focus");
    setFocusMinutes(minutes);
    setSyncedRemaining(minutes * 60);
  };

  const handleResetTimer = () => {
    setTimerRunning(false);
    setSyncedRemaining(
      (focusMode === "break" ? DEFAULT_RELAX_MINUTES : focusMinutes) * 60
    );
  };

  const focusProgress =
    activeTotalSeconds > 0
      ? Math.min(100, ((activeTotalSeconds - remainingSeconds) / activeTotalSeconds) * 100)
      : 0;

  // 5. Study Planner Checklist Micro-Widget
  const [completedTaskIds, setCompletedTaskIds] = useState<string[]>([
    PLANNER_DEMO_TASKS[1].id,
  ]);
  const toggleTask = (id: string) => {
    setCompletedTaskIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };
  const remainingMinutes = PLANNER_DEMO_TASKS.filter(
    (task) => !completedTaskIds.includes(task.id)
  ).reduce((sum, task) => sum + task.durationMinutes, 0);
  const plannerPercent = Math.round(
    (completedTaskIds.length / PLANNER_DEMO_TASKS.length) * 100
  );

  // 6. Subjects, Notes & Progress Micro-Widget
  const [activeSubjectId, setActiveSubjectId] = useState<string>(
    SUBJECT_PROGRESS_DEMO[0].id
  );
  const activeSubject =
    SUBJECT_PROGRESS_DEMO.find((s) => s.id === activeSubjectId) ??
    SUBJECT_PROGRESS_DEMO[0];
  const subjectPercent = Math.round(
    (activeSubject.completedTopics / activeSubject.totalTopics) * 100
  );

  return (
    <section
      id="features"
      className="scroll-mt-20 py-16 sm:py-24 border-t border-border/60"
    >
      <div className="mx-auto max-w-6xl safe-main-px">
        <ScrollReveal className="max-w-2xl">
          <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-cyan-400">
            Inside OUT-STAND
          </p>
          <h2 className="mt-2 text-[28px] sm:text-headline-lg font-bold tracking-tight text-foreground">
            Every study tool, connected to your syllabus
          </h2>
          <p className="mt-3 text-body-md text-muted-foreground">
            Click around the real modules built into OUT-STAND—no sign-up
            required to try these mini previews.
          </p>
        </ScrollReveal>

        <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-4 sm:gap-5">
          {/* Card 1: AI Study Tutor */}
          <ScrollReveal className="md:col-span-2 lg:col-span-7">
            <div className="h-full rounded-2xl border border-border bg-surface-1/85 p-5 sm:p-6 flex flex-col justify-between gap-5 hover:border-border-hover transition-colors">
              <div>
                <div className="flex items-center gap-2.5 text-cyan-400 mb-3">
                  <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-cyan-500/10 border border-cyan-500/25">
                    <Sparkles className="w-4 h-4" />
                  </span>
                  <span className="text-[12px] font-semibold uppercase tracking-wider">
                    AI Study Tutor
                  </span>
                </div>
                <h3 className="text-[20px] font-semibold text-foreground tracking-tight">
                  Ground answers in your PDFs, Word docs, images &amp; Drive files
                </h3>
                <p className="mt-2 text-body-sm text-muted-foreground leading-relaxed">
                  Import coursework right into chat, tune explanation depth from
                  Beginner to Advanced, and use built-in{" "}
                  <span className="text-foreground font-medium">Listen</span>{" "}
                  narration at 1x, 1.25x, or 1.5x speed.
                </p>
              </div>

              <div className="rounded-xl border border-border bg-surface-0/85 p-4 space-y-3">
                <div className="flex flex-wrap gap-2">
                  {TUTOR_SOURCE_CHIPS.map((chip) => {
                    const Icon = SOURCE_ICON_MAP[chip.id];
                    const active = chip.id === selectedSource.id;
                    return (
                      <button
                        key={chip.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setSelectedSourceId(chip.id)}
                        className={cn(
                          "inline-flex items-center gap-1.5 min-h-[38px] sm:min-h-0 px-3 py-1.5 rounded-lg border text-[12px] font-medium transition-colors",
                          active
                            ? "bg-primary/15 border-primary/50 text-foreground"
                            : "bg-surface-1 border-border text-muted-foreground hover:text-foreground hover:border-border-hover"
                        )}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span>{chip.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/70">
                  <p
                    key={selectedSource.id}
                    className="landing-crossfade text-[13px] text-foreground/90 min-w-0"
                  >
                    {selectedSource.detail}
                  </p>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-surface-2 border border-border text-[11px] font-medium text-cyan-300 shrink-0">
                    <Volume2 className="w-3 h-3" />
                    Read-aloud 1x · 1.25x · 1.5x
                  </span>
                </div>
              </div>
            </div>
          </ScrollReveal>

          {/* Card 2: Flashcards Flip Widget */}
          <ScrollReveal delayMs={60} className="md:col-span-1 lg:col-span-5">
            <div className="h-full rounded-2xl border border-border bg-surface-1/85 p-5 sm:p-6 flex flex-col justify-between gap-4 hover:border-border-hover transition-colors">
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2.5 text-primary">
                    <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-primary/10 border border-primary/25">
                      <Layers className="w-4 h-4" />
                    </span>
                    <span className="text-[12px] font-semibold uppercase tracking-wider">
                      Flashcards
                    </span>
                  </div>
                  <span className="text-[11px] text-muted-foreground font-medium">
                    Spaced Repetition
                  </span>
                </div>
                <h3 className="text-[18px] font-semibold text-foreground tracking-tight">
                  Click to flip Question ↔ Answer
                </h3>
              </div>

              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => {
                    setFlipped((prev) => !prev);
                    setRatingNotice(null);
                  }}
                  aria-label={
                    flipped
                      ? "Flip card back to question"
                      : "Flip card to reveal answer"
                  }
                  className={cn(
                    "w-full min-h-[146px] text-left rounded-xl border p-4 flex flex-col justify-between transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    flipped
                      ? "bg-primary/10 border-primary/45"
                      : "bg-surface-0/90 border-border hover:border-border-hover"
                  )}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="uppercase tracking-wider font-semibold text-muted-foreground">
                      {flipped ? "Answer" : "Question"} · {currentCard.subject}
                    </span>
                    <span className="text-cyan-400 font-medium">
                      {cardIndex + 1}/{FLASHCARD_DEMO_CARDS.length}
                    </span>
                  </div>

                  <p
                    key={`${currentCard.id}-${flipped ? "a" : "q"}`}
                    className="landing-crossfade text-[14px] text-foreground leading-relaxed my-3"
                  >
                    {flipped ? currentCard.answer : currentCard.prompt}
                  </p>

                  <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                    <span>
                      {flipped ? currentCard.hint : "Tap card to reveal answer"}
                    </span>
                    <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                  </div>
                </button>

                {/* Controls: Rating when flipped or prev/next */}
                {flipped ? (
                  <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                    <button
                      type="button"
                      onClick={() => handleRateCard("Again", "in 1d")}
                      className="min-h-[40px] sm:min-h-0 h-9 sm:h-8 rounded-lg border border-destructive/40 bg-destructive/10 text-[11px] sm:text-[12px] font-medium text-foreground hover:bg-destructive/20 transition-colors"
                    >
                      Again · 1d
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRateCard("Good", "in 3d")}
                      className="min-h-[40px] sm:min-h-0 h-9 sm:h-8 rounded-lg border border-primary/40 bg-primary/15 text-[11px] sm:text-[12px] font-medium text-foreground hover:bg-primary/25 transition-colors"
                    >
                      Good · 3d
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRateCard("Easy", "in 7d")}
                      className="min-h-[40px] sm:min-h-0 h-9 sm:h-8 rounded-lg border border-success/40 bg-success/10 text-[11px] sm:text-[12px] font-medium text-foreground hover:bg-success/20 transition-colors"
                    >
                      Easy · 7d
                    </button>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => handleStepCard(-1)}
                        aria-label="Previous flashcard"
                        className="inline-flex items-center gap-1 min-h-[40px] sm:min-h-0 h-9 sm:h-8 px-2.5 rounded-lg border border-border bg-surface-0 text-[12px] text-muted-foreground hover:text-foreground transition-colors shrink-0"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                        Prev
                      </button>
                      <span className="text-[11px] text-muted-foreground text-center">
                        SM-2 queue
                      </span>
                      <button
                        type="button"
                        onClick={() => handleStepCard(1)}
                        aria-label="Next flashcard"
                        className="inline-flex items-center gap-1 min-h-[40px] sm:min-h-0 h-9 sm:h-8 px-2.5 rounded-lg border border-border bg-surface-0 text-[12px] text-muted-foreground hover:text-foreground transition-colors shrink-0"
                      >
                        Next
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {ratingNotice && (
                      <p
                        aria-live="polite"
                        className="text-[11px] text-cyan-300 text-center"
                      >
                        {ratingNotice}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          </ScrollReveal>

          {/* Card 3: Quizzes MCQ Micro-Widget */}
          <ScrollReveal className="md:col-span-1 lg:col-span-5">
            <div className="h-full rounded-2xl border border-border bg-surface-1/85 p-5 sm:p-6 flex flex-col justify-between gap-4 hover:border-border-hover transition-colors">
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2.5 text-cyan-400">
                    <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-cyan-500/10 border border-cyan-500/25">
                      <ListChecks className="w-4 h-4" />
                    </span>
                    <span className="text-[12px] font-semibold uppercase tracking-wider">
                      Quizzes
                    </span>
                  </div>
                  <span className="text-[11px] text-muted-foreground">
                    {currentQuiz.subject}
                  </span>
                </div>
                <p className="text-[15px] font-semibold text-foreground leading-snug">
                  {currentQuiz.question}
                </p>
              </div>

              <div className="space-y-2">
                {currentQuiz.options.map((option, idx) => {
                  const answered = selectedOption !== null;
                  const isSelected = selectedOption === idx;
                  const isCorrect = idx === currentQuiz.correctIndex;

                  return (
                    <button
                      key={`${currentQuiz.id}-${idx}`}
                      type="button"
                      onClick={() => setSelectedOption(idx)}
                      className={cn(
                        "w-full text-left px-3.5 py-2.5 rounded-lg border text-[13px] flex items-center justify-between gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        !answered &&
                          "bg-surface-0/85 border-border text-foreground/90 hover:border-primary/50 hover:bg-surface-2",
                        answered &&
                          isCorrect &&
                          "bg-success/10 border-success/50 text-foreground",
                        answered &&
                          isSelected &&
                          !isCorrect &&
                          "bg-destructive/10 border-destructive/50 text-foreground",
                        answered &&
                          !isSelected &&
                          !isCorrect &&
                          "bg-surface-0/50 border-border/60 text-muted-foreground"
                      )}
                    >
                      <span>{option}</span>
                      {answered && isCorrect && (
                        <CheckCircle2 className="w-4 h-4 text-success shrink-0" />
                      )}
                      {answered && isSelected && !isCorrect && (
                        <XCircle className="w-4 h-4 text-destructive shrink-0" />
                      )}
                    </button>
                  );
                })}

                {selectedOption !== null && (
                  <div className="landing-crossfade mt-2 rounded-lg bg-surface-0 border border-border px-3 py-2.5 space-y-2">
                    <p className="text-[12px] text-muted-foreground leading-relaxed">
                      <span
                        className={cn(
                          "font-semibold mr-1.5",
                          selectedOption === currentQuiz.correctIndex
                            ? "text-success"
                            : "text-destructive"
                        )}
                      >
                        {selectedOption === currentQuiz.correctIndex
                          ? "Correct."
                          : "Not quite."}
                      </span>
                      {currentQuiz.explanation}
                    </p>
                    <button
                      type="button"
                      onClick={handleNextQuiz}
                      className="text-[12px] font-semibold text-cyan-400 hover:text-cyan-300 transition-colors"
                    >
                      Next question →
                    </button>
                  </div>
                )}
              </div>
            </div>
          </ScrollReveal>

          {/* Card 4: Focus Mode Timer Micro-Widget */}
          <ScrollReveal delayMs={60} className="md:col-span-2 lg:col-span-7">
            <div className="h-full rounded-2xl border border-border bg-surface-1/85 p-5 sm:p-6 flex flex-col justify-between gap-5 hover:border-border-hover transition-colors">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2.5 text-primary mb-3">
                    <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-primary/10 border border-primary/25">
                      <Timer className="w-4 h-4" />
                    </span>
                    <span className="text-[12px] font-semibold uppercase tracking-wider">
                      Focus Mode
                    </span>
                  </div>
                  <h3 className="text-[20px] font-semibold text-foreground tracking-tight">
                    Deep work blocks with distraction guardrails
                  </h3>
                  <p className="mt-1.5 text-body-sm text-muted-foreground">
                    Link sessions to study tasks, switch between Focus and Relax
                    cycles, and stay accountable with a 5-distraction / 120s
                    away reset guard.
                  </p>
                </div>

                {/* Cycle Indicator Pill */}
                <div className="inline-flex items-center p-1 rounded-lg bg-surface-0 border border-border shrink-0">
                  <button
                    type="button"
                    aria-pressed={focusMode === "focus"}
                    onClick={() => handleSwitchFocusMode("focus")}
                    className={cn(
                      "px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors",
                      focusMode === "focus"
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    Focus
                  </button>
                  <button
                    type="button"
                    aria-pressed={focusMode === "break"}
                    onClick={() => handleSwitchFocusMode("break")}
                    className={cn(
                      "px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors",
                      focusMode === "break"
                        ? "bg-cyan-500/20 text-cyan-300"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    Relax {DEFAULT_RELAX_MINUTES}m
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-border bg-surface-0/85 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="space-y-2 min-w-0">
                  <div className="font-mono text-[38px] sm:text-[42px] font-bold leading-none tracking-tight text-foreground tabular-nums">
                    {formatCountdown(remainingSeconds)}
                  </div>
                  <div className="w-full sm:w-52 h-1.5 rounded-full bg-surface-2 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-primary to-cyan-400 transition-[width] duration-300"
                      style={{ width: `${focusProgress}%` }}
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {FOCUS_DEMO_PRESETS.map((preset) => (
                      <button
                        key={preset.minutes}
                        type="button"
                        onClick={() => handleSelectFocusPreset(preset.minutes)}
                        className={cn(
                          "px-2.5 py-1 rounded-md border text-[11px] font-medium transition-colors",
                          focusMode === "focus" &&
                            focusMinutes === preset.minutes
                            ? "border-primary/50 bg-primary/15 text-foreground"
                            : "border-border bg-surface-1 text-muted-foreground hover:text-foreground"
                        )}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleToggleTimer}
                    className="inline-flex items-center justify-center gap-2 min-h-[44px] sm:min-h-0 h-11 sm:h-10 px-4 rounded-lg bg-primary text-primary-foreground text-body-sm font-semibold hover:bg-primary-hover transition-colors"
                  >
                    {timerRunning ? (
                      <>
                        <Pause className="w-4 h-4 shrink-0" />
                        <span>Pause</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4 shrink-0" />
                        <span>Start</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleResetTimer}
                    aria-label="Reset focus timer preview"
                    className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 w-11 h-11 sm:w-10 sm:h-10 rounded-lg border border-border bg-surface-1 text-muted-foreground hover:text-foreground hover:border-border-hover transition-colors"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </ScrollReveal>

          {/* Card 5: Study Planner Interactive Checklist */}
          <ScrollReveal className="md:col-span-1 lg:col-span-6">
            <div className="h-full rounded-2xl border border-border bg-surface-1/85 p-5 sm:p-6 flex flex-col justify-between gap-4 hover:border-border-hover transition-colors">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2.5 text-cyan-400 mb-3">
                    <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-cyan-500/10 border border-cyan-500/25">
                      <CalendarCheck2 className="w-4 h-4" />
                    </span>
                    <span className="text-[12px] font-semibold uppercase tracking-wider">
                      Study Planner
                    </span>
                  </div>
                  <h3 className="text-[18px] font-semibold text-foreground tracking-tight">
                    Adaptive weekly schedule you can check off daily
                  </h3>
                </div>
                <span className="text-[12px] font-semibold text-cyan-300 shrink-0 tabular-nums">
                  {completedTaskIds.length}/{PLANNER_DEMO_TASKS.length} done
                </span>
              </div>

              <div className="space-y-3">
                <div className="h-1.5 rounded-full bg-surface-0 border border-border/60 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-primary to-cyan-400 transition-[width] duration-300"
                    style={{ width: `${plannerPercent}%` }}
                  />
                </div>

                <ul className="space-y-2">
                  {PLANNER_DEMO_TASKS.map((task) => {
                    const checked = completedTaskIds.includes(task.id);
                    return (
                      <li key={task.id}>
                        <button
                          type="button"
                          aria-pressed={checked}
                          onClick={() => toggleTask(task.id)}
                          className={cn(
                            "w-full text-left flex items-center gap-3 px-3 py-2.5 rounded-xl border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                            checked
                              ? "bg-surface-0/50 border-border/60"
                              : "bg-surface-0/90 border-border hover:border-border-hover"
                          )}
                        >
                          <span
                            className={cn(
                              "inline-flex items-center justify-center w-5 h-5 rounded-md border shrink-0 transition-colors",
                              checked
                                ? "bg-primary border-primary text-primary-foreground"
                                : "border-border-hover bg-surface-1"
                            )}
                          >
                            {checked && <Check className="w-3.5 h-3.5" />}
                          </span>
                          <div className="flex-1 min-w-0">
                            <div
                              className={cn(
                                "text-[13px] font-medium truncate",
                                checked
                                  ? "line-through text-muted-foreground"
                                  : "text-foreground"
                              )}
                            >
                              {task.title}
                            </div>
                            <div className="text-[11px] text-muted-foreground">
                              {task.subject}
                            </div>
                          </div>
                          <span className="text-[11px] text-muted-foreground tabular-nums shrink-0">
                            {task.durationMinutes}m
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>

                <p className="text-[12px] text-muted-foreground text-right tabular-nums">
                  {remainingMinutes === 0
                    ? "All sample tasks complete for today."
                    : `${remainingMinutes} min remaining today`}
                </p>
              </div>
            </div>
          </ScrollReveal>

          {/* Card 6: Subjects, Notes & Progress */}
          <ScrollReveal delayMs={60} className="md:col-span-1 lg:col-span-6">
            <div className="h-full rounded-2xl border border-border bg-surface-1/85 p-5 sm:p-6 flex flex-col justify-between gap-4 hover:border-border-hover transition-colors">
              <div>
                <div className="flex items-center gap-2.5 text-primary mb-3">
                  <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-primary/10 border border-primary/25">
                    <BookOpen className="w-4 h-4" />
                  </span>
                  <span className="text-[12px] font-semibold uppercase tracking-wider">
                    Subjects, Notes &amp; Progress
                  </span>
                </div>
                <h3 className="text-[18px] font-semibold text-foreground tracking-tight">
                  Track every topic, summary &amp; exam date in one place
                </h3>
              </div>

              <div className="space-y-3">
                {/* Subject Switcher Tabs */}
                <div className="flex flex-wrap gap-1.5">
                  {SUBJECT_PROGRESS_DEMO.map((subject) => (
                    <button
                      key={subject.id}
                      type="button"
                      aria-pressed={subject.id === activeSubject.id}
                      onClick={() => setActiveSubjectId(subject.id)}
                      className={cn(
                        "px-2.5 py-1.5 rounded-lg border text-[12px] font-medium transition-colors",
                        subject.id === activeSubject.id
                          ? "bg-primary/15 border-primary/50 text-foreground"
                          : "bg-surface-0 border-border text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {subject.name}
                    </button>
                  ))}
                </div>

                {/* Selected Subject Card */}
                <div
                  key={activeSubject.id}
                  className="landing-crossfade rounded-xl border border-border bg-surface-0/85 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[14px] font-semibold text-foreground truncate">
                      {activeSubject.name}
                    </span>
                    <span className="text-[11px] font-medium text-cyan-300 shrink-0">
                      Exam in {activeSubject.examIn}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] text-muted-foreground tabular-nums">
                      <span>Curriculum mastery</span>
                      <span>
                        {activeSubject.completedTopics}/
                        {activeSubject.totalTopics} topics ({subjectPercent}%)
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-surface-2 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-primary to-cyan-400 transition-[width] duration-300"
                        style={{ width: `${subjectPercent}%` }}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                    {activeSubject.topics.map((topic) => (
                      <div
                        key={topic.name}
                        className="flex items-center gap-2 text-[12px] text-muted-foreground min-w-0"
                      >
                        {topic.done ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-success shrink-0" />
                        ) : (
                          <Circle className="w-3.5 h-3.5 text-border-hover shrink-0" />
                        )}
                        <span
                          className={cn(
                            "truncate",
                            topic.done && "text-foreground/90"
                          )}
                        >
                          {topic.name}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="pt-2.5 border-t border-border/70">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-foreground/90">
                      <StickyNote className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                      <span className="truncate">{activeSubject.noteTitle}</span>
                    </div>
                    <p className="mt-1 text-[12px] text-muted-foreground leading-relaxed">
                      {activeSubject.noteSummary}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </ScrollReveal>
        </div>
      </div>
    </section>
  );
}
