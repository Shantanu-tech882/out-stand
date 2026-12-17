"use client";

import { useEffect, useRef } from "react";

/**
 * Full-viewport ambient motion background shared across all auth routes.
 * Scales 112% anchored at top-left inside an overflow-hidden fixed wrapper so
 * the baked-in bottom-right corner watermark stays cropped out across desktop
 * (16:9), ultrawide, and mobile portrait aspect ratios without scrollbars.
 */
export function AuthBackground() {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (video) {
      video.defaultMuted = true;
      video.muted = true;
      video.play().catch(() => {});
    }
  }, []);

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 -z-10 overflow-hidden pointer-events-none bg-black"
    >
      <video
        ref={videoRef}
        src="/videos/auth-motion-bg.mp4"
        autoPlay
        loop
        muted
        playsInline
        preload="auto"
        className="w-full h-full object-cover scale-[1.12] origin-top-left"
      />

      {/* Full-viewport dark gradient scrim for crisp foreground typography */}
      <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-black/40 to-black/65 pointer-events-none" />
    </div>
  );
}

