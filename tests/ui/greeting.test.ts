import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToString } from "react-dom/server";
import {
  extractGreetingFirstName,
  getTimeBasedGreeting,
} from "@/lib/utils/greeting";
import { getTimeBasedGreeting as sharedGetTimeBasedGreeting } from "@smartstudy/shared";
import { DynamicGreeting } from "@/components/dashboard/dynamic-greeting";

function localTime(hour: number, minute: number): Date {
  return new Date(2026, 11, 16, hour, minute, 0, 0);
}

function run() {
  // 1. Exact boundary timestamps across all 5 time windows
  const boundaryCases: Array<{
    label: string;
    date: Date;
    expected: string;
  }> = [
    {
      label: "00:00",
      date: localTime(0, 0),
      expected: "Hello Night owl, ready to start",
    },
    {
      label: "03:59",
      date: localTime(3, 59),
      expected: "Hello Night owl, ready to start",
    },
    {
      label: "04:00",
      date: localTime(4, 0),
      expected: "Morning rising sun",
    },
    {
      label: "10:59",
      date: localTime(10, 59),
      expected: "Morning rising sun",
    },
    {
      label: "11:00",
      date: localTime(11, 0),
      expected: "Afternoon, should we begin",
    },
    {
      label: "15:59",
      date: localTime(15, 59),
      expected: "Afternoon, should we begin",
    },
    {
      label: "16:00",
      date: localTime(16, 0),
      expected: "Good evening, let's start the Tuition",
    },
    {
      label: "20:59",
      date: localTime(20, 59),
      expected: "Good evening, let's start the Tuition",
    },
    {
      label: "21:00",
      date: localTime(21, 0),
      expected: "No pain ~ no Gain",
    },
    {
      label: "23:59",
      date: localTime(23, 59),
      expected: "No pain ~ no Gain",
    },
  ];

  for (const tc of boundaryCases) {
    assert.strictEqual(
      getTimeBasedGreeting(tc.date),
      tc.expected,
      `Web helper mismatch at ${tc.label}`
    );
    assert.strictEqual(
      sharedGetTimeBasedGreeting(tc.date),
      tc.expected,
      `Shared helper mismatch at ${tc.label}`
    );
  }

  // 2. Exhaustive 24-hour coverage + invalid date safety
  for (let hour = 0; hour <= 23; hour++) {
    const result = getTimeBasedGreeting(localTime(hour, 30));
    assert.ok(result.length > 0, `Hour ${hour} returned empty greeting`);
  }
  const fallback = getTimeBasedGreeting(new Date(Number.NaN));
  assert.ok(fallback.length > 0, "Invalid date must gracefully fall back");
  console.log("TEST [1. Boundary & 24h local greeting coverage] ... PASSED");

  // 3. First name extraction
  assert.strictEqual(extractGreetingFirstName("Harsh Raj"), "Harsh");
  assert.strictEqual(extractGreetingFirstName("  Aarav  "), "Aarav");
  assert.strictEqual(extractGreetingFirstName("   "), "");
  assert.strictEqual(extractGreetingFirstName(null), "");
  assert.strictEqual(extractGreetingFirstName(undefined), "");
  console.log("TEST [2. First name extraction] ... PASSED");

  // 4. SSR render snapshot uses server fallback cleanly (no hydration mismatch)
  const ssrHtml = renderToString(
    React.createElement(DynamicGreeting, { userName: "Harsh Raj" })
  );
  const normalizedSsrHtml = ssrHtml.replace(/<!--\s*-->/g, "");
  assert.ok(
    normalizedSsrHtml.includes("Hi, Harsh"),
    `SSR should render eyebrow with first name, got: ${normalizedSsrHtml}`
  );
  assert.ok(
    normalizedSsrHtml.includes('aria-hidden="true"'),
    "SSR should render non-shifting aria-hidden placeholder h1"
  );
  assert.ok(
    !normalizedSsrHtml.includes("Good morning"),
    "SSR must not contain legacy Good morning text"
  );

  const ssrNoUserHtml = renderToString(
    React.createElement(DynamicGreeting, { userName: null })
  );
  assert.ok(
    !ssrNoUserHtml.includes("Hi,"),
    "SSR without userName must omit eyebrow"
  );
  console.log("TEST [3. SSR non-shifting server snapshot] ... PASSED");

  // 5. Component, web dashboard, and mobile parity contracts
  const dynamicGreetingSrc = fs.readFileSync(
    path.resolve("components/dashboard/dynamic-greeting.tsx"),
    "utf8"
  );
  assert.ok(
    dynamicGreetingSrc.includes("useSyncExternalStore"),
    "DynamicGreeting must use useSyncExternalStore"
  );
  assert.ok(
    dynamicGreetingSrc.includes("30_000"),
    "DynamicGreeting must subscribe with 30_000ms refresh interval"
  );
  assert.ok(
    dynamicGreetingSrc.includes("visibilitychange"),
    "DynamicGreeting must refresh on document visibilitychange"
  );
  assert.ok(
    !dynamicGreetingSrc.includes("useEffect") && !dynamicGreetingSrc.includes("useState"),
    "DynamicGreeting must avoid setState-in-useEffect pattern"
  );

  const dashboardClientSrc = fs.readFileSync(
    path.resolve("app/(app)/dashboard/dashboard-client.tsx"),
    "utf8"
  );
  assert.ok(
    dashboardClientSrc.includes("<DynamicGreeting"),
    "DashboardClient must render <DynamicGreeting />"
  );
  assert.ok(
    !/Good morning/i.test(dashboardClientSrc),
    "DashboardClient must no longer render static Good morning"
  );

  const mobileHeaderSrc = fs.readFileSync(
    path.resolve("apps/mobile/components/dashboard/DashboardHeader.tsx"),
    "utf8"
  );
  assert.ok(
    mobileHeaderSrc.includes("getTimeBasedGreeting"),
    "Mobile DashboardHeader must use shared getTimeBasedGreeting"
  );
  assert.ok(
    !/Good morning|Good afternoon|Good evening/i.test(mobileHeaderSrc),
    "Mobile DashboardHeader must not hardcode legacy static greetings"
  );
  console.log("TEST [4. Web & mobile contract checks] ... PASSED");

  console.log("\n=== ALL GREETING TESTS PASSED ===");
}

run();
