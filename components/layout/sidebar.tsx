"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, ChevronUp, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { NAV_ITEMS, APP_NAME, APP_TAGLINE } from "@smartstudy/shared";
import { useUserData } from "@/components/providers/user-data-provider";
import { useAppLayout } from "@/components/layout/app-shell";
import { BrandLogo } from "@/components/ui/brand-logo";
import { usePwa } from "@/components/providers/pwa-provider";
import { AppIcon } from "@/components/ui/app-icon";

export function Sidebar() {
  const pathname = usePathname();
  const { subjects } = useUserData();
  const { isInstallable, isStandalone, installApp } = usePwa();
  const {
    desktopSidebarOpen,
    mobileDrawerOpen,
    isDesktop,
    closeMobileDrawer,
  } = useAppLayout();

  const navRef = useRef<HTMLElement>(null);
  const [canScrollUp, setCanScrollUp] = useState(false);
  const [canScrollDown, setCanScrollDown] = useState(false);
  const [pendingHref, setPendingHref] = useState<string | null>(null);

  useEffect(() => {
    setPendingHref(null);
  }, [pathname]);

  let completedTopics = 0;
  let totalTopics = 0;
  const activeSubjectsCount = subjects.length;

  subjects.forEach((s) => {
    if (Array.isArray(s.topics)) {
      totalTopics += s.topics.length;
      completedTopics += s.topics.filter(
        (t: { status: string }) => t.status === "COMPLETED"
      ).length;
    }
  });

  const progressPercentage =
    totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0;

  const updateScrollIndicators = useCallback(() => {
    const nav = navRef.current;
    if (!nav) return;

    const { scrollTop, scrollHeight, clientHeight } = nav;
    const hasOverflow = scrollHeight - clientHeight > 2;
    setCanScrollUp(hasOverflow && scrollTop > 4);
    setCanScrollDown(hasOverflow && scrollTop + clientHeight < scrollHeight - 4);
  }, []);

  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;

    updateScrollIndicators();

    const handleScroll = () => updateScrollIndicators();
    const handleResize = () => updateScrollIndicators();

    nav.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", handleResize);

    let resizeObserver: ResizeObserver | undefined;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(() => updateScrollIndicators());
      resizeObserver.observe(nav);
    }

    return () => {
      nav.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", handleResize);
      resizeObserver?.disconnect();
    };
  }, [updateScrollIndicators, desktopSidebarOpen, mobileDrawerOpen, subjects.length]);

  const handleScrollButtonClick = () => {
    const nav = navRef.current;
    if (!nav) return;
    if (canScrollDown) {
      nav.scrollBy({ top: 160, behavior: "smooth" });
    } else if (canScrollUp) {
      nav.scrollBy({ top: -160, behavior: "smooth" });
    }
  };

  const activeRoute = pendingHref ?? pathname;
  const isSidebarVisible = isDesktop ? desktopSidebarOpen : mobileDrawerOpen;
  const isSettingsActive =
    activeRoute === "/settings" || activeRoute?.startsWith("/settings/");

  return (
    <>
      {/* Dimmed backdrop for mobile & narrow slide-over drawer (< 1024px) */}
      {mobileDrawerOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-[1px] lg:hidden"
          onClick={closeMobileDrawer}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Primary navigation"
        aria-hidden={!isSidebarVisible}
        className={cn(
          "h-dvh flex flex-col overflow-hidden bg-sidebar",
          // Mobile & tablet viewports (< 1024px): fixed slide-over drawer
          "fixed inset-y-0 left-0 z-50 w-64 max-w-[calc(100vw-3rem)] border-r border-border transition-transform duration-200 ease-in-out",
          mobileDrawerOpen ? "translate-x-0" : "-translate-x-full",
          // Desktop viewports (>= 1024px): collapsible sticky rail
          "lg:sticky lg:top-0 lg:z-30 lg:max-w-none lg:shrink-0 lg:translate-x-0 lg:transition-all lg:duration-200 lg:ease-in-out",
          desktopSidebarOpen
            ? "lg:w-64 lg:border-r lg:border-border"
            : "lg:w-0 lg:border-r-0 lg:pointer-events-none"
        )}
      >
        <div
          className="w-full lg:w-64 h-full flex flex-col min-h-0"
          style={{ paddingLeft: "env(safe-area-inset-left, 0px)" }}
        >
          {/* Top Brand Header (Pinned) */}
          <div className="shrink-0 px-5 pb-4 safe-drawer-top border-b border-border/60 flex items-center justify-between gap-2">
            <Link
              href="/dashboard"
              onClick={closeMobileDrawer}
              className="flex items-center gap-3 min-w-0"
            >
              <BrandLogo size={24} boxed />
              <div className="min-w-0">
                <h1 className="text-[18px] font-bold leading-tight text-foreground truncate">
                  {APP_NAME}
                </h1>
                <p className="text-label-sm text-muted-foreground truncate">
                  {APP_TAGLINE}
                </p>
              </div>
            </Link>

            <button
              type="button"
              onClick={closeMobileDrawer}
              aria-label="Close navigation menu"
              className="lg:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-accent transition-colors shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Scrollable Navigation Region + Curriculum Progress */}
          <div className="relative flex-1 min-h-0 flex flex-col">
            <nav
              ref={navRef}
              className={cn(
                "flex-1 min-h-0 overflow-y-auto overscroll-contain sidebar-scrollbar px-3 py-3 flex flex-col gap-1",
                (canScrollDown || canScrollUp) && "pb-12"
              )}
            >
              {NAV_ITEMS.map((item) => {
                const isActive =
                  activeRoute === item.href ||
                  (item.href === "/dashboard" && activeRoute === "/");

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => {
                      if (pathname !== item.href) setPendingHref(item.href);
                      closeMobileDrawer();
                    }}
                    className={cn(
                      "touch-manipulation flex items-center gap-3 px-3.5 py-2.5 min-h-[44px] rounded-r-lg transition-colors shrink-0",
                      "border-l-4 text-label-md",
                      isActive
                        ? "bg-accent border-primary text-foreground"
                        : "border-transparent text-muted-foreground hover:text-foreground hover:bg-accent/50"
                    )}
                  >
                    <AppIcon name={item.icon} className="text-[20px]" style={ isActive ? { fontVariationSettings: "'FILL' 1" } : undefined } />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}

              {/* Curriculum Progress inside scrollable region for short viewports */}
              <div className="mt-4 bg-card border border-border rounded-xl p-3.5 shrink-0">
                <div className="flex justify-between items-center mb-2 gap-2">
                  <span className="text-label-sm text-muted-foreground">
                    Curriculum Progress
                  </span>
                  <span
                    suppressHydrationWarning
                    className="text-label-sm font-semibold text-primary shrink-0"
                  >
                    {completedTopics}/{totalTopics} topics
                  </span>
                </div>
                <div className="w-full bg-surface-0 rounded-full h-1.5 mb-3 border border-border/50">
                  <div
                    className="bg-primary h-1.5 rounded-full transition-all duration-500"
                    style={{
                      width: `${progressPercentage}%`,
                    }}
                  />
                </div>
                <div className="flex justify-between items-center gap-2">
                  <span className="text-label-sm text-muted-foreground">
                    Active Courses
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <AppIcon name="menu_book" className="text-primary text-[16px]" style={{ fontVariationSettings: "'FILL' 1" }} />
                    <span
                      suppressHydrationWarning
                      className="text-label-sm font-semibold text-foreground"
                    >
                      {activeSubjectsCount} subjects
                    </span>
                  </div>
                </div>
              </div>
            </nav>

            {/* Bottom Fade Gradient when more items exist below */}
            {canScrollDown && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-sidebar via-sidebar/85 to-transparent"
              />
            )}

            {/* Interactive Scroll Button (hidden when content fits comfortably) */}
            {(canScrollDown || canScrollUp) && (
              <button
                type="button"
                onClick={handleScrollButtonClick}
                aria-label={canScrollDown ? "Scroll menu down" : "Scroll menu up"}
                className="absolute bottom-2 left-1/2 -translate-x-1/2 z-10 inline-flex items-center justify-center w-10 h-10 rounded-full bg-card/95 border border-border shadow-md text-foreground hover:bg-accent hover:border-border-hover transition-all"
              >
                {canScrollDown ? (
                  <ChevronDown className="w-4 h-4" />
                ) : (
                  <ChevronUp className="w-4 h-4" />
                )}
              </button>
            )}
          </div>

          {/* Bottom Account Settings Link (Pinned) */}
          <div className="shrink-0 px-3 pt-3 safe-drawer-bottom border-t border-border/60 bg-sidebar space-y-1">
            {isInstallable && !isStandalone && (
              <button
                type="button"
                onClick={() => {
                  closeMobileDrawer();
                  void installApp();
                }}
                className="w-full flex items-center gap-3 px-3.5 py-2.5 min-h-[44px] rounded-lg transition-colors text-primary bg-primary/10 hover:bg-primary/20 border border-primary/30 font-semibold"
              >
                <AppIcon name="download" className="text-[20px]" />
                <span className="text-label-md truncate">Install App</span>
              </button>
            )}
            <Link
              href="/settings"
              onClick={() => {
                if (pathname !== "/settings") setPendingHref("/settings");
                closeMobileDrawer();
              }}
              className={cn(
                "touch-manipulation flex items-center gap-3 px-3.5 py-2.5 min-h-[44px] rounded-lg transition-colors",
                isSettingsActive
                  ? "bg-accent text-foreground font-semibold"
                  : "text-muted-foreground hover:text-foreground hover:bg-accent/50"
              )}
            >
              <AppIcon name="account_circle" className="text-[20px]" />
              <span className="text-label-md">Account Settings</span>
            </Link>
          </div>
        </div>
      </aside>
    </>
  );
}
