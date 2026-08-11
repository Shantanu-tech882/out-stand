"use client";

import { useEffect } from "react";

export default function AppRouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Log app section errors silently
  }, [error]);

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center p-6">
      <div className="w-12 h-12 rounded-xl bg-destructive/10 text-destructive flex items-center justify-center mb-4 border border-destructive/20">
        <span className="material-symbols-outlined text-[24px]">error</span>
      </div>
      <h2 className="text-xl font-bold text-foreground mb-2">
        Unable to load this section
      </h2>
      <p className="text-muted-foreground max-w-sm mb-6 text-label-sm">
        There was a temporary problem loading your data. Please try refreshing this view.
      </p>
      <button
        onClick={() => reset()}
        className="px-5 py-2 bg-primary text-primary-foreground font-semibold rounded-lg hover:bg-primary/90 transition-colors inline-flex items-center gap-2 text-label-md"
      >
        <span className="material-symbols-outlined text-[18px]">refresh</span>
        Retry View
      </button>
    </div>
  );
}
