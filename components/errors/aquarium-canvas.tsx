"use client";

import { useEffect, useRef, useState } from "react";

export type AquariumLightingMode = "midnight" | "natural";
export type AquariumInteractionMode = "touch" | "food";

export interface AquariumCanvasProps {
  defaultLighting?: AquariumLightingMode;
  className?: string;
}

interface Vec2 {
  x: number;
  y: number;
}

interface SplashDroplet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
}

interface FoodPellet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  inWater: boolean;
  settledAge: number;
}

interface ShockwaveRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
}

interface MicroBubble {
  x: number;
  y: number;
  vy: number;
  radius: number;
  phase: number;
  alpha: number;
}

interface FrogbitCluster {
  xNorm: number;
  vx: number;
  scale: number;
  rootLengths: number[];
  phase: number;
}

type PlantKind = "vallisneria" | "sword" | "rotala" | "anubias";

interface AquaticPlant {
  kind: PlantKind;
  xNorm: number;
  heightRatio: number;
  widthPx: number;
  angle: number;
  angularVel: number;
  phase: number;
  hueOffset: number;
}

type FishSpecies = "koi" | "tetra" | "angel" | "betta" | "cory";

interface FishEntity {
  id: number;
  species: FishSpecies;
  spine: Vec2[];
  segLen: number;
  vx: number;
  vy: number;
  baseSpeed: number;
  maxSpeed: number;
  bodyRadius: number;
  swimPhase: number;
  dartTimer: number;
  wanderAngle: number;
  seed: number;
}

interface HudTelemetry {
  fps: number;
  waveEnergy: number;
  fishCount: number;
  pelletsCount: number;
}

interface ThemePalette {
  airTop: string;
  airBottom: string;
  waterTop: string;
  waterMid: string;
  waterDeep: string;
  rayColor: string;
  raySecondary: string;
  causticColor: string;
  meniscusBright: string;
  meniscusDark: string;
  aquasoilBase: string;
  aquasoilSpeckle: string;
  sandBase: string;
  sandHighlight: string;
  stoneLight: string;
  stoneMid: string;
  stoneDark: string;
  stoneVein: string;
  woodLight: string;
  woodDark: string;
  glassRim: string;
}

export const WATER_TOP_RATIO = 0.25; // Strictly 75% water volume below, 25% air above
export const WAVE_COLS = 144;
export const FIXED_DT = 1 / 60;
export const MAX_FRAME_DT = 0.05; // Clamp raw frame delta so lag spikes never blow up integration
export const MAX_SUBSTEPS = 2; // Cap physics sub-steps per rendered frame on mobile/laggy frames
export const SPRING_TENSION = 0.025;
export const SPRING_DAMPING = 0.045;
export const WAVE_SPREAD = 0.08; // Strictly < 0.25 so Nyquist alternating modes monotonically contract
export const WAVE_PASSES = 4;
export const MAX_WAVE_VELOCITY = 9;
export const MAX_WAVE_IMPULSE = 6;

export interface WaveStepOptions {
  height: number;
  time: number;
  passes?: number;
  includeAmbient?: boolean;
}

/**
 * Computes fixed-timestep sub-steps from a raw frame delta (seconds) so 30 FPS
 * mobile pacing and tab/GC pauses never inject large unstable Euler steps.
 */
export function computeFixedSubsteps(
  rawDtSeconds: number,
  accumulatorSeconds: number
): { steps: number; nextAccumulator: number; clampedDt: number } {
  const safeRaw =
    Number.isFinite(rawDtSeconds) && rawDtSeconds > 0 ? rawDtSeconds : FIXED_DT;
  const clampedDt = Math.min(safeRaw, MAX_FRAME_DT);
  const safeAcc =
    Number.isFinite(accumulatorSeconds) && accumulatorSeconds > 0
      ? accumulatorSeconds
      : 0;
  let nextAccumulator = Math.min(safeAcc + clampedDt, FIXED_DT * MAX_SUBSTEPS);
  let steps = 0;
  while (nextAccumulator >= FIXED_DT && steps < MAX_SUBSTEPS) {
    nextAccumulator -= FIXED_DT;
    steps++;
  }
  return { steps, nextAccumulator, clampedDt };
}

/**
 * Applies a finite, bounded impulse across nearby wave columns.
 */
export function applyWaveImpulseToColumns(
  velocities: Float32Array,
  xPx: number,
  width: number,
  velocity: number,
  radiusCols = 4
): void {
  if (
    !Number.isFinite(xPx) ||
    !Number.isFinite(width) ||
    width <= 0 ||
    !Number.isFinite(velocity)
  ) {
    return;
  }
  const safeImpulse = clamp(velocity, -MAX_WAVE_IMPULSE, MAX_WAVE_IMPULSE);
  const cols = velocities.length;
  const col = clamp(Math.round((xPx / width) * (cols - 1)), 0, cols - 1);
  for (let i = -radiusCols; i <= radiusCols; i++) {
    const idx = col + i;
    if (idx >= 0 && idx < cols) {
      const weight = Math.cos((i / (radiusCols + 1)) * (Math.PI * 0.5));
      const baseVel = Number.isFinite(velocities[idx]) ? velocities[idx] : 0;
      velocities[idx] = clamp(
        baseVel + safeImpulse * weight,
        -MAX_WAVE_VELOCITY,
        MAX_WAVE_VELOCITY
      );
    }
  }
}

/**
 * Unconditionally stable single fixed-timestep (FIXED_DT = 1/60s) shallow-water
 * wave integration step using symplectic Euler, conservative synchronous spread,
 * height/velocity clamping, NaN/Infinity recovery, and volume conservation.
 */
export function stepWaveColumns(
  offsets: Float32Array,
  velocities: Float32Array,
  leftDeltas: Float32Array,
  rightDeltas: Float32Array,
  options: WaveStepOptions
): void {
  const cols = offsets.length;
  const safeHeight =
    Number.isFinite(options.height) && options.height > 0 ? options.height : 600;
  const maxOffset = Math.max(8, safeHeight * 0.08);
  const safeTime = Number.isFinite(options.time) ? options.time : 0;
  const passes = clamp(
    Math.floor(options.passes ?? WAVE_PASSES),
    1,
    WAVE_PASSES
  );
  const includeAmbient = options.includeAmbient !== false;

  // 1. Finite guard + symplectic Euler restoring spring & damping (fixed dtScale = 1)
  for (let i = 0; i < cols; i++) {
    if (!Number.isFinite(offsets[i]) || !Number.isFinite(velocities[i])) {
      offsets[i] = 0;
      velocities[i] = 0;
    }

    const ambientForce = includeAmbient
      ? Math.sin(safeTime * 1.3 + i * 0.14) * 0.012 +
        Math.cos(safeTime * 2.1 - i * 0.09) * 0.007
      : 0;

    const accel =
      -SPRING_TENSION * offsets[i] -
      SPRING_DAMPING * velocities[i] +
      ambientForce;
    velocities[i] = clamp(
      velocities[i] + accel,
      -MAX_WAVE_VELOCITY,
      MAX_WAVE_VELOCITY
    );
    offsets[i] = clamp(offsets[i] + velocities[i], -maxOffset, maxOffset);
  }

  // 2. Conservative synchronous neighbor diffusion (no dtScale double-amplification)
  for (let pass = 0; pass < passes; pass++) {
    for (let i = 0; i < cols; i++) {
      leftDeltas[i] =
        i > 0 ? WAVE_SPREAD * (offsets[i] - offsets[i - 1]) : 0;
      rightDeltas[i] =
        i < cols - 1 ? WAVE_SPREAD * (offsets[i] - offsets[i + 1]) : 0;
    }
    for (let i = 0; i < cols; i++) {
      if (i > 0) {
        velocities[i - 1] = clamp(
          velocities[i - 1] + leftDeltas[i],
          -MAX_WAVE_VELOCITY,
          MAX_WAVE_VELOCITY
        );
        offsets[i - 1] = clamp(offsets[i - 1] + leftDeltas[i], -maxOffset, maxOffset);
      }
      if (i < cols - 1) {
        velocities[i + 1] = clamp(
          velocities[i + 1] + rightDeltas[i],
          -MAX_WAVE_VELOCITY,
          MAX_WAVE_VELOCITY
        );
        offsets[i + 1] = clamp(offsets[i + 1] + rightDeltas[i], -maxOffset, maxOffset);
      }
    }
  }

  // 3. Volume conservation + final NaN/Infinity guard
  let sumOffset = 0;
  for (let i = 0; i < cols; i++) {
    if (!Number.isFinite(offsets[i]) || !Number.isFinite(velocities[i])) {
      offsets[i] = 0;
      velocities[i] = 0;
    }
    sumOffset += offsets[i];
  }
  const meanOffset = Number.isFinite(sumOffset) ? sumOffset / cols : 0;
  for (let i = 0; i < cols; i++) {
    offsets[i] = clamp(offsets[i] - meanOffset, -maxOffset, maxOffset);
    velocities[i] = clamp(velocities[i], -MAX_WAVE_VELOCITY, MAX_WAVE_VELOCITY);
  }
}

const PALETTES: Record<AquariumLightingMode, ThemePalette> = {
  midnight: {
    airTop: "#060911",
    airBottom: "#0d1322",
    waterTop: "#0c1932",
    waterMid: "#0b152a",
    waterDeep: "#050914",
    rayColor: "rgba(99, 102, 241, 0.16)",
    raySecondary: "rgba(56, 189, 248, 0.10)",
    causticColor: "rgba(129, 140, 248, 0.16)",
    meniscusBright: "rgba(165, 180, 252, 0.72)",
    meniscusDark: "rgba(15, 23, 42, 0.58)",
    aquasoilBase: "#16151c",
    aquasoilSpeckle: "#272530",
    sandBase: "#242838",
    sandHighlight: "#373e54",
    stoneLight: "#4b5568",
    stoneMid: "#2e3545",
    stoneDark: "#191e29",
    stoneVein: "rgba(148, 163, 184, 0.28)",
    woodLight: "#3b2c25",
    woodDark: "#1d1411",
    glassRim: "rgba(148, 163, 184, 0.18)",
  },
  natural: {
    airTop: "#cbd5e1",
    airBottom: "#e2e8f0",
    waterTop: "#0e7490",
    waterMid: "#0f5268",
    waterDeep: "#072838",
    rayColor: "rgba(224, 242, 254, 0.22)",
    raySecondary: "rgba(165, 243, 252, 0.14)",
    causticColor: "rgba(186, 230, 253, 0.20)",
    meniscusBright: "rgba(240, 249, 255, 0.85)",
    meniscusDark: "rgba(14, 116, 144, 0.45)",
    aquasoilBase: "#29231f",
    aquasoilSpeckle: "#3f3630",
    sandBase: "#8b8173",
    sandHighlight: "#b4aa9b",
    stoneLight: "#787d87",
    stoneMid: "#525861",
    stoneDark: "#2d3238",
    stoneVein: "rgba(226, 232, 240, 0.35)",
    woodLight: "#5c4033",
    woodDark: "#2d1e17",
    glassRim: "rgba(255, 255, 255, 0.32)",
  },
};

