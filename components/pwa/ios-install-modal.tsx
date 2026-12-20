"use client";

import { useEffect } from "react";
import { AppIcon } from "@/components/ui/app-icon";

interface IosInstallModalProps {
  open: boolean;
  onClose: () => void;
}

export function IosInstallModal({ open, onClose }: IosInstallModalProps) {
  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-4 pb-[max(1rem,env(safe-area-inset-bottom,0px))]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="ios-install-guide-title"
    >
      <div
        className="w-full max-w-sm max-h-[90dvh] overflow-y-auto rounded-2xl border border-border bg-card text-foreground shadow-2xl p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="min-w-0">
            <h2
              id="ios-install-guide-title"
              className="text-base font-semibold text-foreground"
            >
              Add OUT-STAND to Home Screen
            </h2>
            <p className="text-xs text-muted-foreground mt-1">
              Install for full-screen access from your iPhone or iPad.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close install instructions"
            className="min-w-[44px] min-h-[44px] -mt-2 -mr-2 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-accent transition-colors shrink-0"
          >
            <AppIcon name="close" className="text-[20px]" />
          </button>
        </div>

        <ol className="space-y-3 text-sm text-foreground">
          <li className="flex items-start gap-3 rounded-xl border border-border/80 bg-background/60 p-3">
            <span className="w-6 h-6 rounded-full bg-primary/15 text-primary text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
              1
            </span>
            <div className="min-w-0 flex-1 leading-relaxed">
              Tap the{" "}
              <span className="inline-flex items-center gap-1 font-semibold text-foreground">
                Share
                <svg
                  viewBox="0 0 24 24"
                  width="15"
                  height="15"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="inline-block text-primary -mt-0.5"
                  aria-hidden="true"
                >
                  <path d="M12 3v12" />
                  <path d="m8 7 4-4 4 4" />
                  <path d="M6 12v7a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-7" />
                </svg>
              </span>{" "}
              icon in your browser toolbar.
            </div>
          </li>

          <li className="flex items-start gap-3 rounded-xl border border-border/80 bg-background/60 p-3">
            <span className="w-6 h-6 rounded-full bg-primary/15 text-primary text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
              2
            </span>
            <div className="min-w-0 flex-1 leading-relaxed">
              Scroll down and tap{" "}
              <span className="font-semibold text-foreground">
                Add to Home Screen
              </span>
              , then <span className="font-semibold text-foreground">Add</span>.
            </div>
          </li>
        </ol>

        <p className="text-xs text-muted-foreground mt-4 leading-relaxed">
          Safari works best on older iOS versions.
        </p>

        <button
          type="button"
          onClick={onClose}
          className="mt-4 w-full min-h-[44px] rounded-xl bg-primary/15 hover:bg-primary/25 border border-primary/30 text-primary text-sm font-semibold transition-colors"
        >
          Got it
        </button>
      </div>
    </div>
  );
}
