import { ShieldCheck, Star } from "lucide-react";
import { ScrollReveal } from "@/components/landing/scroll-reveal";
import type { PublicRatingSummary } from "@/lib/ratings/validation";
import { cn } from "@/lib/utils";

const STAR_VALUES = [1, 2, 3, 4, 5] as const;

interface CommunityRatingSectionProps {
  ratingSummary: PublicRatingSummary | null;
}

export function CommunityRatingSection({
  ratingSummary,
}: CommunityRatingSectionProps) {
  // Strictly hide on `/` until at least 5 verified accounts have rated OUT-STAND.
  if (
    !ratingSummary ||
    !ratingSummary.meetsThreshold ||
    ratingSummary.averageRating === null ||
    !ratingSummary.distribution
  ) {
    return null;
  }

  const { averageRating, totalRatings, distribution } = ratingSummary;

  return (
    <section
      aria-label="Verified Student Ratings"
      className="py-14 sm:py-20 border-t border-border/60"
    >
      <div className="mx-auto max-w-6xl safe-main-px">
        <ScrollReveal>
          <div className="rounded-2xl border border-border bg-surface-1/85 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center gap-8 lg:gap-12">
            {/* Summary Column */}
            <div className="lg:w-[320px] shrink-0 space-y-3">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-cyan-500/30 bg-cyan-500/10 text-[11px] font-semibold text-cyan-300">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>Verified accounts · Updated every 24 hours</span>
              </div>

              <h2 className="text-[24px] sm:text-[28px] font-bold tracking-tight text-foreground">
                Verified Student Ratings
              </h2>

              <div className="flex items-center gap-3 pt-1">
                <span className="text-[44px] leading-none font-bold tracking-tight text-foreground tabular-nums">
                  {averageRating.toFixed(1)}
                </span>
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-0.5" aria-hidden="true">
                    {STAR_VALUES.map((star) => {
                      const fillPct =
                        Math.max(0, Math.min(1, averageRating - (star - 1))) * 100;
                      return (
                        <span key={star} className="relative inline-block w-4 h-4">
                          <Star className="w-4 h-4 text-border-hover" />
                          {fillPct > 0 && (
                            <span
                              className="absolute inset-0 overflow-hidden"
                              style={{ width: `${fillPct}%` }}
                            >
                              <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                            </span>
                          )}
                        </span>
                      );
                    })}
                  </div>
                  <p className="text-[13px] text-muted-foreground tabular-nums">
                    Based on {totalRatings} verified rating
                    {totalRatings === 1 ? "" : "s"}
                  </p>
                </div>
              </div>
            </div>

            {/* 5 -> 1 Distribution Bars */}
            <div className="flex-1 min-w-0 space-y-2.5">
              {([5, 4, 3, 2, 1] as const).map((star) => {
                const count = distribution[star] ?? 0;
                const pct =
                  totalRatings > 0 ? Math.round((count / totalRatings) * 100) : 0;
                return (
                  <div key={star} className="flex items-center gap-3 text-[13px]">
                    <span className="w-9 font-medium text-muted-foreground tabular-nums shrink-0">
                      {star} ★
                    </span>
                    <div className="flex-1 h-2 rounded-full bg-surface-0 border border-border/60 overflow-hidden">
                      <div
                        className={cn(
                          "h-full rounded-full transition-[width] duration-300",
                          star >= 4
                            ? "bg-gradient-to-r from-primary to-cyan-400"
                            : "bg-primary/60"
                        )}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="w-10 text-right font-mono text-[12px] text-muted-foreground tabular-nums shrink-0">
                      {pct}%
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}
