"use client";

import { useEffect, useState } from "react";
import { BrandLogo } from "@/components/ui/brand-logo";
import {
  RELOAD_BOOTSTRAP_ATTR,
  RELOAD_LOADER_CYCLE_MS,
  RELOAD_LOADER_FADE_MS,
  RELOAD_LOADER_FAILSAFE_MS,
  createReloadLoaderController,
  shouldPlayReloadLoader,
  type NavigationEntryLike,
  type ReloadLoaderController,
  type ReloadLoaderPhase,
} from "@/lib/ui/reload-loader";

interface WindowWithReloadState extends Window {
  __outstandReloadLoader?: {
    phase: ReloadLoaderPhase;
    controller: ReloadLoaderController | null;
    listeners: Set<(phase: ReloadLoaderPhase) => void>;
  };
}

function getSharedState() {
  const win = window as WindowWithReloadState;
  if (!win.__outstandReloadLoader) {
    win.__outstandReloadLoader = {
      phase: "active",
      controller: null,
      listeners: new Set(),
    };
  }
  return win.__outstandReloadLoader;
}

function emitPhase(phase: ReloadLoaderPhase) {
  const shared = getSharedState();
  shared.phase = phase;
  for (const listener of shared.listeners) {
    listener(phase);
  }
}

/**
 * Tiny synchronous inline bootstrap script placed before {children} so browser
 * reloads show the loader on frame 0 without flashing page content first.
 * Does NOT block SSR HTML or hide {children} from search engines/hydration.
 */
export const RELOAD_BOOTSTRAP_SCRIPT = `(function(){try{var n=performance.getEntriesByType&&performance.getEntriesByType("navigation")[0];var r=n?n.type==="reload":(performance.navigation&&performance.navigation.type===1);var m=window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;if(r&&!m){document.documentElement.setAttribute("${RELOAD_BOOTSTRAP_ATTR}","active");}}catch(e){}})();`;

export function ReloadLoader() {
  const [phase, setPhase] = useState<ReloadLoaderPhase>("active");

  useEffect(() => {
    const shared = getSharedState();
    shared.listeners.add(setPhase);

    // If a reload cycle already started (e.g., React Strict Mode remount),
    // sync to its current phase without restarting or cancelling it.
    if (shared.controller) {
      setPhase(shared.phase);
      return () => {
        shared.listeners.delete(setPhase);
      };
    }

    if (shared.phase === "done") {
      document.documentElement.removeAttribute(RELOAD_BOOTSTRAP_ATTR);
      setPhase("done");
      return () => {
        shared.listeners.delete(setPhase);
      };
    }

    const navEntries =
      typeof performance !== "undefined" &&
      typeof performance.getEntriesByType === "function"
        ? (performance.getEntriesByType("navigation") as ReadonlyArray<NavigationEntryLike>)
        : undefined;
    const legacyNavType =
      typeof performance !== "undefined" &&
      "navigation" in performance &&
      (performance as Performance & { navigation?: { type?: number } }).navigation
        ? (performance as Performance & { navigation?: { type?: number } }).navigation?.type
        : undefined;
    const prefersReducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const shouldPlay = shouldPlayReloadLoader({
      navEntries,
      legacyNavType,
      prefersReducedMotion,
      alreadyHandled: false,
    });

    if (!shouldPlay) {
      document.documentElement.removeAttribute(RELOAD_BOOTSTRAP_ATTR);
      emitPhase("done");
      return () => {
        shared.listeners.delete(setPhase);
      };
    }

    document.documentElement.setAttribute(RELOAD_BOOTSTRAP_ATTR, "active");
    const controller = createReloadLoaderController({
      cycleMs: RELOAD_LOADER_CYCLE_MS,
      failsafeMs: RELOAD_LOADER_FAILSAFE_MS,
      fadeMs: RELOAD_LOADER_FADE_MS,
      onFadeStart: () => {
        document.documentElement.setAttribute(RELOAD_BOOTSTRAP_ATTR, "fading");
        emitPhase("fading");
      },
      onDone: () => {
        document.documentElement.removeAttribute(RELOAD_BOOTSTRAP_ATTR);
        emitPhase("done");
      },
    });
    shared.controller = controller;
    controller.start();

    return () => {
      shared.listeners.delete(setPhase);
    };
  }, []);

  if (phase === "done") {
    return null;
  }

  return (
    <div
      role="status"
      aria-label="Loading OUT-STAND"
      onAnimationEnd={(e) => {
        const target = e.target as SVGElement | HTMLElement | null;
        if (target?.classList?.contains("outstand-mark-ring")) {
          const shared =
            typeof window !== "undefined"
              ? (window as WindowWithReloadState).__outstandReloadLoader
              : undefined;
          shared?.controller?.notifyAnimationEnd();
        }
      }}
      className="outstand-reload-overlay fixed inset-0 z-[200] bg-[#0d1117] flex flex-col items-center justify-center p-6 gap-5"
    >
      <BrandLogo size={64} animated glow />
      <span className="text-xs font-semibold tracking-[0.28em] text-slate-400 uppercase">
        OUT-STAND
      </span>
      <div className="h-[2px] w-44 bg-slate-800/80 overflow-hidden rounded-full">
        <div className="h-full w-1/2 rounded-full bg-gradient-to-r from-transparent via-indigo-400 to-blue-400 outstand-progress-bar" />
      </div>
    </div>
  );
}
