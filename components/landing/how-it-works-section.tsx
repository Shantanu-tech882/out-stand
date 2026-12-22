import { ScrollReveal } from "@/components/landing/scroll-reveal";
import { HOW_IT_WORKS_STEPS } from "@/lib/landing/landing-data";

export function HowItWorksSection() {
  return (
    <section className="py-16 sm:py-24 border-t border-border/60">
      <div className="mx-auto max-w-6xl safe-main-px">
        <ScrollReveal className="max-w-2xl">
          <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-cyan-400">
            How it works
          </p>
          <h2 className="mt-2 text-[28px] sm:text-headline-lg font-bold tracking-tight text-foreground">
            From messy syllabus to daily momentum in three steps
          </h2>
        </ScrollReveal>

        <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {HOW_IT_WORKS_STEPS.map((item, idx) => (
            <ScrollReveal
              key={item.step}
              delayMs={idx * 70}
              className={idx === 2 ? "md:col-span-2 lg:col-span-1" : undefined}
            >
              <div className="h-full rounded-2xl border border-border bg-surface-1/75 p-6 flex flex-col gap-3">
                <span className="font-mono text-[12px] font-semibold tracking-wider text-cyan-400">
                  STEP {item.step}
                </span>
                <h3 className="text-[18px] font-semibold text-foreground tracking-tight">
                  {item.title}
                </h3>
                <p className="text-body-sm text-muted-foreground leading-relaxed">
                  {item.description}
                </p>
              </div>
            </ScrollReveal>
          ))}
        </div>
      </div>
    </section>
  );
}
