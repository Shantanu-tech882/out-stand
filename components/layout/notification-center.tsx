"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { formatAcademicName } from "@/lib/utils";
import type {
  NotificationCenterPayload,
  NotificationItem,
  NotificationSeverity,
} from "@/lib/notifications/notification-builder";

interface NotificationCenterProps {
  userId?: string | null;
  variant?: "mobile" | "desktop";
  onOpen?: () => void;
}

const SEEN_EVENT = "smartstudy-notifications-seen-updated";
const PAYLOAD_EVENT = "smartstudy-notifications-payload-updated";
const CACHE_CLEARED_EVENT = "smartstudy-notifications-cache-cleared";
const CACHE_TTL_MS = 15_000;

const sharedInFlightByUser = new Map<string, Promise<NotificationCenterPayload | null>>();
const sharedCacheByUser = new Map<string, { data: NotificationCenterPayload; timestamp: number }>();

function getCacheKey(userId?: string | null): string {
  return userId && userId.trim() ? userId.trim() : "__anonymous__";
}

/**
 * Clears all cached notification payloads and notifies mounted NotificationCenter instances.
 * Should be called on user sign-out to prevent cross-account cache leakage.
 */
export function clearNotificationCache(): void {
  sharedCacheByUser.clear();
  sharedInFlightByUser.clear();
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(CACHE_CLEARED_EVENT));
  }
}

function getStorageKey(userId?: string | null): string {
  return `smartstudy_notif_seen_${userId || "default"}`;
}

function readSeenFingerprints(userId?: string | null): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(getStorageKey(userId));
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? new Set(parsed.filter((v): v is string => typeof v === "string"))
      : new Set();
  } catch {
    return new Set();
  }
}

function writeSeenFingerprints(userId: string | null | undefined, seen: Set<string>): void {
  if (typeof window === "undefined") return;
  try {
    const capped = Array.from(seen).slice(-50);
    window.localStorage.setItem(getStorageKey(userId), JSON.stringify(capped));
    window.dispatchEvent(new CustomEvent(SEEN_EVENT));
  } catch {
    // Ignore storage quota / private-mode errors
  }
}

async function fetchNotificationsDedup(
  userId: string | null | undefined,
  force = false
): Promise<NotificationCenterPayload | null> {
  const now = Date.now();
  const cacheKey = getCacheKey(userId);

  if (!force) {
    const cached = sharedCacheByUser.get(cacheKey);
    if (cached && now - cached.timestamp < CACHE_TTL_MS) {
      return cached.data;
    }
  }

  const existingInFlight = sharedInFlightByUser.get(cacheKey);
  if (existingInFlight) {
    return existingInFlight;
  }

  const requestPromise = fetch("/api/notifications", { cache: "no-store" })
    .then(async (res) => {
      if (!res.ok) return null;
      const json = (await res.json()) as NotificationCenterPayload;
      sharedCacheByUser.set(cacheKey, { data: json, timestamp: Date.now() });
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent(PAYLOAD_EVENT, { detail: { cacheKey, data: json } })
        );
      }
      return json;
    })
    .catch(() => null)
    .finally(() => {
      sharedInFlightByUser.delete(cacheKey);
    });

  sharedInFlightByUser.set(cacheKey, requestPromise);
  return requestPromise;
}

const SEVERITY_ICON: Record<NotificationItem["type"], string> = {
  EXAM: "event_upcoming",
  PROGRESS: "checklist",
  CREDITS: "bolt",
  UPGRADE: "workspace_premium",
  TOPUP: "add_card",
  REVIEW: "style",
};

const SEVERITY_STYLES: Record<
  NotificationSeverity,
  { badge: string; iconBg: string }
> = {
  critical: {
    badge: "bg-destructive/15 text-destructive border-destructive/30",
    iconBg: "bg-destructive/10 text-destructive",
  },
  warning: {
    badge: "bg-amber-500/15 text-amber-500 border-amber-500/30",
    iconBg: "bg-amber-500/10 text-amber-500",
  },
  success: {
    badge: "bg-emerald-500/15 text-emerald-500 border-emerald-500/30",
    iconBg: "bg-emerald-500/10 text-emerald-500",
  },
  promo: {
    badge: "bg-primary/15 text-primary border-primary/30",
    iconBg: "bg-primary/10 text-primary",
  },
  info: {
    badge: "bg-surface-2 text-muted-foreground border-border",
    iconBg: "bg-primary/10 text-primary",
  },
};

