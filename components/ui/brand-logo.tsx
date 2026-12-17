import { useId } from "react";
import { cn } from "@/lib/utils";

const PRIMARY_BRAIN_PATHS = [
  // Central longitudinal fissure
  "M 50 15 L 50 82",
  // Left hemisphere outer contour
  "M 50 15 C 46 9 35 9 30 15 C 23 16 19 22 21 28 C 13 30 11 38 14 44 C 9 49 10 57 15 61 C 12 68 17 77 25 80 C 29 89 44 90 50 82",
  // Right hemisphere outer contour
  "M 50 15 C 54 9 65 9 70 15 C 77 16 81 22 79 28 C 87 30 89 38 86 44 C 91 49 90 57 85 61 C 88 68 83 77 75 80 C 71 89 56 90 50 82",
] as const;

const INTERNAL_SULCI_PATHS = [
  // Top-left & top-right hooks
  "M 31 16 C 34 20 37 22 40 22",
  "M 69 16 C 66 20 63 22 60 22",
  // Spine upper twigs
  "M 50 32 C 47 29 44 29 42 29",
  "M 50 37 C 53 34 56 34 58 34",
  // Upper sulci
  "M 22 29 C 29 30 35 34 36 39",
  "M 78 29 C 71 30 65 34 64 39",
  // Mid-left bowl & spur
  "M 22 41 C 23 51 33 55 41 48",
  "M 33 52 C 31 56 26 59 22 59",
  // Mid-right bowl & spur
  "M 78 41 C 77 51 67 55 59 48",
  "M 67 52 C 69 56 74 59 78 59",
  // Lower-left Y-fold arc & branch
  "M 40 62 C 33 65 29 70 28 73",
  "M 31 70 C 35 72 38 75 39 79",
  // Lower-right Y-fold arc & branch
  "M 60 62 C 67 65 71 70 72 73",
  "M 69 70 C 65 72 62 75 61 79",
  // Spine lower-right twig
  "M 50 75 C 53 71 56 69 58 69",
] as const;

export interface BrandLogoProps {
  size?: number;
  variant?: "boxed" | "bare";
  boxed?: boolean;
  animated?: boolean;
  glow?: boolean;
  className?: string;
  boxClassName?: string;
}

export function BrandLogo({
  size = 32,
  variant,
  boxed = false,
  animated = false,
  glow = false,
  className,
  boxClassName,
}: BrandLogoProps) {
  const rawId = useId();
  const gradientId = `outstand-grad-${rawId.replace(/:/g, "")}`;
  const isBoxed = variant ? variant === "boxed" : boxed;

  const stopColors = isBoxed
    ? { start: "#4338ca", mid: "#4f46e5", end: "#2563eb" }
    : { start: "#6366f1", mid: "#818cf8", end: "#60a5fa" };

  const svgElement = (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      fill="none"
      aria-hidden="true"
      className={cn("shrink-0", className)}
      style={
        glow && !isBoxed
          ? { filter: "drop-shadow(0 0 14px rgba(99,102,241,0.45))" }
          : undefined
      }
    >
      <defs>
        {/* userSpaceOnUse avoids zero-width objectBoundingBox collapse on the vertical central fissure */}
        <linearGradient
          id={gradientId}
          gradientUnits="userSpaceOnUse"
          x1="10"
          y1="10"
          x2="90"
          y2="90"
        >
          <stop offset="0%" stopColor={stopColors.start} />
          <stop offset="55%" stopColor={stopColors.mid} />
          <stop offset="100%" stopColor={stopColors.end} />
        </linearGradient>
      </defs>

      {PRIMARY_BRAIN_PATHS.map((d, idx) => (
        <path
          key={`primary-${idx}`}
          d={d}
          fill="none"
          stroke={`url(#${gradientId})`}
          strokeWidth={5}
          strokeLinecap="round"
          strokeLinejoin="round"
          pathLength={animated ? 100 : undefined}
          className={animated ? "outstand-brain-outer" : undefined}
        />
      ))}

      {INTERNAL_SULCI_PATHS.map((d, idx) => (
        <path
          key={`sulcus-${idx}`}
          d={d}
          fill="none"
          stroke={`url(#${gradientId})`}
          strokeWidth={5}
          strokeLinecap="round"
          strokeLinejoin="round"
          pathLength={animated ? 100 : undefined}
          className={animated ? "outstand-brain-sulcus" : undefined}
        />
      ))}
    </svg>
  );

  if (!isBoxed) {
    return svgElement;
  }

  return (
    <span
      className={cn(
        "inline-flex items-center justify-center shrink-0 bg-white rounded-xl p-1.5 shadow-sm ring-1 ring-white/10",
        boxClassName
      )}
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "#ffffff",
        borderRadius: 12,
        padding: 6,
        flexShrink: 0,
      }}
    >
      {svgElement}
    </span>
  );
}
