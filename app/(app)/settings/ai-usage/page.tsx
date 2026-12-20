import { redirect } from "next/navigation";
import Link from "next/link";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import { getUserSubscription } from "@/lib/ai/subscription-engine";
import {
  formatCallCount,
  formatCreditCount,
  formatRequestCount,
  getUserUsageAnalytics,
} from "@/lib/ai/usage-analytics";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { AppIcon } from "@/components/ui/app-icon";

export default async function AIUsagePage() {
  const { user } = await getAuthenticatedUser();

  if (!user) {
    redirect("/login");
  }

  const [subscription, usageAnalytics] = await Promise.all([
    getUserSubscription(user.id, user.email || null, {
      isEmailVerified: user.emailVerified,
    }),
    getUserUsageAnalytics(user.id),
  ]);

  const { totalCreditsConsumed, totalRequests, featureStats, modelStats } =
    usageAnalytics;

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      <PageHeader
        title="AI Credit Usage Analytics"
        description="Clean breakdown of your AI credit usage by model tier and feature."
      >
        <Link href="/billing">
          <Button variant="secondary" size="sm" className="gap-1.5">
            <AppIcon name="account_balance_wallet" className="text-sm" />
            Billing & Invoices
          </Button>
        </Link>
      </PageHeader>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="p-5 bg-card border-border">
          <span className="text-label-sm text-muted-foreground uppercase font-bold tracking-wider block mb-1">
            Credits Remaining
          </span>
          <div className="flex flex-wrap items-baseline gap-2">
            <span className="text-3xl sm:text-display font-bold text-primary">
              {subscription.creditsRemaining.toLocaleString()}
            </span>
            <span className="text-body-sm text-muted-foreground">
              / {(subscription.monthlyCredits + subscription.extraCredits).toLocaleString()}
            </span>
          </div>
          <span className="text-[10px] bg-primary/10 text-primary px-2 py-0.5 rounded font-bold uppercase mt-2 inline-block">
            {subscription.tier} Tier
          </span>
        </Card>

        <Card className="p-5 bg-card border-border">
          <span className="text-label-sm text-muted-foreground uppercase font-bold tracking-wider block mb-1">
            Total Credits Consumed
          </span>
          <div className="text-3xl sm:text-display font-bold text-foreground">
            {totalCreditsConsumed.toLocaleString()}
          </div>
          <span className="text-xs text-muted-foreground mt-2 block">
            {totalRequests > 0
              ? `Across ${formatRequestCount(totalRequests)}`
              : "No AI requests recorded yet"}
          </span>
        </Card>

        <Card className="p-5 bg-card border-border">
          <span className="text-label-sm text-muted-foreground uppercase font-bold tracking-wider block mb-1">
            Persistent Extra Credits
          </span>
          <div className="text-3xl sm:text-display font-bold text-foreground">
            +{subscription.extraCredits.toLocaleString()}
          </div>
          <span className="text-xs text-muted-foreground mt-2 block">
            Retained across monthly billing resets
          </span>
        </Card>
      </div>

      {/* Breakdown Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Usage by Feature */}
        <Card className="p-6 bg-card border-border space-y-4">
          <h3 className="text-label-md font-bold text-foreground border-b border-border pb-3">
            Usage by AI Feature
          </h3>
          {featureStats.length === 0 ? (
            <div className="py-6 text-center space-y-1">
              <p className="text-body-sm font-medium text-foreground">
                No feature usage recorded yet
              </p>
              <p className="text-xs text-muted-foreground">
                Use AI Tutor, Notes, Quizzes, Flashcards, or Study Plan to see your breakdown.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {featureStats.map((fg) => {
                const pct =
                  totalCreditsConsumed > 0
                    ? Math.round((fg.creditsUsed / totalCreditsConsumed) * 100)
                    : 0;
                return (
                  <div key={fg.feature} className="space-y-1">
                    <div className="flex justify-between text-body-sm gap-2">
                      <span className="font-semibold text-foreground">
                        {fg.label}
                      </span>
                      <span className="text-muted-foreground shrink-0">
                        {formatCreditCount(fg.creditsUsed)} ({formatRequestCount(fg.requestsCount)})
                      </span>
                    </div>
                    <div className="w-full bg-surface-1 h-2 rounded-full overflow-hidden border border-border/40">
                      <div
                        className="bg-primary h-full rounded-full transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        {/* Usage by AI Model Tier */}
        <Card className="p-6 bg-card border-border space-y-4">
          <h3 className="text-label-md font-bold text-foreground border-b border-border pb-3">
            Usage by AI Model
          </h3>
          {modelStats.length === 0 ? (
            <div className="py-6 text-center space-y-1">
              <p className="text-body-sm font-medium text-foreground">
                No model usage recorded yet
              </p>
              <p className="text-xs text-muted-foreground">
                Your usage across Fast, Advance, and Thinking tiers will appear here.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {modelStats.map((mg) => {
                const pct =
                  totalCreditsConsumed > 0
                    ? Math.round((mg.creditsUsed / totalCreditsConsumed) * 100)
                    : 0;
                return (
                  <div key={mg.modelId} className="space-y-1">
                    <div className="flex justify-between text-body-sm gap-2">
                      <span className="font-semibold text-foreground">
                        {mg.displayName}
                      </span>
                      <span className="text-muted-foreground shrink-0">
                        {formatCreditCount(mg.creditsUsed)} ({formatCallCount(mg.requestsCount)})
                      </span>
                    </div>
                    <div className="w-full bg-surface-1 h-2 rounded-full overflow-hidden border border-border/40">
                      <div
                        className="bg-primary h-full rounded-full transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
