"use client";

import { usePwa } from "@/components/providers/pwa-provider";
import { AppIcon } from "@/components/ui/app-icon";

export function InstallAppButton({ className = "" }: { className?: string }) {
  const { isInstallable, isStandalone, installApp } = usePwa();

  if (!isInstallable || isStandalone) {
    return null;
  }

  return (
    <button
      type="button"
      onClick={installApp}
      className={`inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-full border border-indigo-400/40 bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-100 text-label-sm font-semibold backdrop-blur-md transition-colors shadow-sm ${className}`}
    >
      <AppIcon name="download" className="text-[18px]" />
      <span>Install OUT-STAND App</span>
    </button>
  );
}
