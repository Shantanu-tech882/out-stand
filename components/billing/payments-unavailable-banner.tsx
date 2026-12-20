"use client";

import { Card } from "@/components/ui/card";
import { AppIcon } from "@/components/ui/app-icon";

export function PaymentsUnavailableBanner() {
  return (
    <Card
      role="status"
      className="p-4 bg-[#0d1117] border border-amber-500/30 flex items-start gap-3"
    >
      <AppIcon name="info" className="text-amber-400 text-xl shrink-0 mt-0.5" />
      <div className="space-y-1">
        <h3 className="text-body-sm font-bold text-slate-100">
          Payments Temporarily Unavailable
        </h3>
        <p className="text-xs text-slate-400 leading-relaxed">
          Paid subscriptions and credit pack purchases are temporarily unavailable. You can continue using all AI Study Tutor, Study Planner, Notes, Quizzes, and Flashcards features under the Free plan.
        </p>
      </div>
    </Card>
  );
}
