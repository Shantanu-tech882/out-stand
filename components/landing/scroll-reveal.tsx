"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";

interface ScrollRevealProps {
  children: ReactNode;
  className?: string;
  delayMs?: number;
}

/**
 * Progressive-enhancement IntersectionObserver reveal wrapper using pure CSS transitions.
 * Renders fully visible on SSR/no-JS, skips hiding elements already at or above the fold,
 * and respects prefers-reduced-motion: reduce.
 */
export function ScrollReveal({
  children,
  className,
  delayMs = 0,
}: ScrollRevealProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (
      typeof window === "undefined" ||
      typeof IntersectionObserver === "undefined" ||
      (typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches)
    ) {
      return;
    }

    if (el.getBoundingClientRect().top < window.innerHeight) {
      return;
    }

    el.dataset.reveal = "pending";

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (
            entry.isIntersecting ||
            entry.boundingClientRect.top < window.innerHeight
          ) {
            el.dataset.reveal = "visible";
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.05 }
    );

    const safetyReveal = () => {
      if (
        el.dataset.reveal === "pending" &&
        el.getBoundingClientRect().top < window.innerHeight + 24
      ) {
        el.dataset.reveal = "visible";
        observer.disconnect();
      }
    };

    observer.observe(el);
    window.addEventListener("scroll", safetyReveal, { passive: true });
    window.addEventListener("resize", safetyReveal, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", safetyReveal);
      window.removeEventListener("resize", safetyReveal);
      if (el.dataset.reveal === "pending") {
        el.dataset.reveal = "visible";
      }
    };
  }, []);

  return (
    <div
      ref={ref}
      style={delayMs > 0 ? { transitionDelay: `${delayMs}ms` } : undefined}
      className={cn("landing-reveal", className)}
    >
      {children}
    </div>
  );
}
