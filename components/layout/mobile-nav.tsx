"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { usePwa } from "@/components/providers/pwa-provider";

const PRIMARY_NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: "home" },
  { href: "/subjects", label: "Subjects", icon: "menu_book" },
  { href: "/plan", label: "Plan", icon: "event_note" },
  { href: "/tutor", label: "Tutor", icon: "psychology" },
];

const MORE_NAV_ITEMS = [
  { href: "/notes", label: "Notes", icon: "description", description: "AI Study Notes & Summary" },
  { href: "/flashcards", label: "Flashcards", icon: "style", description: "SM-2 Spaced Repetition" },
  { href: "/quizzes", label: "Quizzes", icon: "quiz", description: "Practice Tests & Challenges" },
  { href: "/focus", label: "Focus Mode", icon: "timer", description: "Pomodoro Focus Timer" },
  { href: "/progress", label: "Progress", icon: "insights", description: "Analytics & Memory Reviews" },
  { href: "/billing", label: "Billing & Credits", icon: "credit_card", description: "Plan & AI Credits" },
  { href: "/settings", label: "Settings", icon: "settings", description: "Preferences & Theme" },
];

export function MobileNav() {
  const pathname = usePathname();
  const { isInstallable, isStandalone, installApp } = usePwa();
  const [isMoreOpen, setIsMoreOpen] = useState(false);

  // Close drawer on navigation
  useEffect(() => {
    setIsMoreOpen(false);
  }, [pathname]);

  const isMoreActive = MORE_NAV_ITEMS.some(
    (item) => pathname === item.href || pathname?.startsWith(`${item.href}/`)
  );

  return (
    <>
      {/* Backdrop */}
      {isMoreOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 transition-opacity"
          onClick={() => setIsMoreOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Slide-up "More" Drawer */}
      {isMoreOpen && (
        <div
          className="md:hidden fixed bottom-[calc(4rem+env(safe-area-inset-bottom,0px))] left-0 w-full z-50 bg-card border-t border-border rounded-t-2xl shadow-2xl p-4 max-h-[calc(75dvh-env(safe-area-inset-bottom,0px))] overflow-y-auto overscroll-contain animate-in slide-in-from-bottom-5 duration-200"
          style={{
            paddingLeft: "max(1rem, env(safe-area-inset-left, 0px))",
            paddingRight: "max(1rem, env(safe-area-inset-right, 0px))",
          }}
        >
          <div className="flex justify-between items-center pb-3 border-b border-border mb-3">
            <div className="flex items-center gap-2 min-w-0">
              <span className="material-symbols-outlined text-primary text-xl shrink-0">apps</span>
              <h3 className="text-label-md font-bold text-foreground truncate">More Features</h3>
            </div>
            <button
              type="button"
              onClick={() => setIsMoreOpen(false)}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-surface-2 transition-colors shrink-0"
              aria-label="Close menu"
            >
              <span className="material-symbols-outlined text-xl">close</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2">
            {isInstallable && !isStandalone && (
              <button
                type="button"
                onClick={() => {
                  setIsMoreOpen(false);
                  void installApp();
                }}
                className="flex items-center gap-3 p-3 min-h-[44px] rounded-xl transition-all bg-primary/10 border border-primary/40 text-primary hover:bg-primary/20 text-left w-full"
              >
                <div className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 bg-primary text-primary-foreground">
                  <span className="material-symbols-outlined text-lg">
                    download
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-label-sm font-semibold truncate">
                    Install App
                  </p>
                  <p className="text-[11px] text-primary/80 truncate">
                    Add OUT-STAND to your home screen
                  </p>
                </div>
                <span className="material-symbols-outlined text-sm text-primary">
                  chevron_right
                </span>
              </button>
            )}
            {MORE_NAV_ITEMS.map((item) => {
              const isActive =
                pathname === item.href || pathname?.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setIsMoreOpen(false)}
                  className={cn(
                    "flex items-center gap-3 p-3 min-h-[44px] rounded-xl transition-all",
                    isActive
                      ? "bg-primary/10 border border-primary/40 text-primary font-semibold"
                      : "hover:bg-surface-1 border border-border/50 text-foreground"
                  )}
                >
                  <div
                    className={cn(
                      "w-9 h-9 rounded-lg flex items-center justify-center shrink-0",
                      isActive
                        ? "bg-primary text-primary-foreground"
                        : "bg-surface-2 text-muted-foreground"
                    )}
                  >
                    <span className="material-symbols-outlined text-lg">
                      {item.icon}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-label-sm font-semibold truncate">
                      {item.label}
                    </p>
                    <p className="text-[11px] text-muted-foreground truncate">
                      {item.description}
                    </p>
                  </div>
                  <span className="material-symbols-outlined text-sm text-muted-foreground">
                    chevron_right
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      )}

      {/* 5-Item Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className={cn(
          "md:hidden fixed bottom-0 left-0 w-full z-50",
          "flex justify-around items-center gap-1",
          "pt-1.5",
          "bg-muted/95 backdrop-blur-md border-t border-border",
          "shadow-lg dark:shadow-none"
        )}
        style={{
          paddingBottom: "max(env(safe-area-inset-bottom, 0px), 8px)",
          paddingLeft: "max(0.5rem, env(safe-area-inset-left, 0px))",
          paddingRight: "max(0.5rem, env(safe-area-inset-right, 0px))",
        }}
      >
        {PRIMARY_NAV_ITEMS.map((item) => {
          const isActive =
            pathname === item.href ||
            (item.href === "/dashboard" && pathname === "/");

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setIsMoreOpen(false)}
              aria-label={item.label}
              className={cn(
                "flex flex-col items-center justify-center transition-all duration-200 min-h-[44px] min-w-0 flex-1 px-1",
                isActive
                  ? "bg-primary-container text-primary-container-foreground rounded-xl py-1"
                  : "text-muted-foreground py-1 rounded-lg active:bg-accent focus-visible:ring-2 focus-visible:ring-primary"
              )}
            >
              <span
                className="material-symbols-outlined text-xl"
                style={
                  isActive
                    ? { fontVariationSettings: "'FILL' 1" }
                    : undefined
                }
              >
                {item.icon}
              </span>
              <span
                className={cn(
                  "mt-0.5 truncate max-w-full",
                  isActive
                    ? "text-[11px] font-bold"
                    : "text-[10px] leading-[14px]"
                )}
              >
                {item.label}
              </span>
            </Link>
          );
        })}

        {/* 5th Item: More Drawer Trigger */}
        <button
          type="button"
          onClick={() => setIsMoreOpen(!isMoreOpen)}
          aria-label="More navigation items"
          aria-expanded={isMoreOpen}
          className={cn(
            "flex flex-col items-center justify-center transition-all duration-200 min-h-[44px] min-w-0 flex-1 px-1",
            isMoreActive || isMoreOpen
              ? "bg-primary-container text-primary-container-foreground rounded-xl py-1"
              : "text-muted-foreground py-1 rounded-lg active:bg-accent focus-visible:ring-2 focus-visible:ring-primary"
          )}
        >
          <span
            className="material-symbols-outlined text-xl"
            style={
              isMoreActive || isMoreOpen
                ? { fontVariationSettings: "'FILL' 1" }
                : undefined
            }
          >
            {isMoreOpen ? "expand_more" : "more_horiz"}
          </span>
          <span
            className={cn(
              "mt-0.5 truncate max-w-full",
              isMoreActive || isMoreOpen
                ? "text-[11px] font-bold"
                : "text-[10px] leading-[14px]"
            )}
          >
            More
          </span>
        </button>
      </nav>
    </>
  );
}
