export const APP_NAME = "OUT-STAND";
export const APP_TAGLINE = "Personalized Learning";

export interface NavItem {
  label: string;
  href: string;
  icon: string;
  /** Material Symbols icon name for mobile (can differ from desktop) */
  mobileIcon?: string;
  /** Label shown on mobile bottom nav */
  mobileLabel?: string;
}

export const NAV_ITEMS: NavItem[] = [
  {
    label: "Dashboard",
    href: "/dashboard",
    icon: "dashboard",
    mobileIcon: "home",
    mobileLabel: "Home",
  },
  {
    label: "Tutor",
    href: "/tutor",
    icon: "psychology",
  },
  {
    label: "Notes",
    href: "/notes",
    icon: "edit_note",
  },
  {
    label: "Quizzes",
    href: "/quizzes",
    icon: "quiz",
  },
  {
    label: "Flashcards",
    href: "/flashcards",
    icon: "style",
  },
  {
    label: "Focus",
    href: "/focus",
    icon: "timer",
  },
  {
    label: "Subjects",
    href: "/subjects",
    icon: "book",
  },
  {
    label: "Plan",
    href: "/plan",
    icon: "calendar_today",
    mobileIcon: "event_note",
  },
  {
    label: "Progress",
    href: "/progress",
    icon: "insights",
    mobileIcon: "bar_chart",
    mobileLabel: "Stats",
  },
  {
    label: "Billing",
    href: "/billing",
    icon: "credit_card",
  },
  {
    label: "Settings",
    href: "/settings",
    icon: "settings",
  },
];

/**
 * Review idempotency window in milliseconds (60 seconds) to prevent duplicate
 * review stage progression on rapid retries, double-taps, or concurrent requests.
 */
export const REVIEW_IDEMPOTENCY_WINDOW_MS = 60 * 1000;

