import { redirect } from "next/navigation";
import Link from "next/link";
import { getAuthenticatedUser } from "@/lib/firebase/auth-helper";
import { prisma } from "@/lib/prisma";
import { getUserSubscription } from "@/lib/ai/subscription-engine";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default async function AIUsagePage() {
  const { user } = await getAuthenticatedUser();

  if (!user) {
    redirect("/login");
  }

  const [subscription, logs, featureGroup, modelGroup] = await Promise.all([
    getUserSubscription(user.id, user.email || null, { isEmailVerified: user.emailVerified }),
    prisma.aIUsageLog.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    prisma.aIUsageLog.groupBy({
      by: ["feature"],
      where: { userId: user.id, status: "SUCCESS" },
      _sum: { creditsUsed: true },
      _count: { id: true },
    }),
    prisma.aIUsageLog.groupBy({
      by: ["modelId"],
      where: { userId: user.id, status: "SUCCESS" },
      _sum: { creditsUsed: true },
      _count: { id: true },
    }),
  ]);

  const totalCreditsUsed = logs
    .filter((l) => l.status === "SUCCESS")
    .reduce((acc, l) => acc + l.creditsUsed, 0);

  const featureLabels: Record<string, string> = {
    TUTOR: "AI Study Tutor",
    PLAN: "Study Plan Generator",
    SUMMARY: "Note Summarizer",
    QUIZ: "Quiz Generator",
    FLASHCARD: "Flashcard Generator",
  };

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      <PageHeader
        title="AI Credit Usage Analytics"
        description="Transparent breakdown of your AI token consumption by model, feature, and interaction history."
      >
        <Link href="/billing">
          <Button variant="secondary" size="sm" className="gap-1.5">
            <span className="material-symbols-outlined text-sm">account_balance_wallet</span>
            Billing & Invoices
          </Button>
        </Link>
      </PageHeader>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        <Card className="p-5 bg-card border-border">
          <span className="text-label-sm text-muted-foreground uppercase font-bold tracking-wider block mb-1">
            Credits Remaining
          </span>
          <div className="flex items-baseline gap-2">
            <span className="text-display font-bold text-primary">
              {subscription.creditsRemaining}
            </span>
            <span className="text-body-sm text-muted-foreground">
              / {subscription.monthlyCredits + subscription.extraCredits}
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
          <div className="text-display font-bold text-foreground">
            {totalCreditsUsed}
          </div>
          <span className="text-xs text-muted-foreground mt-2 block">
            Across {logs.length} logged AI interactions
          </span>
        </Card>

        <Card className="p-5 bg-card border-border">
          <span className="text-label-sm text-muted-foreground uppercase font-bold tracking-wider block mb-1">
            Persistent Extra Credits
          </span>
          <div className="text-display font-bold text-foreground">
            +{subscription.extraCredits}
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
          {featureGroup.length === 0 ? (
            <p className="text-body-sm text-muted-foreground py-4 text-center">
              No feature usage recorded yet.
            </p>
          ) : (
            <div className="space-y-3">
              {featureGroup.map((fg) => {
                const credits = fg._sum.creditsUsed || 0;
                const pct = totalCreditsUsed > 0 ? Math.round((credits / totalCreditsUsed) * 100) : 0;
                return (
                  <div key={fg.feature} className="space-y-1">
                    <div className="flex justify-between text-body-sm">
                      <span className="font-semibold text-foreground">
                        {featureLabels[fg.feature] || fg.feature}
                      </span>
                      <span className="text-muted-foreground">
                        {credits} credits ({fg._count.id} requests)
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

        {/* Usage by AI Model */}
        <Card className="p-6 bg-card border-border space-y-4">
          <h3 className="text-label-md font-bold text-foreground border-b border-border pb-3">
            Usage by AI Model
          </h3>
          {modelGroup.length === 0 ? (
            <p className="text-body-sm text-muted-foreground py-4 text-center">
              No model usage recorded yet.
            </p>
          ) : (
            <div className="space-y-3">
              {modelGroup.map((mg) => {
                const credits = mg._sum.creditsUsed || 0;
                const pct = totalCreditsUsed > 0 ? Math.round((credits / totalCreditsUsed) * 100) : 0;
                return (
                  <div key={mg.modelId} className="space-y-1">
                    <div className="flex justify-between text-body-sm">
                      <span className="font-mono text-xs font-semibold text-foreground">
                        {mg.modelId}
                      </span>
                      <span className="text-muted-foreground">
                        {credits} credits ({mg._count.id} calls)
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

      {/* Detailed Interaction Log */}
      <Card className="p-6 bg-card border-border">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-label-lg font-bold text-foreground">Recent AI Activity Log</h3>
          <span className="text-xs text-muted-foreground">Latest 50 events</span>
        </div>

        {logs.length === 0 ? (
          <div className="py-8 text-center text-body-sm text-muted-foreground">
            No activity recorded yet. Use the AI Tutor, Flashcards, or Quizzes to see live events.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-body-sm">
              <thead>
                <tr className="border-b border-border text-muted-foreground text-label-sm">
                  <th className="pb-3 font-semibold">Timestamp</th>
                  <th className="pb-3 font-semibold">Feature</th>
                  <th className="pb-3 font-semibold">Model</th>
                  <th className="pb-3 font-semibold">Credits</th>
                  <th className="pb-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {logs.map((log) => (
                  <tr key={log.id} className="text-foreground">
                    <td suppressHydrationWarning className="py-2.5 text-xs text-muted-foreground">
                      {new Date(log.createdAt).toLocaleDateString()} {new Date(log.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </td>
                    <td className="py-2.5 font-medium">
                      {featureLabels[log.feature] || log.feature}
                    </td>
                    <td className="py-2.5 text-xs font-mono text-muted-foreground">
                      {log.modelId}
                    </td>
                    <td className="py-2.5 font-bold">
                      {log.creditsUsed > 0 ? `-${log.creditsUsed}` : "0"}
                    </td>
                    <td className="py-2.5">
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase ${
                          log.status === "SUCCESS"
                            ? "bg-success/10 text-success"
                            : log.status === "INSUFFICIENT_CREDITS"
                            ? "bg-warning/10 text-warning"
                            : "bg-destructive/10 text-destructive"
                        }`}
                      >
                        {log.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
