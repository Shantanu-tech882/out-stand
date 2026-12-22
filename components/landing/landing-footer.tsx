import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { BrandLogo } from "@/components/ui/brand-logo";
import { ScrollReveal } from "@/components/landing/scroll-reveal";
import { LANDING_FOOTER_GROUPS } from "@/lib/landing/landing-data";

interface LandingFooterProps {
  isAuthenticated: boolean;
}

export function LandingFooter({ isAuthenticated }: LandingFooterProps) {
  return (
    <>
      {/* Final Minimal CTA */}
      <section className="py-16 sm:py-24 border-t border-border/60">
        <div className="mx-auto max-w-6xl safe-main-px">
          <ScrollReveal>
            <div className="relative rounded-2xl border border-border bg-surface-1/90 px-6 py-12 sm:px-10 sm:py-16 text-center overflow-hidden">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 -top-24 -translate-x-1/2 w-[560px] max-w-[130vw] h-[280px] rounded-full blur-3xl opacity-35"
                style={{
                  background:
                    "radial-gradient(ellipse at center, rgba(79,107,255,0.35) 0%, rgba(34,211,238,0.16) 45%, rgba(11,13,18,0) 75%)",
                }}
              />

              <div className="relative mx-auto max-w-xl">
                <h2 className="text-[28px] sm:text-headline-lg font-bold tracking-tight text-foreground">
                  Ready to organize your semester?
                </h2>
                <p className="mt-3 text-body-md text-muted-foreground">
                  Create a free OUT-STAND workspace and bring your subjects,
                  notes, Drive docs, and focus sessions under one roof.
                </p>

                <div className="mt-7 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
                  {isAuthenticated ? (
                    <Link
                      href="/dashboard"
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[48px] h-12 px-6 rounded-lg bg-primary text-primary-foreground text-label-md font-semibold hover:bg-primary-hover transition-colors shadow-lg shadow-primary/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <span>Open Dashboard</span>
                      <ArrowRight className="w-4 h-4 shrink-0" />
                    </Link>
                  ) : (
                    <>
                      <Link
                        href="/signup"
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[48px] h-12 px-6 rounded-lg bg-primary text-primary-foreground text-label-md font-semibold hover:bg-primary-hover transition-colors shadow-lg shadow-primary/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <span>Get Started Free</span>
                        <ArrowRight className="w-4 h-4 shrink-0" />
                      </Link>
                      <Link
                        href="/login"
                        className="w-full sm:w-auto inline-flex items-center justify-center min-h-[48px] h-12 px-6 rounded-lg border border-border bg-surface-0 text-foreground text-label-md font-semibold hover:bg-surface-2 hover:border-border-hover transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        Log in
                      </Link>
                    </>
                  )}
                </div>
              </div>
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* Footer (only verified existing routes) */}
      <footer className="border-t border-border/70 bg-sidebar/50">
        <div className="mx-auto max-w-6xl safe-main-px py-12">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
            <div className="md:col-span-5 space-y-3">
              <Link
                href="/"
                className="inline-flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg"
              >
                <BrandLogo size={22} boxed />
                <span className="text-[15px] font-bold tracking-tight text-foreground">
                  OUT-STAND
                </span>
              </Link>
              <p className="text-body-sm text-muted-foreground max-w-xs leading-relaxed">
                A dark-native study workspace combining an adaptive AI Tutor,
                spaced-repetition flashcards, quizzes, notes, and focus timers.
              </p>
            </div>

            <div className="md:col-span-7 grid grid-cols-1 min-[360px]:grid-cols-2 sm:grid-cols-3 gap-6">
              {LANDING_FOOTER_GROUPS.map((group) => (
                <div key={group.heading}>
                  <h3 className="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground mb-3">
                    {group.heading}
                  </h3>
                  <ul className="space-y-2">
                    {group.links.map((link) => (
                      <li key={`${group.heading}-${link.href}`}>
                        {link.href.startsWith("#") ? (
                          <a
                            href={link.href}
                            className="text-[13px] text-foreground/80 hover:text-foreground transition-colors"
                          >
                            {link.label}
                          </a>
                        ) : (
                          <Link
                            href={link.href}
                            className="text-[13px] text-foreground/80 hover:text-foreground transition-colors"
                          >
                            {link.label}
                          </Link>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-10 pt-6 border-t border-border/60 flex flex-wrap items-center justify-between gap-2 text-[12px] text-muted-foreground">
            <span>© 2026 OUT-STAND</span>
            <span>Personalized study planning &amp; learning workspace</span>
          </div>
        </div>
      </footer>
    </>
  );
}
