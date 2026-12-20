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
import {
  WAVE_COLS,
  MAX_WAVE_VELOCITY,
  FIXED_DT,
  MAX_SUBSTEPS,
  computeFixedSubsteps,
  applyWaveImpulseToColumns,
  stepWaveColumns,
} from "@/components/errors/aquarium-canvas";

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
    canvasSrc.includes("Math.min(safeRaw, MAX_FRAME_DT)") &&
      canvasSrc.includes("computeFixedSubsteps(") &&
      canvasSrc.includes("document.hidden") &&
      canvasSrc.includes("ResizeObserver") &&
      canvasSrc.includes("prefers-reduced-motion"),
    "Aquarium must clamp dt via fixed-timestep helper, pause on document.hidden, use ResizeObserver, and respect reduced motion"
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

  // 5. Wave numerical stability regression (30 FPS mobile, 250ms lag spikes, rapid surges, NaN recovery)
  {
    const height = 800;
    const maxOffset = Math.max(8, height * 0.08);
    const offsets = new Float32Array(WAVE_COLS);
    const velocities = new Float32Array(WAVE_COLS);
    const leftDeltas = new Float32Array(WAVE_COLS);
    const rightDeltas = new Float32Array(WAVE_COLS);

    // Seed worst-case alternating Nyquist sawtooth (+max / -max) + rapid impulses
    for (let i = 0; i < WAVE_COLS; i++) {
      offsets[i] = i % 2 === 0 ? maxOffset : -maxOffset;
      velocities[i] = i % 2 === 0 ? MAX_WAVE_VELOCITY : -MAX_WAVE_VELOCITY;
    }

    // Check fixed-timestep capping under 30 FPS (0.032s) and severe lag spike (0.25s)
    const lagStep = computeFixedSubsteps(0.25, 0);
    assert.ok(
      lagStep.steps <= MAX_SUBSTEPS,
      `250ms lag spike must cap sub-steps at ${MAX_SUBSTEPS}, got ${lagStep.steps}`
    );
    assert.ok(lagStep.clampedDt <= 0.05, "Raw dt must clamp to <= 0.05s");

    let acc = 0;
    let simTime = 0;
    for (let frame = 0; frame < 400; frame++) {
      const frameDt = frame % 25 === 0 ? 0.25 : 0.032; // Mix 30 FPS mobile + 250ms lag hitches
      const { steps, nextAccumulator } = computeFixedSubsteps(frameDt, acc);
      acc = nextAccumulator;

      if (frame < 40 && frame % 4 === 0) {
        applyWaveImpulseToColumns(velocities, 180, 360, 100, 6); // Oversized splash clamped
      }

      for (let s = 0; s < steps; s++) {
        simTime += FIXED_DT;
        stepWaveColumns(offsets, velocities, leftDeltas, rightDeltas, {
          height,
          time: simTime,
          passes: 2,
          includeAmbient: false,
        });
      }

      for (let i = 0; i < WAVE_COLS; i++) {
        assert.ok(Number.isFinite(offsets[i]), `Offset[${i}] became non-finite at frame ${frame}`);
        assert.ok(Number.isFinite(velocities[i]), `Velocity[${i}] became non-finite at frame ${frame}`);
        assert.ok(Math.abs(offsets[i]) <= maxOffset + 1e-6, `Offset[${i}] exceeded bound`);
        assert.ok(Math.abs(velocities[i]) <= MAX_WAVE_VELOCITY + 1e-6, `Velocity[${i}] exceeded bound`);
      }
    }

    // After decay frames, energy must shrink drastically with no alternating +max/-max spikes
    let maxAbsOffset = 0;
    let maxNeighborDiff = 0;
    for (let i = 0; i < WAVE_COLS; i++) {
      maxAbsOffset = Math.max(maxAbsOffset, Math.abs(offsets[i]));
      if (i > 0) {
        maxNeighborDiff = Math.max(maxNeighborDiff, Math.abs(offsets[i] - offsets[i - 1]));
      }
    }
    assert.ok(
      maxAbsOffset < maxOffset * 0.15,
      `Expected wave to decay toward rest, maxAbsOffset=${maxAbsOffset.toFixed(3)} vs maxOffset=${maxOffset}`
    );
    assert.ok(
      maxNeighborDiff < maxOffset * 0.15,
      `Expected smooth wave without sawtooth divergence, maxNeighborDiff=${maxNeighborDiff.toFixed(3)}`
    );

    // Corrupted NaN / Infinity recovery
    offsets[10] = Number.NaN;
    velocities[10] = Number.POSITIVE_INFINITY;
    offsets[20] = Number.NEGATIVE_INFINITY;
    velocities[20] = Number.NaN;
    stepWaveColumns(offsets, velocities, leftDeltas, rightDeltas, {
      height,
      time: 1.0,
      passes: 2,
      includeAmbient: false,
    });
    for (let i = 0; i < WAVE_COLS; i++) {
      assert.ok(Number.isFinite(offsets[i]) && Number.isFinite(velocities[i]), "NaN/Infinity must recover to finite values");
    }
  }
  console.log("TEST [5. Aquarium wave stability, lag-spike capping & NaN recovery] ... PASSED");

  console.log("\n=== ALL AQUARIUM ERROR SHELL TESTS PASSED ===");
}

run();
