"use client";

import { useState, type KeyboardEvent } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  FileText,
  Layers,
  Play,
  Sparkles,
  Timer,
  Volume2,
} from "lucide-react";
import { BrandLogo } from "@/components/ui/brand-logo";
import type { DemoDepth } from "@/lib/landing/landing-data";
import { cn } from "@/lib/utils";

const HERO_DEPTH_PREVIEWS: Record<
  DemoDepth,
  { label: string; excerpt: string; equation?: string; readTime: string }
> = {
  beginner: {
    label: "Beginner",
    excerpt:
      "A semaphore works like a counter of spare keys. When a thread needs the shared buffer, it takes one key—if none are left, it waits until another thread hands one back.",
    readTime: "Intuition first",
  },
  intermediate: {
    label: "Intermediate",
    excerpt:
      "Counting semaphores use atomic wait() and signal() calls to coordinate producers and consumers. Acquire empty/full slots before the binary mutex to avoid deadlock.",
    equation: "wait(empty) → wait(mutex) → write → signal(mutex) → signal(full)",
    readTime: "Exam-ready depth",
  },
  advanced: {
    label: "Advanced",
    excerpt:
      "Linearizable P/V operations combine hardware atomics with OS wait queues. Unlike mutexes, semaphores lack ownership—enabling cross-thread signaling without priority inheritance.",
    equation: "Invariant: |signals| + S₀ >= |completed waits|",
    readTime: "First-principles",
  },
};

const HERO_DEPTH_LEVELS: readonly DemoDepth[] = [
  "beginner",
  "intermediate",
  "advanced",
];

interface HeroSectionProps {
  isAuthenticated: boolean;
}

