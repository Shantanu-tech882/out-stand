"use client";

import { APP_NAME } from "@/lib/constants";

export function TopBar() {
  return (
    <>
      {/* Mobile Top Bar */}
      <header className="md:hidden flex justify-between items-center w-full px-margin-mobile h-16 bg-background border-b border-border z-20 sticky top-0">
        <h1 className="text-headline-md font-bold text-foreground">
          {APP_NAME}
        </h1>
        <div className="flex gap-4">
          <button
            className="text-muted-foreground hover:text-foreground transition-colors"
            aria-label="Notifications"
          >
            <span className="material-symbols-outlined">notifications</span>
          </button>
          <button
            className="text-muted-foreground hover:text-foreground transition-colors"
            aria-label="Profile"
          >
            <span className="material-symbols-outlined">account_circle</span>
          </button>
        </div>
      </header>

      {/* Desktop Top Bar */}
      <header className="hidden md:flex justify-between items-center w-full px-xxl h-20 z-20 sticky top-0 bg-background/90 backdrop-blur-sm">
        <div className="flex-1">{/* Search placeholder for future */}</div>
        <div className="flex gap-4 items-center">
          <button
            className="w-10 h-10 rounded-full border border-border flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-accent transition-colors relative"
            aria-label="Notifications"
          >
            <span className="material-symbols-outlined">notifications</span>
            <span className="absolute top-2 right-2 w-2 h-2 bg-primary rounded-full" />
          </button>
          <button
            className="w-10 h-10 rounded-full border border-border bg-accent flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors overflow-hidden"
            aria-label="User profile"
          >
            <span className="material-symbols-outlined">account_circle</span>
          </button>
        </div>
      </header>
    </>
  );
}