function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function seededNoise(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/** Contoured riverbed Y coordinate so substrate, hardscape, plants, and corydoras stay aligned. */
function getSubstrateY(xNorm: number, height: number): number {
  const leftBank = Math.exp(-Math.pow((xNorm - 0.14) / 0.18, 2)) * 0.08;
  const rightBank = Math.exp(-Math.pow((xNorm - 0.86) / 0.20, 2)) * 0.09;
  const ripple = Math.sin(xNorm * Math.PI * 5) * 0.008;
  return height * (0.895 - leftBank - rightBank + ripple);
}

/** Samples surface Y from 144-column wave buffer plus subtle capillary wall meniscus lift. */
function sampleSurfaceY(
  offsets: Float32Array,
  x: number,
  width: number,
  baseY: number
): number {
  if (width <= 0) return baseY;
  const norm = clamp(x / width, 0, 1);
  const fIdx = norm * (WAVE_COLS - 1);
  const i0 = Math.floor(fIdx);
  const i1 = Math.min(WAVE_COLS - 1, i0 + 1);
  const frac = fIdx - i0;
  const waveOffset = lerp(offsets[i0], offsets[i1], frac);

  // Subtle upward capillary meniscus near left/right glass walls
  const edgeDist = Math.min(x, width - x);
  const meniscusLift = edgeDist < 22 ? -3.2 * Math.exp(-edgeDist / 6.5) : 0;

  return baseY + waveOffset + meniscusLift;
}

function sampleSurfaceSlope(
  offsets: Float32Array,
  x: number,
  width: number,
  baseY: number
): number {
  const dx = Math.max(4, width / WAVE_COLS);
  const yL = sampleSurfaceY(offsets, Math.max(0, x - dx), width, baseY);
  const yR = sampleSurfaceY(offsets, Math.min(width, x + dx), width, baseY);
  return Math.atan2(yR - yL, dx * 2);
}

function createFishRoster(width: number, height: number): FishEntity[] {
  const fish: FishEntity[] = [];
  let idCounter = 1;

  const spawn = (
    species: FishSpecies,
    segments: number,
    segLen: number,
    xNorm: number,
    yNorm: number,
    baseSpeed: number,
    maxSpeed: number,
    bodyRadius: number,
    facingRight: boolean
  ) => {
    const headX = width * xNorm;
    const headY = height * yNorm;
    const dir = facingRight ? 1 : -1;
    const spine: Vec2[] = [];
    for (let i = 0; i < segments; i++) {
      spine.push({ x: headX - dir * i * segLen, y: headY });
    }
    fish.push({
      id: idCounter++,
      species,
      spine,
      segLen,
      vx: dir * baseSpeed,
      vy: (seededNoise(idCounter * 13) - 0.5) * 14,
      baseSpeed,
      maxSpeed,
      bodyRadius,
      swimPhase: seededNoise(idCounter * 7) * Math.PI * 2,
      dartTimer: 0,
      wanderAngle: facingRight ? 0 : Math.PI,
      seed: idCounter * 19.37,
    });
  };

  // 1. Calico Kohaku Koi (9 segments)
  spawn("koi", 9, 10.5, 0.38, 0.45, 58, 175, 11.5, true);

  // 2. Iridescent Neon Tetra School (7 fish, 7 segments each)
  for (let i = 0; i < 7; i++) {
    spawn(
      "tetra",
      7,
      4.5,
      0.56 + (i % 3) * 0.045,
      0.39 + Math.floor(i / 3) * 0.05,
      74,
      195,
      4.2,
      false
    );
  }

  // 3. Marble Angelfish (2 fish, 7 segments)
  spawn("angel", 7, 7.2, 0.68, 0.54, 40, 145, 9.8, false);
  spawn("angel", 7, 6.4, 0.28, 0.59, 36, 138, 8.6, true);

  // 4. Halfmoon Indigo Betta (8 segments)
  spawn("betta", 8, 6.2, 0.46, 0.34, 44, 155, 7.2, true);

  // 5. Spotted Corydoras Catfish (3 bottom-dwelling foragers, 7 segments)
  spawn("cory", 7, 6.0, 0.24, 0.80, 48, 150, 6.6, true);
  spawn("cory", 7, 5.8, 0.52, 0.84, 52, 150, 6.2, false);
  spawn("cory", 7, 5.6, 0.74, 0.79, 46, 150, 6.0, false);

  return fish;
}

function createInitialPlants(): AquaticPlant[] {
  const plants: AquaticPlant[] = [];
  // Vallisneria ribbons along back-left and back-right
  const valPositions = [0.04, 0.065, 0.09, 0.115, 0.88, 0.905, 0.935, 0.96];
  valPositions.forEach((xNorm, i) => {
    plants.push({
      kind: "vallisneria",
      xNorm,
      heightRatio: 0.42 + (i % 3) * 0.09,
      widthPx: 6 + (i % 2) * 2,
      angle: 0,
      angularVel: 0,
      phase: i * 0.9,
      hueOffset: (i % 3) * 5,
    });
  });

  // Amazon Sword rosette leaves on left midground
  for (let i = 0; i < 6; i++) {
    plants.push({
      kind: "sword",
      xNorm: 0.16 + (i - 2.5) * 0.013,
      heightRatio: 0.23 + (i % 3) * 0.04,
      widthPx: 14,
      angle: (i - 2.5) * 0.11,
      angularVel: 0,
      phase: i * 0.7,
      hueOffset: i * 3,
    });
  }

  // Rotala stemmed clusters on right midground
  for (let i = 0; i < 5; i++) {
    plants.push({
      kind: "rotala",
      xNorm: 0.79 + i * 0.019,
      heightRatio: 0.29 + (i % 3) * 0.05,
      widthPx: 10,
      angle: 0,
      angularVel: 0,
      phase: i * 1.1,
      hueOffset: i * 4,
    });
  }

  // Anubias compact broad leaves tucked on driftwood crevice
  for (let i = 0; i < 4; i++) {
    plants.push({
      kind: "anubias",
      xNorm: 0.28 + i * 0.016,
      heightRatio: 0.12 + (i % 2) * 0.03,
      widthPx: 15,
      angle: (i - 1.5) * 0.15,
      angularVel: 0,
      phase: i * 0.8,
      hueOffset: -4,
    });
  }

  return plants;
}

function createInitialFrogbits(): FrogbitCluster[] {
  return [0.08, 0.17, 0.31, 0.54, 0.69, 0.82, 0.91].map((xNorm, i) => ({
    xNorm,
    vx: 0,
    scale: 0.85 + (i % 3) * 0.18,
    rootLengths: [24 + (i % 3) * 8, 34 + (i % 2) * 10, 18 + (i % 4) * 6],
    phase: i * 1.3,
  }));
}

/** Builds offscreen-cached hardscape: contoured dark aquasoil, river sand, Seiryu stones & Malaysian driftwood. */
function buildHardscapeCache(
  width: number,
  height: number,
  dpr: number,
  lighting: AquariumLightingMode
): HTMLCanvasElement | null {
  if (typeof document === "undefined" || width <= 0 || height <= 0) return null;
  const offscreen = document.createElement("canvas");
  offscreen.width = Math.round(width * dpr);
  offscreen.height = Math.round(height * dpr);
  const ctx = offscreen.getContext("2d");
  if (!ctx) return null;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const pal = PALETTES[lighting];

  // 1. Malaysian Driftwood (branching gnarled root curving behind left-midground)
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  const woodGrad = ctx.createLinearGradient(
    width * 0.12,
    height * 0.58,
    width * 0.44,
    height * 0.86
  );
  woodGrad.addColorStop(0, pal.woodLight);
  woodGrad.addColorStop(1, pal.woodDark);

  // Main trunk
  ctx.beginPath();
  ctx.moveTo(width * 0.11, height * 0.86);
  ctx.bezierCurveTo(
    width * 0.17,
    height * 0.72,
    width * 0.25,
    height * 0.68,
    width * 0.41,
    height * 0.58
  );
  ctx.lineTo(width * 0.43, height * 0.60);
  ctx.bezierCurveTo(
    width * 0.29,
    height * 0.73,
    width * 0.24,
    height * 0.79,
    width * 0.23,
    height * 0.89
  );
  ctx.closePath();
  ctx.fillStyle = woodGrad;
  ctx.fill();

  // Secondary lower branch
  ctx.beginPath();
  ctx.moveTo(width * 0.22, height * 0.74);
  ctx.quadraticCurveTo(width * 0.34, height * 0.72, width * 0.46, height * 0.78);
  ctx.quadraticCurveTo(width * 0.34, height * 0.76, width * 0.21, height * 0.79);
  ctx.closePath();
  ctx.fillStyle = pal.woodDark;
  ctx.fill();
  ctx.restore();

  // 2. Faceted Seiryu River Stones
  const drawSeiryuStone = (
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    tilt: number
  ) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(tilt);

    // Main jagged silhouette
    ctx.beginPath();
    ctx.moveTo(-rx * 0.92, ry * 0.65);
    ctx.lineTo(-rx * 0.72, -ry * 0.35);
    ctx.lineTo(-rx * 0.2, -ry * 0.92);
    ctx.lineTo(rx * 0.38, -ry * 0.74);
    ctx.lineTo(rx * 0.95, ry * 0.15);
    ctx.lineTo(rx * 0.85, ry * 0.72);
    ctx.closePath();

    const rockGrad = ctx.createLinearGradient(-rx, -ry, rx, ry);
    rockGrad.addColorStop(0, pal.stoneLight);
    rockGrad.addColorStop(0.55, pal.stoneMid);
    rockGrad.addColorStop(1, pal.stoneDark);
    ctx.fillStyle = rockGrad;
    ctx.fill();

    // Chiseled shadow facet
    ctx.beginPath();
    ctx.moveTo(-rx * 0.2, -ry * 0.92);
    ctx.lineTo(rx * 0.1, 0);
    ctx.lineTo(rx * 0.85, ry * 0.72);
    ctx.lineTo(rx * 0.95, ry * 0.15);
    ctx.lineTo(rx * 0.38, -ry * 0.74);
    ctx.closePath();
    ctx.fillStyle = "rgba(0, 0, 0, 0.22)";
    ctx.fill();

    // Quartz mineral vein
    ctx.beginPath();
    ctx.moveTo(-rx * 0.55, -ry * 0.12);
    ctx.lineTo(-rx * 0.05, -ry * 0.35);
    ctx.lineTo(rx * 0.48, ry * 0.18);
    ctx.strokeStyle = pal.stoneVein;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.restore();
  };

  // Left Seiryu formation
  drawSeiryuStone(width * 0.15, getSubstrateY(0.15, height) - 8, 52, 40, -0.15);
  drawSeiryuStone(width * 0.23, getSubstrateY(0.23, height) + 4, 34, 24, 0.22);
  // Right Seiryu formation (conceals airstone diffuser)
  drawSeiryuStone(width * 0.85, getSubstrateY(0.85, height) - 10, 58, 44, 0.18);
  drawSeiryuStone(width * 0.76, getSubstrateY(0.76, height) + 3, 38, 25, -0.2);

  // 3. Contoured Aquasoil + River Sand Substrate
  ctx.beginPath();
  ctx.moveTo(0, height);
  const steps = 80;
  for (let i = 0; i <= steps; i++) {
    const xNorm = i / steps;
    ctx.lineTo(xNorm * width, getSubstrateY(xNorm, height));
  }
  ctx.lineTo(width, height);
  ctx.closePath();

  const subGrad = ctx.createLinearGradient(0, height * 0.78, 0, height);
  subGrad.addColorStop(0, pal.sandHighlight);
  subGrad.addColorStop(0.22, pal.sandBase);
  subGrad.addColorStop(0.7, pal.aquasoilBase);
  subGrad.addColorStop(1, "#0a0b10");
  ctx.fillStyle = subGrad;
  ctx.fill();

  // Dark aquasoil sloped banks on left/right corners
  const drawSoilSlope = (startNorm: number, endNorm: number) => {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(startNorm * width, height);
    for (let i = 0; i <= 24; i++) {
      const xn = lerp(startNorm, endNorm, i / 24);
      ctx.lineTo(xn * width, getSubstrateY(xn, height));
    }
    ctx.lineTo(endNorm * width, height);
    ctx.closePath();
    ctx.fillStyle = pal.aquasoilBase;
    ctx.globalAlpha = 0.72;
    ctx.fill();
    ctx.restore();
  };
  drawSoilSlope(0, 0.27);
  drawSoilSlope(0.73, 1);

  // Granular riverbed texture speckles
  for (let i = 0; i < 160; i++) {
    const xn = seededNoise(i * 3.1);
    const sy = getSubstrateY(xn, height);
    const y = lerp(sy + 3, height - 3, seededNoise(i * 7.7));
    const r = 1 + seededNoise(i * 5.3) * 2.2;
    ctx.beginPath();
    ctx.arc(xn * width, y, r, 0, Math.PI * 2);
    ctx.fillStyle =
      i % 2 === 0 ? pal.aquasoilSpeckle : "rgba(255, 255, 255, 0.06)";
    ctx.fill();
  }

  return offscreen;
}

