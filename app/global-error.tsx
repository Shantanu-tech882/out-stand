"use client";

import { useEffect } from "react";
import { AquariumErrorShell } from "@/components/errors/aquarium-error-shell";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(
      "[GlobalError] Application boundary caught an unexpected failure:",
      error?.digest || "unknown"
    );
  }, [error]);

  return (
    <html lang="en" className="dark">
      <body
        style={{
          margin: 0,
          backgroundColor: "#0d1117",
          color: "#f8fafc",
          minHeight: "100vh",
          fontFamily:
            "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
        }}
      >
        <AquariumErrorShell
          badge="SYSTEM ERROR"
          badgeTone="rose"
          title="Something went wrong."
          description="A critical error interrupted this session. Your study progress and account data remain safe."
          digest={error?.digest}
          actions={[
            {
              label: "Try Again",
              onClick: () => reset(),
              variant: "primary",
            },
            {
              label: "Reload OUT-STAND",
              href: "/dashboard",
              variant: "secondary",
            },
          ]}
        />
      </body>
    </html>
  );
}
