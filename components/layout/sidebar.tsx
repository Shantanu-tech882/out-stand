"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { NAV_ITEMS, APP_NAME, APP_TAGLINE } from "@/lib/constants";
import { MOCK_DAILY_PROGRESS } from "@/lib/mock-data";

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside
      className={cn(
        "hidden md:flex flex-col h-screen w-sidebar",
        "fixed left-0 top-0 z-40",
        "bg-sidebar border-r border-border py-lg"
      )}
    >
      {/* Logo */}
      <div className="px-gutter mb-xl flex items-center gap-3">
        <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
          <span
            className="material-symbols-outlined text-primary-foreground text-[18px]"
            style={{ fontVariationSettings: "'FILL' 1" }}
          >
            school
          </span>
        </div>
        <div>
          <h1 className="text-[20px] font-bold leading-tight text-foreground">
            {APP_NAME}
          </h1>
          <p className="text-label-sm text-muted-foreground">{APP_TAGLINE}</p>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 flex flex-col gap-1 px-md">
        {NAV_ITEMS.map((item) => {
          const isActive =
            pathname === item.href ||
            (item.href === "/dashboard" && pathname === "/");

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 px-4 py-3 rounded-r-lg transition-colors",
                "border-l-4 text-label-md",
                isActive
                  ? "bg-accent border-primary text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground hover:bg-accent/50"
              )}
            >
              <span
                className="material-symbols-outlined"
                style={
                  isActive
                    ? { fontVariationSettings: "'FILL' 1" }
                    : undefined
                }
              >
                {item.icon}
              </span>
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Bottom Section */}
      <div className="px-md mt-auto">
        {/* Daily Progress Card */}
        <div className="bg-card border border-border rounded-xl p-4 mb-4">
          <div className="flex justify-between items-center mb-2">
            <span className="text-label-sm text-muted-foreground">
              Daily Progress
            </span>
            <span className="text-label-sm text-primary">
              {MOCK_DAILY_PROGRESS.completed}/{MOCK_DAILY_PROGRESS.total}
            </span>
          </div>
          <div className="w-full bg-surface-0 rounded-full h-1.5 mb-4">
            <div
              className="bg-primary h-1.5 rounded-full transition-all"
              style={{
                width: `${(MOCK_DAILY_PROGRESS.completed / MOCK_DAILY_PROGRESS.total) * 100}%`,
              }}
            />
          </div>
          <div className="flex justify-between items-center">
            <span className="text-label-sm text-muted-foreground">
              Study Streak
            </span>
            <div className="flex items-center gap-1">
              <span
                className="material-symbols-outlined text-warning text-[16px]"
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                local_fire_department
              </span>
              <span className="text-label-sm text-foreground">
                {MOCK_DAILY_PROGRESS.streak} days
              </span>
            </div>
          </div>
        </div>

        {/* Profile Link */}
        <Link
          href="/settings"
          className="flex items-center gap-3 px-4 py-3 text-muted-foreground hover:text-foreground hover:bg-accent/50 rounded-lg transition-colors"
        >
          <span className="material-symbols-outlined">account_circle</span>
          <span className="text-label-md">Profile</span>
        </Link>
      </div>
    </aside>
  );
}
