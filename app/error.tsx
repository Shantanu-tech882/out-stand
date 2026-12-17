"use client";

import { useEffect } from "react";
import { AquariumErrorShell } from "@/components/errors/aquarium-error-shell";

export default function RouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[RouteError] Caught route error:", error?.digest || "unknown");
  }, [error]);

  return (
    <AquariumErrorShell
      badge="UNEXPECTED ERROR"
      badgeTone="rose"
      title="Something went wrong."
      description="An unexpected error occurred while loading this page. Your study progress and account data remain safe."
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
