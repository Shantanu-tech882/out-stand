"use client";

import { useSyncExternalStore } from "react";
import {
  extractGreetingFirstName,
  getTimeBasedGreeting,
} from "@/lib/utils/greeting";

const GREETING_REFRESH_INTERVAL_MS = 30_000;

function subscribeToGreetingUpdates(onStoreChange: () => void): () => void {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return () => {};
  }

  const handleVisibilityChange = () => {
    if (document.visibilityState === "visible") {
      onStoreChange();
    }
  };

  const intervalId = window.setInterval(
    onStoreChange,
    GREETING_REFRESH_INTERVAL_MS
  );
  document.addEventListener("visibilitychange", handleVisibilityChange);

  return () => {
    window.clearInterval(intervalId);
    document.removeEventListener("visibilitychange", handleVisibilityChange);
  };
}

function getClientGreetingSnapshot(): string {
  return getTimeBasedGreeting(new Date());
}

function getServerGreetingSnapshot(): null {
  return null;
}

export interface DynamicGreetingProps {
  userName?: string | null;
}

export function DynamicGreeting({ userName }: DynamicGreetingProps) {
  const greeting = useSyncExternalStore(
    subscribeToGreetingUpdates,
    getClientGreetingSnapshot,
    getServerGreetingSnapshot
  );
  const firstName = extractGreetingFirstName(userName);

  return (
    <div className="min-w-0">
      {firstName ? (
        <p className="mb-1 text-sm font-medium text-slate-400">
          Hi, {firstName}
        </p>
      ) : null}
      {greeting === null ? (
        <h1
          aria-hidden="true"
          className="text-2xl sm:text-3xl font-bold tracking-tight text-transparent select-none"
        >
          &nbsp;
        </h1>
      ) : (
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white break-words">
          {greeting}
        </h1>
      )}
    </div>
  );
}
