import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToString } from "react-dom/server";
import NotFound from "@/app/not-found";
import OfflinePage from "@/app/offline/page";
import RouteError from "@/app/error";
import AppRouteError from "@/app/(app)/error";
import GlobalError from "@/app/global-error";

function stripHydrationComments(html: string): string {
  return html.replace(/<!--\s*-->/g, "");
}

function run() {
  // 1. 404 NotFound page
  const notFoundHtml = stripHydrationComments(
    renderToString(React.createElement(NotFound))
  );
  assert.ok(notFoundHtml.includes("ERROR 404"), "404 must render ERROR 404 badge");
  assert.ok(
    notFoundHtml.includes("This resource drifted out of reach."),
    "404 must render expected heading"
  );
  assert.ok(
    notFoundHtml.includes('href="/dashboard"') &&
      notFoundHtml.includes("Back to Dashboard"),
    "404 must include Back to Dashboard link"
  );
  assert.ok(
    notFoundHtml.includes("Go Back"),
    "404 must include Go Back control"
  );
  assert.ok(
    notFoundHtml.includes("Touch Water") &&
      notFoundHtml.includes("Drop Food") &&
      notFoundHtml.includes("Wave Surge") &&
      notFoundHtml.includes("Hide Card / Play with Tank"),
    "404 must mount interactive aquarium dock and card collapse control"
  );
  assert.ok(
    notFoundHtml.includes('href="/tutor"') &&
      notFoundHtml.includes('href="/subjects"') &&
      notFoundHtml.includes('href="/notes"'),
    "404 must include quick links to /tutor, /subjects, and /notes"
  );
  console.log("TEST [1. NotFound (404) aquarium render & links] ... PASSED");

  // 2. Offline page (server/offline snapshot + reconnect contract)
  const offlineHtml = stripHydrationComments(
    renderToString(React.createElement(OfflinePage))
  );
  assert.ok(offlineHtml.includes("OFFLINE"), "Offline page must render OFFLINE badge");
  assert.ok(
    offlineHtml.includes("You&#x27;re currently offline.") ||
      offlineHtml.includes("You're currently offline."),
    "Offline page must render offline heading"
  );
  assert.ok(
    offlineHtml.includes("Try Again"),
    "Offline page must render Try Again action"
  );
  assert.ok(
    offlineHtml.includes("Touch Water") && offlineHtml.includes("Wave Surge"),
    "Offline page must mount interactive aquarium controls"
  );

  const offlineSrc = fs.readFileSync(
    path.resolve("app/offline/page.tsx"),
    "utf8"
  );
  assert.ok(
    offlineSrc.includes("useSyncExternalStore") &&
      offlineSrc.includes('"online"') &&
      offlineSrc.includes('"offline"') &&
      offlineSrc.includes("Connection Restored") &&
      offlineSrc.includes("Reconnect Now"),
    "Offline page must listen for connectivity changes and show Connection Restored + Reconnect Now"
  );
  assert.ok(
    !/https?:\/\//i.test(offlineSrc),
    "Offline page must make zero external HTTP requests"
  );
  console.log("TEST [2. Offline aquarium render & reconnect listeners] ... PASSED");

  // 3. Route Error, App Route Error, & Global Error boundaries
  const sensitiveError = Object.assign(
    new Error("INTERNAL_DB_CONNECTION_STRING_SECRET_12345"),
    { digest: "DIGEST-SAFE-9981" }
  );
  const noopReset = () => {};

  const routeErrorHtml = stripHydrationComments(
    renderToString(
      React.createElement(RouteError, {
        error: sensitiveError,
        reset: noopReset,
      })
    )
  );
  assert.ok(
    routeErrorHtml.includes("UNEXPECTED ERROR") &&
      routeErrorHtml.includes("Something went wrong.") &&
      routeErrorHtml.includes("Try Again") &&
      routeErrorHtml.includes("Back to Dashboard") &&
      routeErrorHtml.includes("DIGEST-SAFE-9981"),
    "app/error.tsx must render safe error UI, digest, Try Again, and Back to Dashboard"
  );
  assert.ok(
    !routeErrorHtml.includes("INTERNAL_DB_CONNECTION_STRING_SECRET_12345"),
    "app/error.tsx must NEVER leak raw error.message"
  );

  const appRouteErrorHtml = stripHydrationComments(
    renderToString(
      React.createElement(AppRouteError, {
        error: sensitiveError,
        reset: noopReset,
      })
    )
  );
  assert.ok(
    appRouteErrorHtml.includes("UNEXPECTED ERROR") &&
      appRouteErrorHtml.includes("Try Again") &&
      !appRouteErrorHtml.includes("INTERNAL_DB_CONNECTION_STRING_SECRET_12345"),
    "app/(app)/error.tsx must render safe aquarium error UI without leaking raw error"
  );

  const globalErrorHtml = stripHydrationComments(
    renderToString(
      React.createElement(GlobalError, {
        error: sensitiveError,
        reset: noopReset,
      })
    )
  );
  assert.ok(
    globalErrorHtml.startsWith("<html") &&
      globalErrorHtml.includes("<body") &&
      globalErrorHtml.includes("#0d1117") &&
      globalErrorHtml.includes("SYSTEM ERROR") &&
      globalErrorHtml.includes("Try Again") &&
      globalErrorHtml.includes("Reload OUT-STAND") &&
      globalErrorHtml.includes("DIGEST-SAFE-9981"),
    "app/global-error.tsx must render valid html/body root with dark background, safe UI, and recovery actions"
  );
  assert.ok(
    !globalErrorHtml.includes("INTERNAL_DB_CONNECTION_STRING_SECRET_12345"),
    "app/global-error.tsx must NEVER leak raw error.message"
  );

  for (const errFile of [
    "app/error.tsx",
    "app/(app)/error.tsx",
    "app/global-error.tsx",
  ]) {
    const src = fs.readFileSync(path.resolve(errFile), "utf8");
    assert.ok(
      src.includes("reset()"),
      `${errFile} must invoke reset() for Try Again`
    );
    assert.ok(
      !src.includes("error.message") && !src.includes("error.stack"),
      `${errFile} must not access or render error.message or error.stack`
    );
  }
  console.log("TEST [3. Error & GlobalError boundaries safety & reset] ... PASSED");

  // 4. Aquarium canvas physics & zero-external-dependency contracts
  const canvasSrc = fs.readFileSync(
    path.resolve("components/errors/aquarium-canvas.tsx"),
    "utf8"
  );
  assert.ok(
    canvasSrc.includes("WATER_TOP_RATIO = 0.25"),
    "Aquarium must enforce strictly 75%-filled equilibrium (25% top ratio)"
  );
  assert.ok(
    canvasSrc.includes("Math.min(rawDt, 0.033)") &&
      canvasSrc.includes("document.hidden") &&
      canvasSrc.includes("ResizeObserver") &&
      canvasSrc.includes("prefers-reduced-motion"),
    "Aquarium must clamp dt, pause on document.hidden, use ResizeObserver, and respect reduced motion"
  );
  assert.ok(
    canvasSrc.includes('"koi"') &&
      canvasSrc.includes('"tetra"') &&
      canvasSrc.includes('"angel"') &&
      canvasSrc.includes('"betta"') &&
      canvasSrc.includes('"cory"'),
    "Aquarium must implement all 5 articulated fish species"
  );
  assert.ok(
    !/https?:\/\//i.test(canvasSrc),
    "Aquarium canvas must have zero external network URLs"
  );
  console.log("TEST [4. Aquarium physics & offline safety contracts] ... PASSED");

  console.log("\n=== ALL AQUARIUM ERROR SHELL TESTS PASSED ===");
}

run();
