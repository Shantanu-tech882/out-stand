"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BrandLogo } from "@/components/ui/brand-logo";
import { LANDING_NAV_LINKS } from "@/lib/landing/landing-data";
import { cn } from "@/lib/utils";

export function LandingNavbar() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 12);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={cn(
        "sticky top-0 z-40 w-full transition-colors duration-200",
        "safe-header-px",
        scrolled
          ? "bg-background/85 backdrop-blur-md border-b border-border/80"
          : "bg-background/50 backdrop-blur-sm border-b border-transparent"
      )}
    >
      <div className="mx-auto max-w-6xl h-16 flex items-center justify-between gap-2 min-w-0">
        {/* Brand */}
        <Link
          href="/"
          className="inline-flex items-center gap-2.5 shrink-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <BrandLogo size={24} boxed />
          <span className="text-[15px] sm:text-base font-bold tracking-tight text-foreground">
            OUT-STAND
          </span>
        </Link>

        {/* Desktop Navigation */}
        <nav
          aria-label="Landing sections"
          className="hidden md:flex items-center gap-7 text-body-sm text-muted-foreground"
        >
          {LANDING_NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="hover:text-foreground transition-colors rounded px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Actions (fits cleanly at 390px without hamburger menu) */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <Link
            href="/login"
            className="inline-flex items-center justify-center h-9 px-2.5 sm:px-3.5 rounded-lg text-[13px] sm:text-body-sm font-medium text-muted-foreground hover:text-foreground hover:bg-accent/70 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Log in
          </Link>
          <Link
            href="/signup"
            className="inline-flex items-center justify-center h-9 px-3 sm:px-4 rounded-lg text-[13px] sm:text-body-sm font-semibold bg-primary text-primary-foreground hover:bg-primary-hover transition-colors shadow-sm shadow-primary/25 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Start Free
          </Link>
        </div>
      </div>
    </header>
  );
}
