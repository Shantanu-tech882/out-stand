"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { NAV_ITEMS } from "@smartstudy/shared";

export function MobileNav() {
  const pathname = usePathname();

  return (
    <nav
      className={cn(
        "md:hidden fixed bottom-0 left-0 w-full z-50",
        "flex justify-around items-center",
        "px-margin-mobile py-sm",
        "bg-muted border-t border-border",
        "shadow-lg dark:shadow-none"
      )}
      style={{
        paddingBottom: "max(env(safe-area-inset-bottom, 0px), 8px)",
      }}
    >
      {NAV_ITEMS.map((item) => {
        const isActive =
          pathname === item.href ||
          (item.href === "/dashboard" && pathname === "/");
        const icon = item.mobileIcon || item.icon;
        const label = item.mobileLabel || item.label;

        return (
          <Link
            key={item.href}
            href={item.href}
            aria-label={label}
            className={cn(
              "flex flex-col items-center justify-center transition-all duration-200 min-h-[44px] min-w-[44px]",
              isActive
                ? "bg-primary-container text-primary-container-foreground rounded-full px-4 py-1 scale-90"
                : "text-muted-foreground p-2 rounded-lg active:bg-accent focus-visible:ring-2 focus-visible:ring-primary"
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
              {icon}
            </span>
            <span
              className={cn(
                "mt-1",
                isActive
                  ? "text-label-sm font-semibold"
                  : "text-[10px] leading-[14px]"
              )}
            >
              {label}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
