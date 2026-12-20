"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  DEFAULT_AI_MODELS,
  isTierAuthorized,
  resolveCanonicalModelId,
  type AIModelDefinition,
  type SubscriptionTier,
} from "@smartstudy/shared";
import { useUserData } from "@/components/providers/user-data-provider";

interface AIModelSelectorProps {
  selectedModelId: string;
  onModelChange: (modelId: string) => void;
  className?: string;
  label?: string;
  showBalance?: boolean;
  compact?: boolean;
}

const TIER_BADGE_LABELS: Record<SubscriptionTier, string> = {
  FREE: "Free",
  PRO: "Pro",
  ULTRA: "Ultra",
};

export function AIModelSelector({
  selectedModelId,
  onModelChange,
  className = "",
  label = "AI Model",
  showBalance = true,
  compact = false,
}: AIModelSelectorProps) {
  const { models: availableModels, subscription, isLoading } = useUserData();
  const [isOpen, setIsOpen] = useState(false);
  const [lockedPromptModel, setLockedPromptModel] = useState<AIModelDefinition | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const models = availableModels.length > 0 ? availableModels : DEFAULT_AI_MODELS;
  const canonicalSelectedId = resolveCanonicalModelId(selectedModelId);
  const selectedModel =
    models.find((m) => m.id === canonicalSelectedId) || models[0] || DEFAULT_AI_MODELS[0];

  const creditsRemaining = subscription?.creditsRemaining;
  const userTier = subscription?.isAdmin ? "ADMIN" : subscription?.tier || "FREE";

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const handleSelectModel = (model: AIModelDefinition, isAuth: boolean) => {
    setIsOpen(false);
    if (!isAuth) {
      setLockedPromptModel(model);
      return;
    }
    setLockedPromptModel(null);
    onModelChange(model.id);
  };

  return (
    <div ref={containerRef} className={`space-y-1.5 relative ${className}`}>
      <div className="flex justify-between items-center text-label-sm">
        <label className="text-muted-foreground font-semibold flex items-center gap-1.5">
          <span className="material-symbols-outlined text-primary text-sm">auto_awesome</span>
          <span>{label}</span>
        </label>
      </div>

      {/* Custom Dropdown Trigger */}
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        className={`w-full bg-background border border-border rounded-lg px-3 ${
          compact ? "py-1.5 text-label-sm font-semibold" : "py-2 text-body-sm font-medium"
        } text-foreground focus:outline-none focus:ring-1 focus:ring-primary flex items-center justify-between gap-2 hover:border-primary/50 transition-colors`}
      >
        <span className="truncate">{selectedModel.displayName}</span>
        <span className="material-symbols-outlined text-base text-muted-foreground shrink-0">
          {isOpen ? "expand_less" : "expand_more"}
        </span>
      </button>

      {/* Dropdown Listbox */}
      {isOpen && (
        <div
          role="listbox"
          aria-label={label}
          className="absolute left-0 right-0 z-50 mt-1 bg-card border border-border rounded-lg shadow-xl py-1 overflow-hidden"
        >
          {models.map((m) => {
            const isAuth =
              typeof m.isAuthorized === "boolean"
                ? m.isAuthorized
                : isTierAuthorized(
                    (subscription?.tier || "FREE") as SubscriptionTier,
                    m.requiredTier,
                    subscription?.isAdmin
                  );
            const isSelected = m.id === selectedModel.id;

            return (
              <button
                key={m.id}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => handleSelectModel(m, isAuth)}
                className={`w-full text-left px-3 py-2 text-body-sm flex items-center justify-between gap-2 transition-colors ${
                  isSelected
                    ? "bg-primary/10 text-primary font-semibold"
                    : isAuth
                    ? "text-foreground hover:bg-surface-1"
                    : "text-muted-foreground hover:bg-surface-1/70"
                }`}
              >
                <span className="flex items-center gap-2 truncate">
                  <span>{m.displayName}</span>
                </span>

                {!isAuth ? (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-surface-2 border border-border text-muted-foreground shrink-0">
                    <span className="material-symbols-outlined text-[12px]">lock</span>
                    <span>{TIER_BADGE_LABELS[m.requiredTier]}</span>
                  </span>
                ) : isSelected ? (
                  <span className="material-symbols-outlined text-sm text-primary shrink-0">
                    check
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      )}

      {/* Upgrade prompt when a locked model is clicked */}
      {lockedPromptModel && (
        <div className="p-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 text-xs flex flex-wrap items-center justify-between gap-2">
          <span className="text-foreground min-w-0">
            <strong>{lockedPromptModel.displayName}</strong> requires the{" "}
            {TIER_BADGE_LABELS[lockedPromptModel.requiredTier]} plan.
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/pricing"
              className="px-2.5 py-1 rounded bg-primary text-primary-foreground font-bold hover:opacity-90 transition-opacity"
            >
              Upgrade
            </Link>
            <button
              type="button"
              onClick={() => setLockedPromptModel(null)}
              className="text-muted-foreground hover:text-foreground"
              aria-label="Dismiss upgrade prompt"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Subtle Balance & Tier helper */}
      {showBalance && (
        <div className="flex justify-between items-center text-[11px] text-muted-foreground px-0.5">
          {isLoading || creditsRemaining === undefined ? (
            <span className="text-muted-foreground">Loading balance...</span>
          ) : (
            <span>
              Balance:{" "}
              <strong suppressHydrationWarning className="text-foreground">
                {subscription?.isAdmin ? "Unlimited" : `${creditsRemaining.toLocaleString()} credits`}
              </strong>
            </span>
          )}

          {!isLoading && creditsRemaining !== undefined && (
            creditsRemaining < selectedModel.creditCost ? (
              <Link href="/pricing" className="text-destructive font-bold hover:underline">
                Low credits • Top up
              </Link>
            ) : (
              <span className="text-muted-foreground uppercase text-[10px] font-bold tracking-wider">
                {userTier} tier
              </span>
            )
          )}
        </div>
      )}
    </div>
  );
}
