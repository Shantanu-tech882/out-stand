import Link from "next/link";
import { Check, Info, Zap } from "lucide-react";
import {
  CREDIT_PACKS,
  SUBSCRIPTION_ENTITLEMENTS,
  type SubscriptionTier,
} from "@smartstudy/shared/types/ai-models";
import { ScrollReveal } from "@/components/landing/scroll-reveal";
import { cn } from "@/lib/utils";

const TIER_ORDER: readonly SubscriptionTier[] = ["FREE", "PRO", "ULTRA"];

interface PricingSectionProps {
  paymentsEnabled: boolean;
  isAuthenticated: boolean;
}

export function PricingSection({
  paymentsEnabled,
  isAuthenticated,
}: PricingSectionProps) {
  return (
    <section
      id="pricing"
      className="scroll-mt-20 py-16 sm:py-24 border-t border-border/60"
    >
      <div className="mx-auto max-w-6xl safe-main-px">
        <ScrollReveal className="max-w-2xl">
          <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-cyan-400">
            Pricing
          </p>
          <h2 className="mt-2 text-[28px] sm:text-headline-lg font-bold tracking-tight text-foreground">
            Start free. Scale when exams ramp up.
          </h2>
          <p className="mt-3 text-body-md text-muted-foreground">
            Monthly AI credit allowances sourced directly from OUT-STAND plans,
            plus optional rollover credit packs that never expire.
          </p>
        </ScrollReveal>

        {!paymentsEnabled && (
          <ScrollReveal delayMs={40} className="mt-6">
            <div className="inline-flex items-start gap-2.5 rounded-xl border border-border bg-surface-1/80 px-4 py-3 text-[13px] text-muted-foreground">
              <Info className="w-4 h-4 text-cyan-400 mt-0.5 shrink-0" />
              <span>
                Paid checkout is temporarily paused. You can sign up and use all
                features included in the Free Starter plan right now.
              </span>
            </div>
          </ScrollReveal>
        )}

        {/* Monthly Plans */}
        <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {TIER_ORDER.map((tier, idx) => {
            const plan = SUBSCRIPTION_ENTITLEMENTS[tier];
            const isPopular = tier === "PRO";
            const href =
              tier === "FREE"
                ? isAuthenticated
                  ? "/dashboard"
                  : "/signup"
                : "/pricing";
            const ctaLabel =
              tier === "FREE"
                ? isAuthenticated
                  ? "Open Dashboard"
                  : "Start Free"
                : `View ${plan.name}`;

            return (
              <ScrollReveal
                key={tier}
                delayMs={idx * 60}
                className={tier === "ULTRA" ? "md:col-span-2 lg:col-span-1" : undefined}
              >
                <div
                  className={cn(
                    "relative h-full rounded-2xl border p-6 flex flex-col justify-between gap-6 transition-colors",
                    isPopular
                      ? "bg-surface-1 border-primary/60 shadow-lg shadow-primary/10"
                      : "bg-surface-1/75 border-border hover:border-border-hover"
                  )}
                >
                  {isPopular && (
                    <span className="absolute -top-3 left-6 px-2.5 py-0.5 rounded-full bg-primary text-primary-foreground text-[10px] font-bold uppercase tracking-wider">
                      Most Popular
                    </span>
                  )}

                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-[18px] font-semibold text-foreground">
                        {plan.name}
                      </h3>
                      <span className="text-[11px] font-mono text-cyan-300">
                        {plan.monthlyCredits.toLocaleString("en-US")} cr/mo
                      </span>
                    </div>

                    <p className="mt-2 text-body-sm text-muted-foreground min-h-[40px]">
                      {plan.description}
                    </p>

                    <div className="mt-5 flex items-baseline gap-1.5">
                      <span className="text-[36px] font-bold tracking-tight text-foreground tabular-nums">
                        ₹{plan.priceInr}
                      </span>
                      <span className="text-body-sm text-muted-foreground">
                        / month
                      </span>
                    </div>

                    <ul className="mt-6 space-y-2.5">
                      {plan.features.map((feat) => (
                        <li
                          key={feat}
                          className="flex items-start gap-2.5 text-[13px] text-foreground/90"
                        >
                          <Check className="w-4 h-4 text-cyan-400 mt-0.5 shrink-0" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Link
                    href={href}
                    className={cn(
                      "inline-flex items-center justify-center min-h-[44px] h-11 sm:h-10 px-4 rounded-lg text-body-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      isPopular
                        ? "bg-primary text-primary-foreground hover:bg-primary-hover"
                        : "border border-border bg-surface-0 text-foreground hover:bg-surface-2 hover:border-border-hover"
                    )}
                  >
                    {ctaLabel}
                  </Link>
                </div>
              </ScrollReveal>
            );
          })}
        </div>

        {/* Credit Packs Strip */}
        <ScrollReveal delayMs={100} className="mt-6">
          <div className="rounded-2xl border border-border bg-surface-1/70 p-5 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4 text-cyan-400 shrink-0" />
                <h3 className="text-[15px] font-semibold text-foreground">
                  Extra AI Credit Packs
                </h3>
                <span className="text-[12px] text-muted-foreground">
                  · Never expire
                </span>
              </div>
              <Link
                href="/pricing"
                className="text-[13px] font-medium text-cyan-400 hover:text-cyan-300 transition-colors"
              >
                Manage plans &amp; credits →
              </Link>
            </div>

            <div className="grid grid-cols-1 min-[360px]:grid-cols-2 lg:grid-cols-4 gap-3">
              {CREDIT_PACKS.map((pack) => (
                <div
                  key={pack.id}
                  className={cn(
                    "rounded-xl border px-3.5 py-3 flex items-center justify-between gap-2",
                    pack.popular
                      ? "bg-primary/10 border-primary/40"
                      : "bg-surface-0/80 border-border"
                  )}
                >
                  <div className="min-w-0">
                    <div className="text-[13px] font-semibold text-foreground tabular-nums">
                      +{pack.credits} cr
                    </div>
                    {pack.popular && (
                      <div className="text-[10px] font-semibold uppercase tracking-wide text-cyan-300">
                        Best Value
                      </div>
                    )}
                  </div>
                  <div className="text-[14px] font-bold text-foreground tabular-nums shrink-0">
                    ₹{pack.priceInr}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}
