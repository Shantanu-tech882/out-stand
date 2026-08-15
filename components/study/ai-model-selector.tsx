"use client";

import Link from "next/link";
import {
  DEFAULT_AI_MODELS,
  isTierAuthorized,
} from "@/lib/ai/model-registry.shared";
import type { AIModelDefinition, SubscriptionTier } from "@/lib/ai/model-registry.shared";
import { useUserData } from "@/components/providers/user-data-provider";

interface AIModelSelectorProps {
  selectedModelId: string;
  onModelChange: (modelId: string) => void;
  className?: string;
}

export function AIModelSelector({
  selectedModelId,
  onModelChange,
  className = "",
}: AIModelSelectorProps) {
  const { models: availableModels, subscription, isLoading } = useUserData();

  const models = availableModels.length > 0 ? availableModels : DEFAULT_AI_MODELS;
  const selectedModel = models.find((m) => m.id === selectedModelId) || models[0];

  const creditsRemaining = subscription?.creditsRemaining;
  const userTier = subscription?.isAdmin ? "ADMIN" : subscription?.tier || "FREE";

  return (
    <div className={`space-y-1.5 ${className}`}>
      <div className="flex justify-between items-center text-label-sm">
        <label className="text-muted-foreground font-semibold flex items-center gap-1.5">
          <span className="material-symbols-outlined text-primary text-sm">auto_awesome</span>
          <span>AI Model Engine</span>
        </label>
        <span className="text-[10px] text-primary font-bold uppercase">
          {selectedModel.creditCost} {selectedModel.creditCost === 1 ? "Credit" : "Credits"} • {selectedModel.requiredTier}
        </span>
      </div>

      <select
        value={selectedModelId}
        onChange={(e) => onModelChange(e.target.value)}
        className="w-full bg-background border border-border rounded-lg px-3 py-2 text-body-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary font-medium"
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
          return (
            <option key={m.id} value={m.id} disabled={!m.available || !isAuth}>
              {!isAuth ? "🔒 " : "• "}
              {m.displayName} ({m.creditCost} cr) — {m.requiredTier}
            </option>
          );
        })}
      </select>

      {/* Subtle Balance & Upgrade helper */}
      <div className="flex justify-between items-center text-[11px] text-muted-foreground px-0.5">
        {isLoading || creditsRemaining === undefined ? (
          <span className="text-muted-foreground">Loading balance...</span>
        ) : (
          <span>
            Balance:{" "}
            <strong className="text-foreground">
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
    </div>
  );
}
