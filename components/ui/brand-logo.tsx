import { useId } from "react";
import { cn } from "@/lib/utils";

const BROKEN_O_PATH = "M 380 231 A 128 128 0 1 1 282 133";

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
  const rawId = useId().replace(/:/g, "");
  const bgGradientId = `outstand-bg-${rawId}`;
  const barGradientId = `outstand-bar-${rawId}`;
  const glowFilterId = `outstand-glow-${rawId}`;

  const isBoxed = variant ? variant === "boxed" : boxed;
  const tileSize = isBoxed ? size + 12 : size;
  const showGlow = tileSize > 32 && (glow || isBoxed || tileSize >= 48);

  const svgElement = (
    <svg
      viewBox={isBoxed ? "0 0 512 512" : "64 64 384 384"}
      width={tileSize}
      height={tileSize}
      fill="none"
      aria-hidden="true"
      className={cn("block shrink-0", className)}
    >
      <defs>
        {isBoxed && (
          <radialGradient id={bgGradientId} cx="50%" cy="46%" r="68%">
            <stop offset="0%" stopColor="#161B2A" />
            <stop offset="100%" stopColor="#0B0D12" />
          </radialGradient>
        )}
        <linearGradient
          id={barGradientId}
          gradientUnits="userSpaceOnUse"
          x1="255"
          y1="258"
          x2="385"
          y2="128"
        >
          <stop offset="0%" stopColor="#4F6BFF" />
          <stop offset="50%" stopColor="#3898FF" />
          <stop offset="100%" stopColor="#22D3EE" />
        </linearGradient>
        {showGlow && (
          <filter
            id={glowFilterId}
            x="-40%"
            y="-40%"
            width="180%"
            height="180%"
          >
            <feGaussianBlur stdDeviation="14" />
          </filter>
        )}
      </defs>

      {isBoxed && (
        <rect x="0" y="0" width="512" height="512" fill={`url(#${bgGradientId})`} />
      )}

      <path
        d={BROKEN_O_PATH}
        fill="none"
        stroke="#FFFFFF"
        strokeWidth={44}
        strokeLinecap="round"
        pathLength={animated ? 100 : undefined}
        className={animated ? "outstand-mark-ring" : undefined}
      />

      {showGlow && (
        <line
          x1="255"
          y1="258"
          x2="385"
          y2="128"
          stroke={`url(#${barGradientId})`}
          strokeWidth={44}
          strokeLinecap="round"
          opacity={0.45}
          filter={`url(#${glowFilterId})`}
          pathLength={animated ? 100 : undefined}
          className={animated ? "outstand-mark-bar" : undefined}
        />
      )}

      <line
        x1="255"
        y1="258"
        x2="385"
        y2="128"
        stroke={`url(#${barGradientId})`}
        strokeWidth={44}
        strokeLinecap="round"
        pathLength={animated ? 100 : undefined}
        className={animated ? "outstand-mark-bar" : undefined}
      />
    </svg>
  );

  if (!isBoxed) {
    return svgElement;
  }

  return (
    <span
      className={cn(
        "inline-flex items-center justify-center shrink-0 overflow-hidden rounded-xl ring-1 ring-white/[0.08] shadow-sm bg-[#0B0D12]",
        boxClassName
      )}
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        width: tileSize,
        height: tileSize,
        padding: 0,
        borderRadius: boxClassName?.includes("rounded-2xl") ? 16 : 12,
        border: "1px solid rgba(255, 255, 255, 0.08)",
        backgroundColor: "#0B0D12",
        overflow: "hidden",
        flexShrink: 0,
      }}
    >
      {svgElement}
    </span>
  );
}
