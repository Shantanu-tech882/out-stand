"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { NAV_ITEMS, APP_NAME, APP_TAGLINE } from "@/lib/constants";

export function Sidebar() {
  const pathname = usePathname();
  const [completedTopics, setCompletedTopics] = useState(0);
  const [totalTopics, setTotalTopics] = useState(0);
  const [activeSubjectsCount, setActiveSubjectsCount] = useState(0);

  useEffect(() => {
    fetch("/api/subjects")
      .then((res) => (res.ok ? res.json() : []))
      .then((subjects) => {
        if (Array.isArray(subjects)) {
          setActiveSubjectsCount(subjects.length);
          let completed = 0;
          let total = 0;
          subjects.forEach((s) => {
            if (Array.isArray(s.topics)) {
              total += s.topics.length;
              completed += s.topics.filter(
                (t: { status: string }) => t.status === "COMPLETED"
              ).length;
            }
          });
          setCompletedTopics(completed);
          setTotalTopics(total);
        }
      })
      .catch(() => {});
  }, [pathname]);

  const progressPercentage =
    totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0;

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
        {/* Real Progress Summary Card */}
        <div className="bg-card border border-border rounded-xl p-4 mb-4">
          <div className="flex justify-between items-center mb-2">
            <span className="text-label-sm text-muted-foreground">
              Curriculum Progress
            </span>
            <span className="text-label-sm font-semibold text-primary">
              {completedTopics}/{totalTopics} topics
            </span>
          </div>
          <div className="w-full bg-surface-0 rounded-full h-1.5 mb-4 border border-border/50">
            <div
              className="bg-primary h-1.5 rounded-full transition-all duration-500"
              style={{
                width: `${progressPercentage}%`,
              }}
            />
          </div>
          <div className="flex justify-between items-center">
            <span className="text-label-sm text-muted-foreground">
              Active Courses
            </span>
            <div className="flex items-center gap-1">
              <span
                className="material-symbols-outlined text-primary text-[16px]"
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                menu_book
              </span>
              <span className="text-label-sm font-semibold text-foreground">
                {activeSubjectsCount} subjects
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
          <span className="text-label-md">Account Settings</span>
        </Link>
      </div>
    </aside>
  );
}