export function HeroSection({ isAuthenticated }: HeroSectionProps) {
  const [depth, setDepth] = useState<DemoDepth>("intermediate");
  const preview = HERO_DEPTH_PREVIEWS[depth];

  const handleDepthKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    currentIdx: number
  ) => {
    let nextIdx: number | null = null;
    if (event.key === "ArrowRight") nextIdx = (currentIdx + 1) % HERO_DEPTH_LEVELS.length;
    else if (event.key === "ArrowLeft")
      nextIdx = (currentIdx - 1 + HERO_DEPTH_LEVELS.length) % HERO_DEPTH_LEVELS.length;
    else if (event.key === "Home") nextIdx = 0;
    else if (event.key === "End") nextIdx = HERO_DEPTH_LEVELS.length - 1;
    if (nextIdx === null) return;

    event.preventDefault();
    setDepth(HERO_DEPTH_LEVELS[nextIdx]);
    const tabs = event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>(
      '[role="tab"]'
    );
    tabs?.[nextIdx]?.focus();
  };

  return (
    <section className="relative pt-10 pb-16 sm:pt-14 sm:pb-20 lg:pt-16 lg:pb-24 overflow-x-clip">
      {/* Subtle Ambient Backdrop: Hairline grid + soft radial cyan/blue glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[560px] landing-grid-bg"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 -top-24 -translate-x-1/2 w-[780px] max-w-[140vw] h-[420px] rounded-full blur-3xl opacity-45"
        style={{
          background:
            "radial-gradient(ellipse at center, rgba(79,107,255,0.28) 0%, rgba(34,211,238,0.14) 42%, rgba(11,13,18,0) 75%)",
        }}
      />

      <div className="relative mx-auto max-w-6xl safe-main-px">
        {/* Editorial Hero Copy */}
        <div className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-border bg-surface-1/80 text-[12px] font-medium text-muted-foreground mb-6">
            <Sparkles className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <span>Built around your real coursework</span>
          </div>

          <h1 className="text-[30px] leading-[1.14] min-[390px]:text-[34px] sm:text-[46px] lg:text-[56px] font-bold tracking-[-0.025em] text-foreground">
            Study smarter with a workspace built around your coursework
          </h1>

          <p className="mt-4 sm:mt-5 mx-auto max-w-xl text-[14px] sm:text-body-lg text-muted-foreground leading-relaxed">
            Organize subjects and notes, attach PDFs or Google Drive files to an
            adaptive AI Tutor, and lock concepts in with flashcards, quizzes,
            and focused study sessions.
          </p>

          {/* Primary & Secondary CTAs */}
          <div className="mt-7 sm:mt-8 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
            <Link
              href={isAuthenticated ? "/dashboard" : "/signup"}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[48px] h-12 px-6 rounded-lg bg-primary text-primary-foreground text-label-md font-semibold hover:bg-primary-hover transition-colors shadow-lg shadow-primary/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span>{isAuthenticated ? "Open Dashboard" : "Start Studying Free"}</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </Link>
            <a
              href="#demo"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[48px] h-12 px-6 rounded-lg border border-border bg-surface-1/70 text-foreground text-label-md font-semibold hover:bg-surface-2 hover:border-border-hover transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Play className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span>Try interactive demo</span>
            </a>
          </div>
        </div>

        {/* Floating Interactive Workspace Preview Card */}
        <div className="mt-12 sm:mt-14 mx-auto max-w-4xl">
          <div className="rounded-2xl border border-white/[0.09] bg-surface-1/90 shadow-2xl shadow-black/50 overflow-hidden">
            {/* Window Chrome */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-3 border-b border-border bg-sidebar/90">
              <div className="flex items-center gap-2.5 min-w-0">
                <BrandLogo size={18} boxed />
                <span className="text-[13px] font-semibold text-foreground truncate">
                  OUT-STAND Workspace
                </span>
                <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-surface-2 border border-border text-[11px] text-muted-foreground">
                  <span className="w-1.5 h-1.5 rounded-full bg-cyan-400" />
                  Operating Systems
                </span>
              </div>

              <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <span className="hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded-md bg-surface-2/80 text-foreground border border-border/80">
                  <Sparkles className="w-3 h-3 text-cyan-400" />
                  Tutor
                </span>
                <span className="hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded-md">
                  <Layers className="w-3 h-3" />
                  Flashcards
                </span>
                <span className="hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded-md">
                  <Timer className="w-3 h-3" />
                  Focus
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-border/70 bg-surface-1 text-[10px] uppercase tracking-wider font-semibold text-cyan-300">
                  Interactive Preview
                </span>
              </div>
            </div>

            {/* Inner Workspace Surface */}
            <div className="grid grid-cols-1 md:grid-cols-12">
              {/* Compact Left Rail Preview (desktop) */}
              <div className="hidden md:flex md:col-span-4 flex-col justify-between p-4 border-r border-border bg-sidebar/60 gap-5">
                <div className="space-y-3">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Active Subject
                  </div>
                  <div className="p-3 rounded-xl bg-surface-1 border border-border">
                    <div className="flex items-center gap-2 text-body-sm font-semibold text-foreground">
                      <BookOpen className="w-4 h-4 text-primary shrink-0" />
                      <span className="truncate">Operating Systems</span>
                    </div>
                    <div className="mt-2.5 flex items-center justify-between text-[11px] text-muted-foreground">
                      <span>Curriculum progress</span>
                      <span className="font-semibold text-cyan-400">9/12</span>
                    </div>
                    <div className="mt-1.5 h-1.5 rounded-full bg-surface-0 border border-border/60 overflow-hidden">
                      <div className="h-full w-3/4 rounded-full bg-gradient-to-r from-primary to-cyan-400" />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground pt-1">
                      Attached Source
                    </div>
                    <div className="flex items-center gap-2 px-3 py-2 rounded-lg border border-primary/30 bg-primary/10 text-[12px] text-foreground min-w-0">
                      <FileText className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                      <span className="truncate">OS_Lecture_06_Sync.pdf</span>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-border/70 flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>Mode</span>
                  <span className="text-foreground font-medium">
                    {preview.readTime}
                  </span>
                </div>
              </div>

              {/* Right Tutor Snippet with Live Depth Toggle */}
              <div className="md:col-span-8 p-4 sm:p-5 space-y-4 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                    <FileText className="w-3.5 h-3.5 text-cyan-400 md:hidden shrink-0" />
                    <span className="md:hidden truncate max-w-[170px]">
                      OS_Lecture_06_Sync.pdf
                    </span>
                    <span className="hidden md:inline uppercase tracking-wider font-semibold">
                      Explanation Depth
                    </span>
                  </div>

                  <div
                    role="tablist"
                    aria-label="Preview explanation depth"
                    className="inline-flex flex-wrap items-center p-1 rounded-lg bg-surface-0 border border-border max-w-full"
                  >
                    {HERO_DEPTH_LEVELS.map((level, idx) => (
                        <button
                          key={level}
                          id={`hero-depth-tab-${level}`}
                          type="button"
                          role="tab"
                          aria-selected={depth === level}
                          aria-controls="hero-depth-panel"
                          tabIndex={depth === level ? 0 : -1}
                          onClick={() => setDepth(level)}
                          onKeyDown={(e) => handleDepthKeyDown(e, idx)}
                          className={cn(
                            "min-h-[38px] sm:min-h-0 px-2.5 py-1.5 sm:py-1 rounded-md text-[11px] font-semibold capitalize transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                            depth === level
                              ? "bg-primary text-primary-foreground shadow-sm"
                              : "text-muted-foreground hover:text-foreground"
                          )}
                        >
                          {level}
                        </button>
                      ))}
                  </div>
                </div>

                {/* User question bubble */}
                <div className="ml-auto max-w-[88%] rounded-xl rounded-tr-sm bg-primary/15 border border-primary/30 px-3.5 py-2.5 text-[13px] text-foreground">
                  How do semaphores prevent race conditions in a bounded buffer?
                </div>

                {/* Assistant response snippet */}
                <div
                  key={depth}
                  id="hero-depth-panel"
                  role="tabpanel"
                  aria-labelledby={`hero-depth-tab-${depth}`}
                  className="landing-crossfade flex items-start gap-3 min-w-0"
                >
                  <BrandLogo size={20} boxed className="mt-0.5" />
                  <div className="flex-1 min-w-0 rounded-xl rounded-tl-sm bg-surface-0/80 border border-border px-4 py-3 space-y-2.5">
                    <p className="text-[13px] sm:text-body-sm text-foreground/95 leading-relaxed">
                      {preview.excerpt}
                    </p>
                    {preview.equation && (
                      <div className="px-3 py-2 rounded-lg bg-surface-2 border border-border/80 font-mono text-[11px] sm:text-[12px] text-cyan-300 overflow-x-auto">
                        {preview.equation}
                      </div>
                    )}
                    <div className="pt-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                      <a
                        href="#demo"
                        className="inline-flex items-center gap-1.5 text-foreground/90 hover:text-cyan-300 transition-colors font-medium"
                      >
                        <Volume2 className="w-3.5 h-3.5 text-cyan-400" />
                        <span>Try full interactive demo &amp; Listen preview</span>
                        <ArrowRight className="w-3 h-3" />
                      </a>
                      <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                        {preview.label}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