export function NotificationCenter({
  userId,
  variant = "desktop",
  onOpen,
}: NotificationCenterProps) {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [payload, setPayload] = useState<NotificationCenterPayload | null>(null);
  const [seenFingerprints, setSeenFingerprints] = useState<Set<string>>(() => new Set());

  const loadSeen = useCallback(() => {
    setSeenFingerprints(readSeenFingerprints(userId));
  }, [userId]);

  useEffect(() => {
    loadSeen();
    const cacheKey = getCacheKey(userId);
    const handleSync = () => loadSeen();
    const handleCacheCleared = () => {
      setPayload(null);
      setIsOpen(false);
    };
    const handlePayloadUpdated = (event: Event) => {
      const detail = (event as CustomEvent<{ cacheKey: string; data: NotificationCenterPayload }>)
        .detail;
      if (detail && detail.cacheKey === cacheKey) {
        setPayload(detail.data);
      }
    };

    window.addEventListener(SEEN_EVENT, handleSync);
    window.addEventListener(CACHE_CLEARED_EVENT, handleCacheCleared);
    window.addEventListener(PAYLOAD_EVENT, handlePayloadUpdated);
    return () => {
      window.removeEventListener(SEEN_EVENT, handleSync);
      window.removeEventListener(CACHE_CLEARED_EVENT, handleCacheCleared);
      window.removeEventListener(PAYLOAD_EVENT, handlePayloadUpdated);
    };
  }, [loadSeen, userId]);

  const refreshNotifications = useCallback(
    async (force = false) => {
      setLoading((prev) => (payload ? prev : true));
      const data = await fetchNotificationsDedup(userId, force);
      if (data) {
        setPayload(data);
      }
      setLoading(false);
    },
    [userId, payload]
  );

  // Initial fetch on mount
  useEffect(() => {
    let active = true;
    fetchNotificationsDedup(userId, false).then((data) => {
      if (active && data) {
        setPayload(data);
      }
    });
    return () => {
      active = false;
    };
  }, [userId]);

  // Outside click & Escape key handling
  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const items = useMemo(() => payload?.items || [], [payload]);

  const unreadCount = useMemo(() => {
    return items.filter((item) => !seenFingerprints.has(item.fingerprint)).length;
  }, [items, seenFingerprints]);

  const handleToggle = () => {
    const nextOpen = !isOpen;
    setIsOpen(nextOpen);
    if (nextOpen) {
      onOpen?.();
      // Quietly refresh on open respecting stale/in-flight guard
      refreshNotifications(false);
    }
  };

  const handleMarkAllRead = () => {
    if (items.length === 0) return;
    const next = new Set(seenFingerprints);
    for (const item of items) {
      next.add(item.fingerprint);
    }
    setSeenFingerprints(next);
    writeSeenFingerprints(userId, next);
  };

  const handleNavigate = (href: string, fingerprint?: string) => {
    if (fingerprint) {
      const next = new Set(seenFingerprints);
      next.add(fingerprint);
      setSeenFingerprints(next);
      writeSeenFingerprints(userId, next);
    }
    setIsOpen(false);
    router.push(href);
  };

  const upcomingExam = payload?.upcomingExam || null;
  const progress = payload?.progress || null;
  const sub = payload?.subscription || null;

  const formattedExamSubject = upcomingExam
    ? formatAcademicName(upcomingExam.subjectName) || upcomingExam.subjectName
    : null;

  return (
    <div className="relative" ref={containerRef}>
      {/* Bell Trigger */}
      <button
        type="button"
        onClick={handleToggle}
        aria-label="Notifications"
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        className={
          variant === "mobile"
            ? "text-muted-foreground hover:text-foreground transition-colors min-w-[44px] min-h-[44px] flex items-center justify-center relative"
            : "w-11 h-11 md:w-10 md:h-10 rounded-full border border-border flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-accent transition-colors relative"
        }
      >
        <span className="material-symbols-outlined text-2xl sm:text-[22px]">
          notifications
        </span>
        {unreadCount > 0 && (
          <span
            data-testid="unread-notifications-badge"
            className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-primary text-primary-foreground text-[10px] font-bold flex items-center justify-center shadow-sm ring-2 ring-background"
          >
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {/* Mobile backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/30 backdrop-blur-[1px] z-40 sm:hidden"
          onClick={() => setIsOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Responsive Popover Panel */}
      {isOpen && (
        <div
          role="dialog"
          aria-label="Notification Center"
          className="fixed inset-x-3 top-[calc(4rem+env(safe-area-inset-top,0px)+0.5rem)] max-h-[75dvh] sm:absolute sm:inset-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96 sm:max-w-[calc(100vw-2rem)] sm:max-h-[min(520px,calc(100dvh-6rem))] z-50 rounded-xl border border-border bg-card shadow-2xl flex flex-col overflow-hidden"
        >
          {/* Sticky Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-card shrink-0">
            <div className="flex items-center gap-2">
              <h4 className="text-label-md font-bold text-foreground">
                Notifications
              </h4>
              {unreadCount > 0 && (
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-primary/15 text-primary">
                  {unreadCount} new
                </span>
              )}
            </div>

            {unreadCount > 0 ? (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="text-xs font-semibold text-primary hover:underline focus:outline-none"
              >
                Mark all read
              </button>
            ) : (
              <span className="text-xs font-medium text-muted-foreground">
                All caught up
              </span>
            )}
          </div>

          {/* Scrollable Body */}
          <div className="overflow-y-auto p-3 space-y-2.5 flex-1">
            {loading && !payload ? (
              <div className="py-10 text-center text-body-sm text-muted-foreground flex flex-col items-center gap-2">
                <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                <span>Loading study updates...</span>
              </div>
            ) : items.length === 0 ? (
              <div className="py-8 text-center text-body-sm text-muted-foreground">
                <span className="material-symbols-outlined text-3xl mb-2 text-muted-foreground/60">
                  notifications_off
                </span>
                <p className="font-medium text-foreground">No notifications</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Exam reminders and progress updates will appear here.
                </p>
              </div>
            ) : (
              items.map((item) => {
                const isUnread = !seenFingerprints.has(item.fingerprint);
                const styles = SEVERITY_STYLES[item.severity] || SEVERITY_STYLES.info;
                const iconName = SEVERITY_ICON[item.type] || "notifications";

                if (item.type === "EXAM") {
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavigate(item.href, item.fingerprint)}
                      className={`w-full text-left p-3 rounded-lg border transition-colors flex items-start gap-3 ${
                        isUnread
                          ? "bg-primary/5 border-primary/25 hover:bg-primary/10"
                          : "bg-surface-1/60 border-border/70 hover:bg-surface-1"
                      }`}
                    >
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${styles.iconBg}`}
                      >
                        <span className="material-symbols-outlined text-lg">
                          {iconName}
                        </span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-foreground truncate">
                            {formattedExamSubject
                              ? `Upcoming Exam: ${formattedExamSubject}`
                              : item.title}
                          </span>
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded border shrink-0 ${styles.badge}`}
                          >
                            {upcomingExam ? upcomingExam.countdownLabel : item.badge}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                          {item.description}
                        </p>
                      </div>
                    </button>
                  );
                }

                if (item.type === "PROGRESS" && progress) {
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavigate(item.href, item.fingerprint)}
                      className={`w-full text-left p-3 rounded-lg border transition-colors space-y-2 ${
                        isUnread
                          ? "bg-primary/5 border-primary/25 hover:bg-primary/10"
                          : "bg-surface-1/60 border-border/70 hover:bg-surface-1"
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${styles.iconBg}`}
                        >
                          <span className="material-symbols-outlined text-lg">
                            {iconName}
                          </span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-foreground">
                              {item.title}
                            </span>
                            <span
                              className={`text-[10px] font-bold px-1.5 py-0.5 rounded border shrink-0 ${styles.badge}`}
                            >
                              {progress.completionPercent}%
                            </span>
                          </div>
                          <div className="text-xs text-muted-foreground mt-1 space-y-0.5">
                            <p>
                              Subjects:{" "}
                              <strong className="text-foreground">
                                {progress.completedSubjects} completed
                              </strong>{" "}
                              · {progress.incompleteSubjects} incomplete
                            </p>
                            <p>
                              Topics:{" "}
                              <strong className="text-foreground">
                                {progress.completedTopics} completed
                              </strong>{" "}
                              · {progress.incompleteTopics} incomplete
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Mini Progress Bar */}
                      <div className="w-full h-1.5 rounded-full bg-surface-2 overflow-hidden">
                        <div
                          className="h-full bg-primary rounded-full transition-all duration-300"
                          style={{ width: `${progress.completionPercent}%` }}
                        />
                      </div>
                    </button>
                  );
                }

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.href, item.fingerprint)}
                    className={`w-full text-left p-3 rounded-lg border transition-colors flex items-start gap-3 ${
                      isUnread
                        ? "bg-primary/5 border-primary/25 hover:bg-primary/10"
                        : "bg-surface-1/60 border-border/70 hover:bg-surface-1"
                    }`}
                  >
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${styles.iconBg}`}
                    >
                      <span className="material-symbols-outlined text-lg">
                        {iconName}
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-foreground truncate">
                          {item.title}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.5 rounded border shrink-0 ${styles.badge}`}
                        >
                          {item.badge}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                        {item.description}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Sticky Tier-Aware Footer CTA */}
          {(sub?.nextPlan || (sub?.currentPlan === "ULTRA" && sub.isLowCredits)) && (
            <div className="px-3 py-2.5 border-t border-border bg-surface-1/50 shrink-0">
              {sub.nextPlan ? (
                <button
                  type="button"
                  onClick={() =>
                    handleNavigate(
                      sub.nextPlan!.href,
                      `upgrade:${sub.currentPlan}->${sub.nextPlan!.tier}`
                    )
                  }
                  className="w-full py-2 px-3 rounded-lg bg-primary text-primary-foreground text-xs font-bold hover:opacity-90 transition-opacity flex items-center justify-center gap-1.5"
                >
                  <span className="material-symbols-outlined text-sm">
                    workspace_premium
                  </span>
                  <span>
                    {sub.nextPlan.tier === "PRO"
                      ? "Upgrade to Pro"
                      : "Upgrade to Ultra"}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    handleNavigate(
                      "/billing",
                      `topup:ULTRA:${sub.creditsAvailable}`
                    )
                  }
                  className="w-full py-2 px-3 rounded-lg bg-amber-500 text-white text-xs font-bold hover:opacity-90 transition-opacity flex items-center justify-center gap-1.5"
                >
                  <span className="material-symbols-outlined text-sm">
                    add_card
                  </span>
                  <span>Buy Top-Up Credits</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
