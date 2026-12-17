"use client";

import { useEffect } from "react";
import { AquariumErrorShell } from "@/components/errors/aquarium-error-shell";

export default function AppRouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[AppRouteError] Caught app section error:", error?.digest || "unknown");
  }, [error]);

  return (
    <AquariumErrorShell
      badge="UNEXPECTED ERROR"
      badgeTone="rose"
      title="Something went wrong."
      description="There was an unexpected issue loading this study view. Your progress and saved content remain safe."
      digest={error?.digest}
      actions={[
        {
          label: "Try Again",
          onClick: () => reset(),
          variant: "primary",
        },
        {
          label: "Back to Dashboard",
          href: "/dashboard",
          variant: "secondary",
        },
      ]}
    />
  );
}