function drawPlant(
  ctx: CanvasRenderingContext2D,
  plant: AquaticPlant,
  width: number,
  height: number,
  time: number,
  lighting: AquariumLightingMode
) {
  const baseX = plant.xNorm * width;
  const baseY = getSubstrateY(plant.xNorm, height) + 4;
  const len = Math.min(height * 0.56, height * plant.heightRatio);
  const sway =
    plant.angle +
    Math.sin(time * 1.45 + plant.phase) * 0.065 +
    Math.sin(time * 0.7 + plant.phase * 1.7) * 0.03;

  const isMidnight = lighting === "midnight";

  ctx.save();
  ctx.translate(baseX, baseY);

  if (plant.kind === "vallisneria") {
    const tipX = Math.sin(sway) * len * 1.1;
    const tipY = -Math.cos(sway * 0.5) * len;
    const cpX = tipX * 0.45 + Math.sin(time * 1.8 + plant.phase) * 8;
    const cpY = tipY * 0.55;

    const grad = ctx.createLinearGradient(0, 0, tipX, tipY);
    grad.addColorStop(0, isMidnight ? "#064e3b" : "#14532d");
    grad.addColorStop(1, isMidnight ? "#10b981" : "#22c55e");

    ctx.beginPath();
    ctx.moveTo(-plant.widthPx * 0.5, 0);
    ctx.quadraticCurveTo(cpX - plant.widthPx * 0.3, cpY, tipX, tipY);
    ctx.quadraticCurveTo(cpX + plant.widthPx * 0.35, cpY, plant.widthPx * 0.5, 0);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.globalAlpha = isMidnight ? 0.75 : 0.88;
    ctx.fill();
  } else if (plant.kind === "sword") {
    const tipX = Math.sin(sway * 1.25) * len;
    const tipY = -Math.cos(sway * 0.7) * len;
    const leafGrad = ctx.createLinearGradient(0, 0, tipX, tipY);
    leafGrad.addColorStop(0, isMidnight ? "#065f46" : "#15803d");
    leafGrad.addColorStop(1, isMidnight ? "#34d399" : "#4ade80");

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(
      tipX * 0.5 - plant.widthPx,
      tipY * 0.55,
      tipX,
      tipY
    );
    ctx.quadraticCurveTo(
      tipX * 0.5 + plant.widthPx,
      tipY * 0.55,
      0,
      0
    );
    ctx.fillStyle = leafGrad;
    ctx.globalAlpha = 0.86;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(tipX * 0.92, tipY * 0.92);
    ctx.strokeStyle = "rgba(187, 247, 208, 0.25)";
    ctx.lineWidth = 1;
    ctx.stroke();
  } else if (plant.kind === "rotala") {
    const tipX = Math.sin(sway * 1.3) * len;
    const tipY = -len;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(tipX * 0.45, tipY * 0.5, tipX, tipY);
    ctx.strokeStyle = isMidnight ? "#059669" : "#16a34a";
    ctx.lineWidth = 1.6;
    ctx.stroke();

    const tiers = 9;
    for (let t = 2; t <= tiers; t++) {
      const f = t / tiers;
      const lx = lerp(0, tipX, f * f * 0.4 + f * 0.6);
      const ly = tipY * f;
      const leafR = (1 - f * 0.35) * 6.5;
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(sway + side * 0.55);
        ctx.beginPath();
        ctx.ellipse(side * leafR * 0.7, 0, leafR, leafR * 0.42, 0, 0, Math.PI * 2);
        ctx.fillStyle =
          t > tiers - 2
            ? isMidnight
              ? "#6ee7b7"
              : "#f97316"
            : isMidnight
            ? "#10b981"
            : "#22c55e";
        ctx.globalAlpha = 0.85;
        ctx.fill();
        ctx.restore();
      }
    }
  } else {
    // Anubias broadleaf cluster
    const tipX = Math.sin(sway) * len;
    const tipY = -len * 0.9;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(tipX * 0.5, tipY * 0.45);
    ctx.strokeStyle = "#064e3b";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.save();
    ctx.translate(tipX * 0.65, tipY * 0.62);
    ctx.rotate(sway * 0.8);
    ctx.beginPath();
    ctx.ellipse(0, 0, plant.widthPx * 0.9, plant.widthPx * 0.55, 0, 0, Math.PI * 2);
    ctx.fillStyle = isMidnight ? "#047857" : "#166534";
    ctx.fill();
    ctx.strokeStyle = "rgba(167, 243, 208, 0.22)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

function drawFish(
  ctx: CanvasRenderingContext2D,
  fish: FishEntity,
  time: number,
  lighting: AquariumLightingMode
) {
  const spine = fish.spine;
  if (spine.length < 4) return;

  const head = spine[0];
  const neck = spine[1];
  const headAngle = Math.atan2(head.y - neck.y, head.x - neck.x);
  const facingRight = Math.cos(headAngle) >= 0;
  const r = fish.bodyRadius;
  const tail = spine[spine.length - 1];
  const preTail = spine[spine.length - 2];
  const tailAngle = Math.atan2(tail.y - preTail.y, tail.x - preTail.x);

  const leftPts: Vec2[] = [];
  const rightPts: Vec2[] = [];

  for (let i = 0; i < spine.length; i++) {
    const t = i / (spine.length - 1);
    const p = spine[i];
    const prev = spine[Math.max(0, i - 1)];
    const next = spine[Math.min(spine.length - 1, i + 1)];
    const ang = Math.atan2(prev.y - next.y, prev.x - next.x);
    const nx = -Math.sin(ang);
    const ny = Math.cos(ang);

    // Taper thickness along species silhouette
    let profile = Math.sin(Math.pow(t, 0.65) * Math.PI);
    if (i === 0) profile = 0.45;
    if (fish.species === "angel") {
      profile = t < 0.55 ? 0.55 + Math.sin((t / 0.55) * Math.PI) * 0.7 : (1 - t) * 1.1;
    } else if (fish.species === "cory") {
      profile = t < 0.45 ? 0.7 + t * 0.7 : Math.max(0.18, (1 - t) * 1.25);
    }

    const w = r * Math.max(0.16, profile);
    leftPts.push({ x: p.x + nx * w, y: p.y + ny * w });
    rightPts.push({ x: p.x - nx * w, y: p.y - ny * w });
  }

  ctx.save();

  // Species-specific fins & tail drawn behind body
  if (fish.species === "betta") {
    // Lush Halfmoon Indigo Betta flowing veil fins
    const fanSize = r * 3.6;
    const finGrad = ctx.createRadialGradient(
      tail.x,
      tail.y,
      2,
      tail.x,
      tail.y,
      fanSize
    );
    finGrad.addColorStop(0, "rgba(79, 70, 229, 0.92)");
    finGrad.addColorStop(0.65, "rgba(129, 140, 248, 0.75)");
    finGrad.addColorStop(1, "rgba(56, 189, 248, 0.42)");

    ctx.save();
    ctx.translate(tail.x, tail.y);
    ctx.rotate(tailAngle + Math.sin(fish.swimPhase) * 0.16);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, fanSize, -Math.PI * 0.44, Math.PI * 0.44);
    ctx.closePath();
    ctx.fillStyle = finGrad;
    ctx.fill();
    // Pleated fin rays
    ctx.strokeStyle = "rgba(199, 210, 254, 0.32)";
    ctx.lineWidth = 0.8;
    for (let k = -3; k <= 3; k++) {
      const a = k * 0.2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * fanSize * 0.96, Math.sin(a) * fanSize * 0.96);
      ctx.stroke();
    }
    ctx.restore();

    // Flowing dorsal & ventral veils
    const mid = spine[3];
    ctx.beginPath();
    ctx.moveTo(spine[2].x, spine[2].y);
    ctx.quadraticCurveTo(
      mid.x,
      mid.y - r * 2.5,
      tail.x,
      tail.y - r * 1.4
    );
    ctx.lineTo(spine[5].x, spine[5].y);
    ctx.closePath();
    ctx.fillStyle = "rgba(99, 102, 241, 0.65)";
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(spine[2].x, spine[2].y);
    ctx.quadraticCurveTo(
      mid.x,
      mid.y + r * 2.7,
      tail.x,
      tail.y + r * 1.5
    );
    ctx.lineTo(spine[5].x, spine[5].y);
    ctx.closePath();
    ctx.fillStyle = "rgba(129, 140, 248, 0.58)";
    ctx.fill();
  } else if (fish.species === "angel") {
    // Tall swept Marble Angelfish dorsal & anal sail fins
    const mid = spine[2];
    const sailDir = facingRight ? -1 : 1;
    ctx.beginPath();
    ctx.moveTo(spine[1].x, spine[1].y);
    ctx.quadraticCurveTo(
      mid.x - Math.cos(headAngle) * r * 1.5,
      mid.y - r * 3.8,
      spine[4].x - Math.cos(headAngle) * r * 2.2,
      spine[4].y - r * 3.2
    );
    ctx.lineTo(spine[4].x, spine[4].y);
    ctx.closePath();
    ctx.fillStyle = "rgba(203, 213, 225, 0.72)";
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(spine[1].x, spine[1].y);
    ctx.quadraticCurveTo(
      mid.x - Math.cos(headAngle) * r * 1.3,
      mid.y + r * 4.0,
      spine[4].x - Math.cos(headAngle) * r * 2.0,
      spine[4].y + r * 3.4
    );
    ctx.lineTo(spine[4].x, spine[4].y);
    ctx.closePath();
    ctx.fillStyle = "rgba(148, 163, 184, 0.68)";
    ctx.fill();

    // Trailing ventral filaments
    ctx.beginPath();
    ctx.moveTo(spine[2].x, spine[2].y + r * 0.6);
    ctx.quadraticCurveTo(
      spine[3].x + sailDir * 6,
      spine[3].y + r * 3.2,
      spine[5].x,
      spine[5].y + r * 4.2
    );
    ctx.strokeStyle = "rgba(226, 232, 240, 0.6)";
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Forked tail
    ctx.save();
    ctx.translate(tail.x, tail.y);
    ctx.rotate(tailAngle);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(r * 1.8, -r * 1.25);
    ctx.lineTo(r * 1.2, 0);
    ctx.lineTo(r * 1.8, r * 1.25);
    ctx.closePath();
    ctx.fillStyle = "rgba(203, 213, 225, 0.65)";
    ctx.fill();
    ctx.restore();
  } else {
    // Forked caudal tail (Koi, Tetra, Cory)
    const tailScale = fish.species === "koi" ? 2.1 : 1.7;
    ctx.save();
    ctx.translate(tail.x, tail.y);
    ctx.rotate(tailAngle + Math.sin(fish.swimPhase) * 0.14);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(r * tailScale * 0.6, -r * 1.1, r * tailScale, -r * 1.15);
    ctx.lineTo(r * tailScale * 0.6, 0);
    ctx.lineTo(r * tailScale, r * 1.15);
    ctx.quadraticCurveTo(r * tailScale * 0.6, r * 1.1, 0, 0);
    ctx.closePath();
    ctx.fillStyle =
      fish.species === "koi"
        ? "rgba(255, 247, 237, 0.85)"
        : fish.species === "tetra"
        ? "rgba(244, 63, 94, 0.55)"
        : "rgba(180, 152, 118, 0.72)";
    ctx.fill();
    ctx.restore();
  }

  // Pectoral fins for Koi & Betta
  if (fish.species === "koi" || fish.species === "betta") {
    const finFlutter = Math.sin(time * 5 + fish.seed) * 0.25;
    const p2 = spine[2];
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(p2.x, p2.y);
      ctx.rotate(headAngle + side * (1.1 + finFlutter));
      ctx.beginPath();
      ctx.ellipse(r * 0.9, 0, r * 1.05, r * 0.45, 0, 0, Math.PI * 2);
      ctx.fillStyle =
        fish.species === "koi"
          ? "rgba(255, 255, 255, 0.65)"
          : "rgba(129, 140, 248, 0.58)";
      ctx.fill();
      ctx.restore();
    }
  }

  // Smooth articulated body polygon
  ctx.beginPath();
  ctx.moveTo(leftPts[0].x, leftPts[0].y);
  for (let i = 1; i < leftPts.length; i++) {
    ctx.lineTo(leftPts[i].x, leftPts[i].y);
  }
  for (let i = rightPts.length - 1; i >= 0; i--) {
    ctx.lineTo(rightPts[i].x, rightPts[i].y);
  }
  ctx.closePath();

  if (fish.species === "koi") {
    ctx.fillStyle = "#f8fafc";
    ctx.fill();
    // Calico Kohaku orange + sumi black markings clipped inside body
    ctx.save();
    ctx.clip();
    ctx.fillStyle = "#ea580c";
    ctx.beginPath();
    ctx.arc(spine[1].x, spine[1].y, r * 1.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(spine[4].x, spine[4].y - r * 0.2, r * 1.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#18181b";
    ctx.beginPath();
    ctx.arc(spine[3].x, spine[3].y + r * 0.25, r * 0.68, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(spine[6].x, spine[6].y, r * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (fish.species === "tetra") {
    ctx.fillStyle = "#cbd5e1";
    ctx.fill();
    // Iridescent neon cyan dorsal stripe + crimson tail band
    ctx.beginPath();
    ctx.moveTo(spine[0].x, spine[0].y - r * 0.25);
    ctx.lineTo(spine[4].x, spine[4].y - r * 0.25);
    ctx.strokeStyle = lighting === "midnight" ? "#38bdf8" : "#06b6d4";
    ctx.lineWidth = r * 0.62;
    ctx.lineCap = "round";
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(spine[3].x, spine[3].y + r * 0.2);
    ctx.lineTo(spine[6].x, spine[6].y + r * 0.15);
    ctx.strokeStyle = "#f43f5e";
    ctx.lineWidth = r * 0.72;
    ctx.stroke();
  } else if (fish.species === "angel") {
    ctx.fillStyle = "#e2e8f0";
    ctx.fill();
    ctx.save();
    ctx.clip();
    // Vertical marble dark stripes
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = r * 0.45;
    for (const idx of [1, 3, 5]) {
      ctx.beginPath();
      ctx.moveTo(spine[idx].x, spine[idx].y - r * 1.4);
      ctx.lineTo(spine[idx].x, spine[idx].y + r * 1.4);
      ctx.stroke();
    }
    ctx.restore();
  } else if (fish.species === "betta") {
    const bodyGrad = ctx.createLinearGradient(head.x, head.y, tail.x, tail.y);
    bodyGrad.addColorStop(0, "#312e81");
    bodyGrad.addColorStop(0.55, "#4f46e5");
    bodyGrad.addColorStop(1, "#6366f1");
    ctx.fillStyle = bodyGrad;
    ctx.fill();
  } else {
    // Spotted Corydoras Catfish
    ctx.fillStyle = "#b09673";
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = "#292524";
    for (let i = 1; i < spine.length - 1; i++) {
      ctx.beginPath();
      ctx.arc(
        spine[i].x,
        spine[i].y + (i % 2 === 0 ? -1.8 : 1.6),
        r * 0.24,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
    ctx.restore();

    // Whisker barbels on snout
    ctx.beginPath();
    ctx.moveTo(head.x, head.y);
    ctx.lineTo(
      head.x + Math.cos(headAngle + 0.5) * r * 0.9,
      head.y + Math.sin(headAngle + 0.5) * r * 0.9
    );
    ctx.moveTo(head.x, head.y);
    ctx.lineTo(
      head.x + Math.cos(headAngle - 0.5) * r * 0.9,
      head.y + Math.sin(headAngle - 0.5) * r * 0.9
    );
    ctx.strokeStyle = "#d6d3d1";
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // Eye detail
  const eyeX = head.x - Math.cos(headAngle) * r * 0.15;
  const eyeY = head.y - Math.sin(headAngle) * r * 0.15 - (facingRight ? 1.4 : -1.4);
  ctx.beginPath();
  ctx.arc(eyeX, eyeY, Math.max(1.3, r * 0.2), 0, Math.PI * 2);
  ctx.fillStyle = "#09090b";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(eyeX - 0.4, eyeY - 0.4, Math.max(0.5, r * 0.08), 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff";
  ctx.fill();

  ctx.restore();
}

interface AquariumSimState {
  width: number;
  height: number;
  dpr: number;
  isCompact: boolean;
  ctx: CanvasRenderingContext2D | null;
  airGrad: CanvasGradient | null;
  ledBloom: CanvasGradient | null;
  waterGrad: CanvasGradient | null;
  offsets: Float32Array;
  velocities: Float32Array;
  leftDeltas: Float32Array;
  rightDeltas: Float32Array;
  droplets: SplashDroplet[];
  pellets: FoodPellet[];
  shockwaves: ShockwaveRing[];
  bubbles: MicroBubble[];
  frogbits: FrogbitCluster[];
  plants: AquaticPlant[];
  fish: FishEntity[];
  tetras: FishEntity[];
  hardscape: HTMLCanvasElement | null;
  lighting: AquariumLightingMode;
  interactionMode: AquariumInteractionMode;
  showHud: boolean;
  reducedMotion: boolean;
  pointerX: number;
  pointerY: number;
  prevPointerX: number;
  prevPointerY: number;
  pointerActive: boolean;
  lastPointerMoveAt: number;
  bubbleAcc: number;
  hudAcc: number;
  fpsSmooth: number;
  time: number;
  requestRender: (() => void) | null;
}

function rebuildBackdropGradients(sim: AquariumSimState) {
  const { ctx, width: w, height: h, lighting } = sim;
  if (!ctx || w <= 0 || h <= 0) {
    sim.airGrad = null;
    sim.ledBloom = null;
    sim.waterGrad = null;
    return;
  }
  const pal = PALETTES[lighting];
  const baseSurfaceY = h * WATER_TOP_RATIO;

  const airGrad = ctx.createLinearGradient(0, 0, 0, baseSurfaceY + 24);
  airGrad.addColorStop(0, pal.airTop);
  airGrad.addColorStop(1, pal.airBottom);
  sim.airGrad = airGrad;

  const ledBloom = ctx.createRadialGradient(w * 0.5, 0, 10, w * 0.5, 0, w * 0.55);
  ledBloom.addColorStop(
    0,
    lighting === "midnight" ? "rgba(99, 102, 241, 0.22)" : "rgba(255, 255, 255, 0.65)"
  );
  ledBloom.addColorStop(1, "rgba(0, 0, 0, 0)");
  sim.ledBloom = ledBloom;

  const waterGrad = ctx.createLinearGradient(0, baseSurfaceY, 0, h);
  waterGrad.addColorStop(0, pal.waterTop);
  waterGrad.addColorStop(0.48, pal.waterMid);
  waterGrad.addColorStop(1, pal.waterDeep);
  sim.waterGrad = waterGrad;
}

function applyWaveSplash(
  sim: AquariumSimState,
  xPx: number,
  velocity: number,
  radiusCols = 4,
  dropletCount = 5
) {
  if (sim.width <= 0 || sim.height <= 0) return;
  applyWaveImpulseToColumns(sim.velocities, xPx, sim.width, velocity, radiusCols);

  if (sim.reducedMotion || dropletCount <= 0) return;
  const surfaceY = sampleSurfaceY(
    sim.offsets,
    xPx,
    sim.width,
    sim.height * WATER_TOP_RATIO
  );
  for (let d = 0; d < dropletCount; d++) {
    if (sim.droplets.length > 70) break;
    const spread = (Math.random() - 0.5) * 180;
    sim.droplets.push({
      x: xPx + (Math.random() - 0.5) * 14,
      y: surfaceY - 2,
      vx: spread,
      vy: -Math.abs(clamp(velocity, -MAX_WAVE_IMPULSE, MAX_WAVE_IMPULSE)) * (10 + Math.random() * 14) - 45,
      radius: 1.5 + Math.random() * 2.1,
      alpha: 0.9,
    });
  }
}

function applyWaveSurge(sim: AquariumSimState) {
  if (sim.width <= 0) return;
  for (let i = 0; i < WAVE_COLS; i++) {
    const t = i / (WAVE_COLS - 1);
    const baseVel = Number.isFinite(sim.velocities[i]) ? sim.velocities[i] : 0;
    sim.velocities[i] = clamp(
      baseVel + Math.sin(t * Math.PI * 2.5) * 3.2,
      -MAX_WAVE_VELOCITY,
      MAX_WAVE_VELOCITY
    );
  }
  applyWaveSplash(sim, sim.width * 0.14, 4.5, 6, 8);
}

function dropFoodPelletBurst(sim: AquariumSimState, xPx: number, yPx: number) {
  const count = 3;
  for (let i = 0; i < count; i++) {
    if (sim.pellets.length >= 40) sim.pellets.shift();
    sim.pellets.push({
      x: clamp(xPx + (Math.random() - 0.5) * 20, 14, sim.width - 14),
      y: clamp(yPx + (Math.random() - 0.5) * 8, 8, sim.height - 20),
      vx: (Math.random() - 0.5) * 24,
      vy: 10 + Math.random() * 20,
      radius: 2.6 + Math.random() * 0.8,
      inWater: yPx >= sim.height * WATER_TOP_RATIO,
      settledAge: 0,
    });
  }
}

function applyUnderwaterTap(sim: AquariumSimState, xPx: number, yPx: number) {
  if (sim.shockwaves.length > 8) sim.shockwaves.shift();
  sim.shockwaves.push({
    x: xPx,
    y: yPx,
    radius: 6,
    maxRadius: 150,
    alpha: 0.85,
  });
  applyWaveSplash(sim, xPx, 2.2, 4, 2);

  // Startle nearby fish into a quick realistic dart escape
  for (const f of sim.fish) {
    const head = f.spine[0];
    const dx = head.x - xPx;
    const dy = head.y - yPx;
    const dist = Math.hypot(dx, dy);
    if (dist < 240) {
      const strength = (1 - dist / 240) * 1.15;
      const angle = Math.atan2(dy, dx) + (Math.random() - 0.5) * 0.35;
      f.vx = Math.cos(angle) * f.maxSpeed * (0.85 + strength * 0.35);
      f.vy = Math.sin(angle) * f.maxSpeed * (0.85 + strength * 0.35);
      f.dartTimer = 0.85;
    }
  }
}

export function AquariumCanvas({
  defaultLighting = "midnight",
  className = "",
}: AquariumCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [lighting, setLighting] = useState<AquariumLightingMode>(defaultLighting);
  const [interactionMode, setInteractionMode] =
    useState<AquariumInteractionMode>("touch");
  const [showHud, setShowHud] = useState(false);
  const [hud, setHud] = useState<HudTelemetry>({
    fps: 60,
    waveEnergy: 0,
    fishCount: 14,
    pelletsCount: 0,
  });

  // Mutable simulation state held outside React render cycle for 60fps performance
  const simRef = useRef<AquariumSimState>({
    width: 0,
    height: 0,
    dpr: 1,
    isCompact: false,
    ctx: null,
    airGrad: null,
    ledBloom: null,
    waterGrad: null,
    offsets: new Float32Array(WAVE_COLS),
    velocities: new Float32Array(WAVE_COLS),
    leftDeltas: new Float32Array(WAVE_COLS),
    rightDeltas: new Float32Array(WAVE_COLS),
    droplets: [],
    pellets: [],
    shockwaves: [],
    bubbles: [],
    frogbits: createInitialFrogbits(),
    plants: createInitialPlants(),
    fish: [],
    tetras: [],
    hardscape: null,
    lighting: defaultLighting,
    interactionMode: "touch",
    showHud: false,
    reducedMotion: false,
    pointerX: -1000,
    pointerY: -1000,
    prevPointerX: -1000,
    prevPointerY: -1000,
    pointerActive: false,
    lastPointerMoveAt: 0,
    bubbleAcc: 0,
    hudAcc: 0,
    fpsSmooth: 60,
    time: 0,
    requestRender: null,
  });

  // Sync React UI state into simRef without restarting the simulation loop
  useEffect(() => {
    const sim = simRef.current;
    sim.lighting = lighting;
    sim.interactionMode = interactionMode;
    sim.showHud = showHud;
    if (sim.width > 0 && sim.height > 0) {
      try {
        rebuildBackdropGradients(sim);
        sim.hardscape = buildHardscapeCache(
          sim.width,
          sim.height,
          sim.dpr,
          lighting
        );
        sim.requestRender?.();
      } catch {
        sim.hardscape = null;
      }
    }
  }, [lighting, interactionMode, showHud]);

  // Main resize, pointer physics, and clamped rAF simulation lifecycle
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const sim = simRef.current;
    let rafId = 0;
    let lastTimestamp = 0;
    let lastRenderTimestamp = 0;
    let physicsAccumulator = 0;

    // Use opaque 2D context to skip alpha compositing overhead on mobile GPUs
    sim.ctx = canvas.getContext("2d", { alpha: false }) || canvas.getContext("2d");

    const motionQuery =
      typeof window !== "undefined" && typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-reduced-motion: reduce)")
        : null;
    sim.reducedMotion = Boolean(motionQuery?.matches);

    const coarseQuery =
      typeof window !== "undefined" && typeof window.matchMedia === "function"
        ? window.matchMedia("(pointer: coarse)")
        : null;

    const handleMotionChange = (e: MediaQueryListEvent) => {
      sim.reducedMotion = e.matches;
      if (sim.reducedMotion) {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
        renderFrame();
      } else if (!document.hidden && !rafId) {
        lastTimestamp = 0;
        rafId = window.requestAnimationFrame(tick);
      }
    };
    motionQuery?.addEventListener?.("change", handleMotionChange);

    const syncCanvasSize = () => {
      try {
        const rect = container.getBoundingClientRect();
        const w = Math.max(1, Math.floor(rect.width));
        const h = Math.max(1, Math.floor(rect.height));
        const isCompact = w <= 768 || Boolean(coarseQuery?.matches);
        const dprCap = isCompact ? 1.25 : 2;
        const dpr = Math.min(window.devicePixelRatio || 1, 2, dprCap);

        // Ignore minor mobile address-bar vertical jitter so offscreen hardscape isn't rebuilt mid-scroll
        if (
          sim.width > 0 &&
          dpr === sim.dpr &&
          Math.abs(w - sim.width) < 2 &&
          Math.abs(h - sim.height) < (isCompact ? 48 : 2)
        ) {
          return;
        }

        sim.width = w;
        sim.height = h;
        sim.dpr = dpr;
        sim.isCompact = isCompact;
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);

        if (sim.fish.length === 0) {
          sim.fish = createFishRoster(w, h);
          sim.tetras = sim.fish.filter((f) => f.species === "tetra");
        } else {
          // Keep fish cleanly inside resized tank bounds
          for (const f of sim.fish) {
            for (const p of f.spine) {
              p.x = clamp(p.x, 16, w - 16);
              p.y = clamp(p.y, h * WATER_TOP_RATIO + 14, h - 20);
            }
          }
        }
        rebuildBackdropGradients(sim);
        sim.hardscape = buildHardscapeCache(w, h, dpr, sim.lighting);
        if (sim.reducedMotion) {
          renderFrame();
        }
      } catch {
        // Defensive: never throw out of canvas resize inside error pages
      }
    };

    syncCanvasSize();

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(syncCanvasSize);
      resizeObserver.observe(container);
    } else {
      window.addEventListener("resize", syncCanvasSize);
    }

    const updateSimulation = (dt: number) => {
      const w = sim.width;
      const h = sim.height;
      if (w <= 0 || h <= 0) return;

      const baseSurfaceY = h * WATER_TOP_RATIO;
      sim.time += dt;

      // 1. Stabilized fixed-timestep 1D shallow-water wave integration
      const activeWavePasses = sim.isCompact ? 2 : WAVE_PASSES;
      stepWaveColumns(
        sim.offsets,
        sim.velocities,
        sim.leftDeltas,
        sim.rightDeltas,
        {
          height: h,
          time: sim.time,
          passes: activeWavePasses,
        }
      );

      // 2. Splash droplets in top 25% air space
      for (let i = sim.droplets.length - 1; i >= 0; i--) {
        const d = sim.droplets[i];
        d.vy += 640 * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.alpha -= dt * 0.45;
        const surfY = sampleSurfaceY(sim.offsets, d.x, w, baseSurfaceY);
        if (d.y >= surfY && d.vy > 0) {
          applyWaveSplash(sim, d.x, clamp(d.vy * 0.012, 0.4, 2.5), 2, 0);
          sim.droplets.splice(i, 1);
        } else if (d.alpha <= 0 || d.x < 0 || d.x > w) {
          sim.droplets.splice(i, 1);
        }
      }

      // 3. Food pellets (gravity in air -> gentle sinking in water)
      for (let i = sim.pellets.length - 1; i >= 0; i--) {
        const p = sim.pellets[i];
        const surfY = sampleSurfaceY(sim.offsets, p.x, w, baseSurfaceY);
        if (!p.inWater) {
          p.vy += 620 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          if (p.y >= surfY) {
            p.inWater = true;
            p.vy = 26;
            p.vx *= 0.25;
            applyWaveSplash(sim, p.x, 1.8, 3, 3);
          }
        } else {
          const subY = getSubstrateY(clamp(p.x / w, 0, 1), h) - 3;
          if (p.y < subY) {
            p.vx = Math.sin(sim.time * 2 + p.x * 0.05) * 9;
            p.vy = lerp(p.vy, 24, dt * 3);
            p.x = clamp(p.x + p.vx * dt, 10, w - 10);
            p.y = Math.min(subY, p.y + p.vy * dt);
          } else {
            p.settledAge += dt;
            if (p.settledAge > 10) {
              sim.pellets.splice(i, 1);
            }
          }
        }
      }

      // 4. Glass-tap shockwaves
      for (let i = sim.shockwaves.length - 1; i >= 0; i--) {
        const sw = sim.shockwaves[i];
        sw.radius += 260 * dt;
        sw.alpha = Math.max(0, 1 - sw.radius / sw.maxRadius);
        if (sw.alpha <= 0.02) sim.shockwaves.splice(i, 1);
      }

      // 5. Airstone diffuser micro-bubbles (fewer concurrent bubbles on compact/mobile)
      const maxBubbles = sim.isCompact ? 22 : 48;
      const bubbleInterval = sim.isCompact ? 0.16 : 0.085;
      const diffuserX = w * 0.87;
      const diffuserY = getSubstrateY(0.87, h) - 18;
      sim.bubbleAcc += dt;
      if (sim.bubbleAcc >= bubbleInterval && sim.bubbles.length < maxBubbles) {
        sim.bubbleAcc = 0;
        sim.bubbles.push({
          x: diffuserX + (Math.random() - 0.5) * 14,
          y: diffuserY,
          vy: -(48 + Math.random() * 36),
          radius: 1.3 + Math.random() * 2.4,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.72,
        });
      }
      for (let i = sim.bubbles.length - 1; i >= 0; i--) {
        const b = sim.bubbles[i];
        b.vy -= 18 * dt;
        b.y += b.vy * dt;
        b.x += Math.sin(sim.time * 4.5 + b.phase) * 16 * dt;
        const surfY = sampleSurfaceY(sim.offsets, b.x, w, baseSurfaceY);
        if (b.y <= surfY + 2) {
          applyWaveSplash(sim, b.x, -0.35, 1, 0);
          sim.bubbles.splice(i, 1);
        }
      }

      // 6. Floating Frogbit clusters riding live surface slope
      for (const fb of sim.frogbits) {
        const fx = fb.xNorm * w;
        const slope = sampleSurfaceSlope(sim.offsets, fx, w, baseSurfaceY);
        fb.vx = fb.vx * 0.96 + Math.sin(slope) * 0.08 * dt;
        fb.xNorm = clamp(fb.xNorm + fb.vx, 0.04, 0.96);
      }

      // 7. Plants damped spring reacting to current, cursor & fish wakes
      for (const plant of sim.plants) {
        const px = plant.xNorm * w;
        const py = getSubstrateY(plant.xNorm, h) - (h * plant.heightRatio) * 0.45;
        if (sim.pointerActive) {
          const dist = Math.hypot(sim.pointerX - px, sim.pointerY - py);
          if (dist < 100) {
            const pvx = sim.pointerX - sim.prevPointerX;
            plant.angularVel += clamp(pvx * 0.0025, -0.3, 0.3);
          }
        }
        const springForce = -7.5 * plant.angle - 3.2 * plant.angularVel;
        plant.angularVel += springForce * dt;
        plant.angle = clamp(plant.angle + plant.angularVel * dt, -0.55, 0.55);
      }

      // 8. 5 Fish Species Steering, Boids Schooling, Food Chasing & Spine Kinematics
      const tetras = sim.tetras;

      for (const f of sim.fish) {
        const head = f.spine[0];
        if (f.dartTimer > 0) f.dartTimer = Math.max(0, f.dartTimer - dt);

        let ax = 0;
        let ay = 0;

        // Seek nearest in-water food pellet (or falling pellet near surface)
        let targetPellet: FoodPellet | null = null;
        let nearestDist = f.species === "cory" ? 180 : 340;
        for (let pIdx = sim.pellets.length - 1; pIdx >= 0; pIdx--) {
          const p = sim.pellets[pIdx];
          if (!p.inWater && p.y < baseSurfaceY - 40) continue;
          const d = Math.hypot(p.x - head.x, p.y - head.y);
          if (d < 16) {
            sim.pellets.splice(pIdx, 1);
            f.dartTimer = 0.2;
            continue;
          }
          if (d < nearestDist) {
            nearestDist = d;
            targetPellet = p;
          }
        }

        if (targetPellet) {
          const dx = targetPellet.x - head.x;
          const dy = targetPellet.y - head.y;
          const d = Math.max(1, Math.hypot(dx, dy));
          ax += (dx / d) * 210;
          ay += (dy / d) * 210;
        } else if (f.species === "tetra") {
          // Boids Cohesion, Alignment, Separation for Neon Tetra School
          let cx = 0;
          let cy = 0;
          let vxAvg = 0;
          let vyAvg = 0;
          let sepX = 0;
          let sepY = 0;
          let neighbors = 0;

          for (const other of tetras) {
            if (other.id === f.id) continue;
            const oh = other.spine[0];
            const dx = oh.x - head.x;
            const dy = oh.y - head.y;
            const d = Math.hypot(dx, dy);
            if (d < 150) {
              cx += oh.x;
              cy += oh.y;
              vxAvg += other.vx;
              vyAvg += other.vy;
              neighbors++;
              if (d < 34 && d > 0.1) {
                sepX -= (dx / d) * (34 - d) * 4.2;
                sepY -= (dy / d) * (34 - d) * 4.2;
              }
            }
          }
          if (neighbors > 0) {
            cx /= neighbors;
            cy /= neighbors;
            vxAvg /= neighbors;
            vyAvg /= neighbors;
            ax += (cx - head.x) * 0.75 + (vxAvg - f.vx) * 1.4 + sepX;
            ay += (cy - head.y) * 0.75 + (vyAvg - f.vy) * 1.4 + sepY;
          }
          f.wanderAngle += Math.sin(sim.time * 1.2 + f.seed) * 0.8 * dt;
          ax += Math.cos(f.wanderAngle) * 28;
          ay += Math.sin(f.wanderAngle) * 16;
        } else {
          // Natural species-tuned cruising & gentle wander
          f.wanderAngle +=
            (seededNoise(Math.floor(sim.time * 1.5) + f.seed) - 0.5) * 2.2 * dt;
          ax += Math.cos(f.wanderAngle) * 34;
          ay += Math.sin(f.wanderAngle) * 16;

          if (f.species === "cory") {
            const subY = getSubstrateY(clamp(head.x / w, 0, 1), h) - 14;
            ay += (subY - head.y) * 2.8;
          } else {
            const preferredY =
              f.species === "betta"
                ? h * 0.36
                : f.species === "koi"
                ? h * 0.48
                : h * 0.55;
            ay += (preferredY - head.y) * 0.38;
          }
        }

        // Gentle cursor curiosity/avoidance underwater
        if (sim.pointerActive && sim.pointerY > baseSurfaceY) {
          const dx = head.x - sim.pointerX;
          const dy = head.y - sim.pointerY;
          const dist = Math.hypot(dx, dy);
          if (dist < 110 && dist > 1) {
            const push = ((110 - dist) / 110) * 150;
            ax += (dx / dist) * push;
            ay += (dy / dist) * push;
          }
        }

        // Keep strictly inside the 75% underwater volume & glass walls
        const marginX = Math.max(38, f.bodyRadius * 4);
        const minWaterY =
          sampleSurfaceY(sim.offsets, head.x, w, baseSurfaceY) + 18;
        const maxBottomY = getSubstrateY(clamp(head.x / w, 0, 1), h) - 12;

        if (head.x < marginX) ax += (marginX - head.x) * 4.5;
        if (head.x > w - marginX) ax -= (head.x - (w - marginX)) * 4.5;
        if (head.y < minWaterY) ay += (minWaterY - head.y) * 6.5;
        if (head.y > maxBottomY) ay -= (head.y - maxBottomY) * 6.5;

        f.vx += ax * dt;
        f.vy += ay * dt;

        const targetSpeed =
          f.dartTimer > 0
            ? f.maxSpeed
            : targetPellet
            ? f.maxSpeed * 0.88
            : f.baseSpeed;
        const curSpeed = Math.max(1, Math.hypot(f.vx, f.vy));
        const nextSpeed = lerp(curSpeed, targetSpeed, dt * 3.2);
        f.vx = (f.vx / curSpeed) * nextSpeed;
        f.vy = (f.vy / curSpeed) * nextSpeed;

        head.x = clamp(head.x + f.vx * dt, 10, w - 10);
        head.y = clamp(
          head.y + f.vy * dt,
          sampleSurfaceY(sim.offsets, head.x, w, baseSurfaceY) + 8,
          getSubstrateY(clamp(head.x / w, 0, 1), h) - 6
        );

        // Swim phase & spine chain distance constraints + lateral undulation
        f.swimPhase += dt * (4.2 + nextSpeed * 0.055);
        for (let s = 1; s < f.spine.length; s++) {
          const prev = f.spine[s - 1];
          const curr = f.spine[s];
          const dx = curr.x - prev.x;
          const dy = curr.y - prev.y;
          const baseAng = Math.atan2(dy, dx);
          const waveAmp =
            (s / f.spine.length) *
            (f.species === "angel" ? 0.055 : 0.14) *
            Math.sin(f.swimPhase - s * 0.65);
          const finalAng = baseAng + waveAmp;
          curr.x = prev.x + Math.cos(finalAng) * f.segLen;
          curr.y = prev.y + Math.sin(finalAng) * f.segLen;
        }

        // Impart subtle fish wake onto nearby plants
        for (const plant of sim.plants) {
          const px = plant.xNorm * w;
          const py = getSubstrateY(plant.xNorm, h) - (h * plant.heightRatio) * 0.5;
          if (Math.hypot(head.x - px, head.y - py) < 55) {
            plant.angularVel += clamp(f.vx * 0.00045, -0.18, 0.18);
          }
        }
      }

      // Throttled HUD telemetry update
      if (sim.showHud) {
        sim.hudAcc += dt;
        if (sim.hudAcc >= 0.4) {
          sim.hudAcc = 0;
          let energy = 0;
          for (let i = 0; i < WAVE_COLS; i++) {
            energy += Math.abs(sim.offsets[i]) + Math.abs(sim.velocities[i]);
          }
          setHud({
            fps: Math.round(sim.fpsSmooth),
            waveEnergy: Math.round(energy * 10) / 10,
            fishCount: sim.fish.length,
            pelletsCount: sim.pellets.length,
          });
        }
      }
    };

    const renderFrame = () => {
      const w = sim.width;
      const h = sim.height;
      const ctx = sim.ctx;
      if (w <= 0 || h <= 0 || !ctx) return;

      const pal = PALETTES[sim.lighting];
      const baseSurfaceY = h * WATER_TOP_RATIO;

      ctx.save();
      ctx.setTransform(sim.dpr, 0, 0, sim.dpr, 0, 0);

      // 1. Top 25% Rimless Air Space Background (cached gradients avoid per-frame allocations)
      ctx.fillStyle = sim.airGrad ?? pal.airTop;
      ctx.fillRect(0, 0, w, baseSurfaceY + h * 0.1);

      // Subtle overhead LED fixture bloom above tank
      if (sim.ledBloom) {
        ctx.fillStyle = sim.ledBloom;
        ctx.fillRect(0, 0, w, baseSurfaceY + 24);
      }

      // 2. Live 75% Water Volume Polygon (filled directly — avoids full-viewport ctx.clip() stalls on mobile GPUs)
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let i = 0; i < WAVE_COLS; i++) {
        const x = (i / (WAVE_COLS - 1)) * w;
        const y = sampleSurfaceY(sim.offsets, x, w, baseSurfaceY);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = sim.waterGrad ?? pal.waterMid;
      ctx.fill();

      // 3. Snell's Law Refracted Volumetric God-Rays (anchored below live surface line)
      const rayAnchors = sim.isCompact
        ? [0.22, 0.5, 0.78]
        : [0.16, 0.3, 0.45, 0.58, 0.72, 0.84];
      for (let idx = 0; idx < rayAnchors.length; idx++) {
        const anchor = rayAnchors[idx];
        const entryX = w * anchor + Math.sin(sim.time * 0.35 + idx) * 18;
        const surfY = sampleSurfaceY(sim.offsets, entryX, w, baseSurfaceY);
        const slope = sampleSurfaceSlope(sim.offsets, entryX, w, baseSurfaceY);
        // Refract incoming angle using n_air/n_water = 1 / 1.333
        const incidentAngle = 0.24 - slope * 0.9;
        const refractedSin = clamp(Math.sin(incidentAngle) / 1.333, -0.7, 0.7);
        const refractedAngle = Math.asin(refractedSin);
        const rayDepth = h - surfY;
        const shiftX = Math.tan(refractedAngle) * rayDepth;
        const topWidth = 26 + (idx % 3) * 14;
        const bottomWidth = topWidth * 2.5;

        const rayGrad = ctx.createLinearGradient(entryX, surfY, entryX + shiftX, h);
        rayGrad.addColorStop(0, idx % 2 === 0 ? pal.rayColor : pal.raySecondary);
        rayGrad.addColorStop(0.75, "rgba(0, 0, 0, 0)");

        ctx.beginPath();
        ctx.moveTo(entryX - topWidth * 0.5, surfY + 1);
        ctx.lineTo(entryX + topWidth * 0.5, surfY + 1);
        ctx.lineTo(entryX + shiftX + bottomWidth * 0.5, h);
        ctx.lineTo(entryX + shiftX - bottomWidth * 0.5, h);
        ctx.closePath();
        ctx.fillStyle = rayGrad;
        ctx.fill();
      }

      // 4. Offscreen-Cached Hardscape & Contoured Substrate
      if (sim.hardscape) {
        ctx.drawImage(sim.hardscape, 0, 0, w, h);
      }

      // 5. Animated Seabed Caustic Light Webs
      ctx.save();
      ctx.strokeStyle = pal.causticColor;
      ctx.lineWidth = 2.2;
      for (let band = 0; band < 3; band++) {
        ctx.beginPath();
        for (let i = 0; i <= 40; i++) {
          const xn = i / 40;
          const x = xn * w;
          const sy =
            getSubstrateY(xn, h) +
            10 +
            band * 11 +
            Math.sin(xn * 18 + sim.time * (1.3 + band * 0.25) + band) * 5;
          if (i === 0) ctx.moveTo(x, sy);
          else ctx.lineTo(x, sy);
        }
        ctx.stroke();
      }
      ctx.restore();

      // 6. Physically Swaying Aquatic Plants (Vallisneria, Sword, Rotala, Anubias)
      for (const plant of sim.plants) {
        drawPlant(ctx, plant, w, h, sim.time, sim.lighting);
      }

      // 7. Underwater Food Pellets & Frogbit Dangling Roots
      for (const fb of sim.frogbits) {
        const fx = fb.xNorm * w;
        const fy = sampleSurfaceY(sim.offsets, fx, w, baseSurfaceY);
        ctx.save();
        ctx.strokeStyle =
          sim.lighting === "midnight"
            ? "rgba(167, 243, 208, 0.24)"
            : "rgba(217, 249, 157, 0.42)";
        ctx.lineWidth = 1;
        fb.rootLengths.forEach((len, rIdx) => {
          const rx = fx + (rIdx - 1) * 5;
          ctx.beginPath();
          ctx.moveTo(rx, fy + 2);
          ctx.quadraticCurveTo(
            rx + Math.sin(sim.time * 1.5 + fb.phase + rIdx) * 6,
            fy + len * 0.55,
            rx + Math.cos(sim.time * 1.1 + rIdx) * 4,
            fy + len
          );
          ctx.stroke();
        });
        ctx.restore();
      }

      for (const p of sim.pellets) {
        if (!p.inWater) continue;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = "#d97706";
        ctx.fill();
        ctx.strokeStyle = "#fde68a";
        ctx.lineWidth = 0.7;
        ctx.stroke();
      }

      // 8. Articulated 5 Fish Species
      for (const f of sim.fish) {
        drawFish(ctx, f, sim.time, sim.lighting);
      }

      // 9. Airstone Micro-Bubbles (batched paths eliminate per-bubble save/restore overhead)
      if (sim.bubbles.length > 0) {
        ctx.beginPath();
        for (let i = 0; i < sim.bubbles.length; i++) {
          const b = sim.bubbles[i];
          ctx.moveTo(b.x + b.radius, b.y);
          ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
        }
        ctx.strokeStyle =
          sim.lighting === "midnight"
            ? "rgba(199, 210, 254, 0.65)"
            : "rgba(240, 249, 255, 0.72)";
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.beginPath();
        for (let i = 0; i < sim.bubbles.length; i++) {
          const b = sim.bubbles[i];
          const hr = b.radius * 0.25;
          const hx = b.x - b.radius * 0.35;
          const hy = b.y - b.radius * 0.35;
          ctx.moveTo(hx + hr, hy);
          ctx.arc(hx, hy, hr, 0, Math.PI * 2);
        }
        ctx.fillStyle = "rgba(255, 255, 255, 0.75)";
        ctx.fill();
      }

      // 10. Glass-Tap Acoustic Shockwaves
      for (const sw of sim.shockwaves) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
        ctx.strokeStyle =
          sim.lighting === "midnight"
            ? `rgba(129, 140, 248, ${sw.alpha})`
            : `rgba(186, 230, 253, ${sw.alpha})`;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.radius * 0.65, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(255, 255, 255, ${sw.alpha * 0.45})`;
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
      }

      // 11. Dual-Layer Glistening Surface Meniscus & Floating Frogbit Leaves
      ctx.save();
      // Darker meniscus edge thickness
      ctx.beginPath();
      for (let i = 0; i < WAVE_COLS; i++) {
        const x = (i / (WAVE_COLS - 1)) * w;
        const y = sampleSurfaceY(sim.offsets, x, w, baseSurfaceY) + 2;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = pal.meniscusDark;
      ctx.lineWidth = 3.5;
      ctx.stroke();

      // Bright specular water line
      ctx.beginPath();
      for (let i = 0; i < WAVE_COLS; i++) {
        const x = (i / (WAVE_COLS - 1)) * w;
        const y = sampleSurfaceY(sim.offsets, x, w, baseSurfaceY);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = pal.meniscusBright;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();

      // Floating Frogbit pads riding wave crests
      for (const fb of sim.frogbits) {
        const fx = fb.xNorm * w;
        const fy = sampleSurfaceY(sim.offsets, fx, w, baseSurfaceY);
        const slope = sampleSurfaceSlope(sim.offsets, fx, w, baseSurfaceY);
        ctx.save();
        ctx.translate(fx, fy);
        ctx.rotate(slope);
        for (let leaf = -1; leaf <= 1; leaf++) {
          ctx.beginPath();
          ctx.ellipse(
            leaf * 7 * fb.scale,
            -Math.abs(leaf) * 1.2,
            6.5 * fb.scale,
            2.6 * fb.scale,
            0,
            0,
            Math.PI * 2
          );
          ctx.fillStyle =
            sim.lighting === "midnight" ? "#059669" : "#22c55e";
          ctx.fill();
          ctx.strokeStyle = "rgba(187, 247, 208, 0.35)";
          ctx.lineWidth = 0.7;
          ctx.stroke();
        }
        ctx.restore();
      }

      // 12. Air-Space Splash Droplets & Falling Pellets
      for (const d of sim.droplets) {
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.radius, 0, Math.PI * 2);
        ctx.fillStyle =
          sim.lighting === "midnight"
            ? `rgba(165, 180, 252, ${d.alpha})`
            : `rgba(224, 242, 254, ${d.alpha})`;
        ctx.fill();
      }
      for (const p of sim.pellets) {
        if (p.inWater) continue;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = "#f59e0b";
        ctx.fill();
      }

      // 13. Rimless Glass Bevel Edge Highlights & Optional 75% HUD Reference Line
      ctx.strokeStyle = pal.glassRim;
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, w - 2, h - 2);

      if (sim.showHud) {
        ctx.save();
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(0, baseSurfaceY);
        ctx.lineTo(w, baseSurfaceY);
        ctx.strokeStyle = "rgba(129, 140, 248, 0.45)";
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore();
    };

    sim.requestRender = () => {
      try {
        renderFrame();
      } catch {
        // Defensive frame guard
      }
    };

    const tick = (timestamp: number) => {
      try {
        if (document.hidden || sim.reducedMotion) {
          rafId = 0;
          return;
        }

        // Smooth ~30 FPS frame cap on mobile/touch viewports to keep UI responsive & cool
        const minIntervalMs = sim.isCompact ? 32 : 0;
        if (minIntervalMs > 0 && lastRenderTimestamp > 0 && timestamp - lastRenderTimestamp < minIntervalMs) {
          rafId = window.requestAnimationFrame(tick);
          return;
        }

        if (lastTimestamp === 0) lastTimestamp = timestamp;
        const rawDt = Math.max(0.001, (timestamp - lastTimestamp) / 1000);
        lastTimestamp = timestamp;
        lastRenderTimestamp = timestamp;

        const instantFps = 1 / rawDt;
        sim.fpsSmooth = lerp(sim.fpsSmooth, clamp(instantFps, 1, 120), 0.12);

        const { steps, nextAccumulator } = computeFixedSubsteps(
          rawDt,
          physicsAccumulator
        );
        physicsAccumulator = nextAccumulator;
        for (let s = 0; s < steps; s++) {
          updateSimulation(FIXED_DT);
        }
        renderFrame();
      } catch {
        // Defensive frame guard: never propagate canvas exceptions
      }

      if (!document.hidden && !sim.reducedMotion) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        rafId = 0;
      }
    };

    const pauseLoop = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const resumeLoop = () => {
      if (sim.reducedMotion) {
        renderFrame();
        return;
      }
      if (!document.hidden && !rafId) {
        lastTimestamp = 0;
        lastRenderTimestamp = 0;
        physicsAccumulator = 0;
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        pauseLoop();
      } else {
        resumeLoop();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("pagehide", pauseLoop);
    window.addEventListener("pageshow", resumeLoop);
    if (!document.hidden && !sim.reducedMotion) {
      rafId = window.requestAnimationFrame(tick);
    } else {
      renderFrame();
    }

    return () => {
      sim.requestRender = null;
      pauseLoop();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("pagehide", pauseLoop);
      window.removeEventListener("pageshow", resumeLoop);
      motionQuery?.removeEventListener?.("change", handleMotionChange);
      resizeObserver?.disconnect();
      window.removeEventListener("resize", syncCanvasSize);
    };
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    try {
      const sim = simRef.current;
      const now = performance.now();
      // Throttle high-refresh touchscreens (~30Hz) so pointermove never stalls the main thread
      if (now - sim.lastPointerMoveAt < 32) return;
      sim.lastPointerMoveAt = now;

      const rect = e.currentTarget.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      const prevX = sim.pointerActive ? sim.pointerX : x;
      const prevY = sim.pointerActive ? sim.pointerY : y;
      sim.prevPointerX = prevX;
      sim.prevPointerY = prevY;
      sim.pointerX = x;
      sim.pointerY = y;
      sim.pointerActive = true;

      const surfY = sampleSurfaceY(
        sim.offsets,
        x,
        sim.width,
        sim.height * WATER_TOP_RATIO
      );
      const crossedSurface =
        (prevY < surfY && y >= surfY) ||
        (prevY > surfY && y <= surfY) ||
        Math.abs(y - surfY) < 22;

      if (crossedSurface) {
        const speed = Math.hypot(x - prevX, y - prevY);
        if (speed > 2) {
          const impulse = clamp((y - prevY) * 0.22 + speed * 0.06, -5.5, 5.5);
          applyWaveSplash(sim, x, impulse, 3, speed > 14 ? 4 : 1);
        }
      }
    } catch {
      // Defensive pointer guard
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    try {
      const rect = e.currentTarget.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const sim = simRef.current;
      sim.pointerX = x;
      sim.pointerY = y;
      sim.pointerActive = true;

      const surfY = sampleSurfaceY(
        sim.offsets,
        x,
        sim.width,
        sim.height * WATER_TOP_RATIO
      );

      if (sim.interactionMode === "food" || y < surfY - 6) {
        dropFoodPelletBurst(sim, x, y);
      } else {
        applyUnderwaterTap(sim, x, y);
      }
      if (sim.reducedMotion) {
        sim.requestRender?.();
      }
    } catch {
      // Defensive pointer guard
    }
  };

  const handlePointerLeave = () => {
    simRef.current.pointerActive = false;
  };

  return (
    <div
      ref={containerRef}
      className={className}
      style={{
        position: "fixed",
        inset: 0,
        width: "100%",
        height: "100%",
        overflow: "hidden",
        backgroundColor: lighting === "midnight" ? "#060911" : "#0e7490",
      }}
    >
      <canvas
        ref={canvasRef}
        onPointerMove={handlePointerMove}
        onPointerDown={handlePointerDown}
        onPointerLeave={handlePointerLeave}
        aria-label="Interactive 75%-filled aquarium simulation"
        style={{
          display: "block",
          width: "100%",
          height: "100%",
          touchAction: "none",
          cursor: interactionMode === "food" ? "crosshair" : "pointer",
        }}
      />

      {/* Optional 75% Waterline & Live Telemetry HUD */}
      {showHud && (
        <div
          style={{
            position: "fixed",
            bottom: "max(76px, calc(64px + env(safe-area-inset-bottom, 0px)))",
            right: "max(12px, env(safe-area-inset-right, 0px))",
            maxWidth: "calc(100vw - 24px - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px))",
            boxSizing: "border-box",
            zIndex: 30,
            pointerEvents: "none",
            backgroundColor: "rgba(13, 17, 23, 0.9)",
            border: "1px solid rgba(255, 255, 255, 0.14)",
            borderRadius: 12,
            padding: "8px 12px",
            fontSize: 11,
            lineHeight: 1.5,
            color: "#cbd5e1",
            fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
          }}
        >
          <div>Water 75% | Wave Energy: {hud.waveEnergy}</div>
          <div>
            Fish: {hud.fishCount} | Pellets: {hud.pelletsCount} | {hud.fps} FPS
          </div>
        </div>
      )}

      {/* Compact Floating Control Dock (Bottom-Right) */}
      <div
        role="toolbar"
        aria-label="Aquarium controls"
        className="pointer-events-auto"
        style={{
          position: "fixed",
          bottom: "max(12px, env(safe-area-inset-bottom, 0px))",
          right: "max(12px, env(safe-area-inset-right, 0px))",
          zIndex: 30,
          boxSizing: "border-box",
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "flex-end",
          gap: 6,
          maxWidth: "calc(100vw - 24px - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px))",
          padding: "6px 8px",
          borderRadius: 14,
          backgroundColor: "rgba(13, 17, 23, 0.9)",
          border: "1px solid rgba(255, 255, 255, 0.14)",
          boxShadow: "0 10px 30px rgba(0, 0, 0, 0.45)",
          touchAction: "manipulation",
        }}
      >
        <div
          style={{
            display: "inline-flex",
            flexWrap: "wrap",
            maxWidth: "100%",
            borderRadius: 9,
            backgroundColor: "rgba(255, 255, 255, 0.05)",
            padding: 2,
            gap: 2,
          }}
        >
          <button
            type="button"
            onClick={() => setInteractionMode("touch")}
            aria-pressed={interactionMode === "touch"}
            style={{
              padding: "5px 9px",
              borderRadius: 7,
              fontSize: 11,
              fontWeight: 600,
              border: "none",
              cursor: "pointer",
              backgroundColor:
                interactionMode === "touch"
                  ? "rgba(99, 102, 241, 0.9)"
                  : "transparent",
              color: interactionMode === "touch" ? "#ffffff" : "#94a3b8",
            }}
          >
            Touch Water
          </button>
          <button
            type="button"
            onClick={() => setInteractionMode("food")}
            aria-pressed={interactionMode === "food"}
            style={{
              padding: "5px 9px",
              borderRadius: 7,
              fontSize: 11,
              fontWeight: 600,
              border: "none",
              cursor: "pointer",
              backgroundColor:
                interactionMode === "food"
                  ? "rgba(99, 102, 241, 0.9)"
                  : "transparent",
              color: interactionMode === "food" ? "#ffffff" : "#94a3b8",
            }}
          >
            Drop Food
          </button>
        </div>

        <button
          type="button"
          onClick={() =>
            setLighting((prev) => (prev === "midnight" ? "natural" : "midnight"))
          }
          style={{
            padding: "5px 9px",
            borderRadius: 8,
            fontSize: 11,
            fontWeight: 600,
            border: "1px solid rgba(255, 255, 255, 0.1)",
            cursor: "pointer",
            backgroundColor: "rgba(255, 255, 255, 0.06)",
            color: "#e2e8f0",
          }}
        >
          {lighting === "midnight" ? "Midnight Indigo" : "Natural LED"}
        </button>

        <button
          type="button"
          onClick={() => applyWaveSurge(simRef.current)}
          style={{
            padding: "5px 9px",
            borderRadius: 8,
            fontSize: 11,
            fontWeight: 600,
            border: "1px solid rgba(255, 255, 255, 0.1)",
            cursor: "pointer",
            backgroundColor: "rgba(255, 255, 255, 0.06)",
            color: "#e2e8f0",
          }}
        >
          Wave Surge
        </button>

        <button
          type="button"
          onClick={() => setShowHud((prev) => !prev)}
          aria-pressed={showHud}
          style={{
            padding: "5px 8px",
            borderRadius: 8,
            fontSize: 11,
            fontWeight: 600,
            border: "1px solid rgba(255, 255, 255, 0.1)",
            cursor: "pointer",
            backgroundColor: showHud
              ? "rgba(99, 102, 241, 0.35)"
              : "rgba(255, 255, 255, 0.06)",
            color: showHud ? "#c7d2fe" : "#94a3b8",
          }}
        >
          HUD
        </button>
      </div>
    </div>
  );
}
