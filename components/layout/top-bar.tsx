"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Menu } from "lucide-react";
import {
  isFirebaseClientConfigured,
  getFirebaseAuth,
} from "@/lib/firebase/client";
import { onAuthStateChanged, signOut as firebaseSignOut } from "firebase/auth";
import { APP_NAME } from "@smartstudy/shared";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { usePwa } from "@/components/providers/pwa-provider";
import { useFocusTimer } from "@/components/providers/focus-timer-provider";
import {
  clearUserDataCache,
  useUserData,
} from "@/components/providers/user-data-provider";
import { performClientLogout } from "@/lib/auth/client-logout";
import { UserAvatar } from "@/components/ui/user-avatar";
import { AvatarPickerModal } from "@/components/ui/avatar-picker-modal";
import { BrandLogo } from "@/components/ui/brand-logo";
import {
  NotificationCenter,
  clearNotificationCache,
} from "@/components/layout/notification-center";
import { useAppLayout } from "@/components/layout/app-shell";
import { AppIcon } from "@/components/ui/app-icon";
import {
  getStoredAvatar,
  getStoredAvatarSync,
  subscribeToAvatarUpdates,
} from "@/lib/avatar-storage";

export function TopBar() {
  const router = useRouter();
  const pathname = usePathname();
  const { isInstallable, isStandalone, installApp } = usePwa();
  const {
    isRunning: isFocusRunning,
    isPaused: isFocusPaused,
    isBreakMode: isFocusBreakMode,
    formattedTime: focusFormattedTime,
  } = useFocusTimer();
  const { subscription, profile } = useUserData();
  const { desktopSidebarOpen, mobileDrawerOpen, isDesktop, toggleMenu } =
    useAppLayout();

  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showAvatarModal, setShowAvatarModal] = useState(false);
  const [avatar, setAvatar] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);

  const profileRef = useRef<HTMLDivElement>(null);
  const userName = profile?.name || null;

  useEffect(() => {
    // Hydration-safe initial avatar load on client after mount
    const storedSync = getStoredAvatarSync(userId);
    if (storedSync) setAvatar(storedSync);
  }, [userId]);

  useEffect(() => {
    if (!isFirebaseClientConfigured()) return;

    let unsubscribe: (() => void) | undefined;
    try {
      const auth = getFirebaseAuth();
      const applyUser = (fbUser: typeof auth.currentUser) => {
        if (!fbUser) return;
        if (fbUser.email) setUserEmail(fbUser.email);
        setUserId(fbUser.uid);
        getStoredAvatar(fbUser.uid).then((stored) => {
          if (stored) setAvatar(stored);
        });
      };

      applyUser(auth.currentUser);
      unsubscribe = onAuthStateChanged(auth, applyUser);
    } catch { }

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeToAvatarUpdates((newAvatar) => {
      setAvatar(newAvatar);
    }, userId);

    return () => unsubscribe();
  }, [userId]);

  useEffect(() => {
    if (!showProfileMenu) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (
        profileRef.current &&
        !profileRef.current.contains(event.target as Node)
      ) {
        setShowProfileMenu(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setShowProfileMenu(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [showProfileMenu]);

  const handleSignOut = async () => {
    setLogoutError(null);
    setLoggingOut(true);

    const result = await performClientLogout({
      clearCaches: () => {
        clearNotificationCache();
        clearUserDataCache();
      },
      signOutFirebase: async () => {
        if (isFirebaseClientConfigured()) {
          const auth = getFirebaseAuth();
          await firebaseSignOut(auth);
        }
      },
    });

    if (!result.ok) {
      setLogoutError(result.error);
      setLoggingOut(false);
      return;
    }

    router.push("/login");
    router.refresh();
  };

  const isExpanded = isDesktop ? desktopSidebarOpen : mobileDrawerOpen;
  const totalCreditsAllowed = subscription
    ? Math.max(
      subscription.creditsRemaining,
      (subscription.monthlyCredits || 0) + (subscription.extraCredits || 0)
    )
    : 0;
  const isLowCredits = subscription
    ? subscription.tier === "FREE"
      ? subscription.creditsRemaining <= 2
      : subscription.creditsRemaining <= 20
    : false;

  return (
    <>
      <header className="sticky top-0 z-30 w-full min-h-[4rem] lg:min-h-[5rem] safe-header-px bg-background/95 md:bg-background/90 md:backdrop-blur-sm border-b border-border/40 flex items-center justify-between gap-2">
        {/* Left: Unified Hamburger Menu + Conditional Compact Brand Mark */}
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
          <button
            type="button"
            onClick={toggleMenu}
            aria-label="Toggle navigation menu"
            aria-expanded={isExpanded}
            className="shrink-0 w-11 h-11 md:w-10 md:h-10 rounded-lg border border-border/80 bg-card/60 flex items-center justify-center text-foreground hover:bg-accent hover:border-border-hover transition-colors"
          >
            <Menu className="w-5 h-5" />
          </button>

          <Link
            href="/dashboard"
            className={cn(
              "flex items-center gap-2 min-w-0 shrink-0",
              desktopSidebarOpen ? "lg:hidden" : "lg:flex"
            )}
          >
            <BrandLogo size={20} boxed />
            <span className="hidden min-[400px]:inline font-bold text-base sm:text-lg text-foreground truncate">
              {APP_NAME}
            </span>
          </Link>
        </div>

        {/* Right: Focus Pill, Credits Pill, Install App, Notification Center, Profile Menu */}
        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          {(isFocusRunning || isFocusPaused) && pathname !== "/focus" && (
            <Link
              href="/focus"
              aria-label={`Return to ${isFocusBreakMode ? "break" : "focus"} timer (${focusFormattedTime}${isFocusPaused ? ", paused" : ""})`}
              title={
                isFocusPaused
                  ? `${isFocusBreakMode ? "Break" : "Focus"} timer paused • Click to open`
                  : `${isFocusBreakMode ? "Break" : "Focus"} session running • Click to open`
              }
              className={cn(
                "px-2 py-1 sm:px-2.5 sm:py-1.5 rounded-lg border text-[11px] sm:text-label-sm font-mono tabular-nums tracking-tight font-semibold transition-colors flex items-center gap-1 sm:gap-1.5 shadow-sm whitespace-nowrap shrink-0",
                isFocusPaused
                  ? "border-amber-500/40 bg-amber-500/10 text-amber-400 hover:bg-amber-500/20"
                  : isFocusBreakMode
                    ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20"
                    : "border-primary/40 bg-primary/10 text-primary hover:bg-primary/20"
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "w-2 h-2 rounded-full shrink-0",
                  isFocusPaused
                    ? "bg-amber-400"
                    : isFocusBreakMode
                      ? "bg-emerald-400 animate-pulse"
                      : "bg-primary animate-pulse"
                )}
              />
              <span>{focusFormattedTime}</span>
            </Link>
          )}

          {subscription && (
            <Link
              href="/billing"
              className={cn(
                "px-2 py-1 sm:px-3 sm:py-1.5 rounded-lg border text-xs sm:text-label-sm font-semibold transition-colors flex items-center gap-1 sm:gap-1.5 shadow-sm whitespace-nowrap",
                subscription.creditsRemaining === 0
                  ? "border-destructive/50 bg-destructive/10 text-destructive hover:bg-destructive/20"
                  : isLowCredits
                    ? "border-warning/50 bg-warning/10 text-warning hover:bg-warning/20"
                    : "border-border bg-card text-foreground hover:border-primary/50"
              )}
              title="AI Credits Allowance • Click to manage"
            >
              <span
                className={
                  subscription.creditsRemaining === 0
                    ? "text-destructive font-bold"
                    : "text-primary font-bold"
                }
              >
                {subscription.creditsRemaining === 0 ? "⚠️" : "⚡"}
              </span>
              <span suppressHydrationWarning>
                {subscription.isAdmin ? (
                  "Unlimited"
                ) : (
                  <>
                    {subscription.creditsRemaining.toLocaleString()}
                    <span className="hidden sm:inline">
                      {" "}
                      / {totalCreditsAllowed.toLocaleString()}
                    </span>
                  </>
                )}
              </span>
              <span
                suppressHydrationWarning
                className={cn(
                  "hidden sm:inline-block text-[10px] px-1.5 py-0.5 rounded font-bold uppercase",
                  subscription.creditsRemaining === 0
                    ? "bg-destructive text-destructive-foreground font-black"
                    : isLowCredits
                      ? "bg-warning/20 text-warning font-black"
                      : "bg-primary/10 text-primary"
                )}
              >
                {subscription.creditsRemaining === 0
                  ? "LIMIT REACHED"
                  : subscription.isAdmin
                    ? "ADMIN"
                    : subscription.tier}
              </span>
            </Link>
          )}

          {isInstallable && !isStandalone && (
            <button
              type="button"
              onClick={installApp}
              aria-label="Install OUT-STAND App"
              className="flex items-center justify-center gap-1.5 w-11 h-11 sm:w-auto sm:h-10 sm:px-3 rounded-lg border border-primary/40 bg-primary/10 text-primary hover:bg-primary/20 text-label-sm font-semibold transition-colors whitespace-nowrap shrink-0"
              title="Install OUT-STAND App"
            >
              <AppIcon name="download" className="text-[18px]" />
              <span className="hidden sm:inline">Install App</span>
            </button>
          )}

          {/* Single Unified Notification Center */}
          <NotificationCenter
            userId={userId}
            variant="desktop"
            onOpen={() => setShowProfileMenu(false)}
          />

          {/* Single Profile Menu Button */}
          <div className="relative" ref={profileRef}>
            <button
              type="button"
              onClick={() => setShowProfileMenu((prev) => !prev)}
              className="w-11 h-11 md:w-10 md:h-10 rounded-full border border-border bg-surface-2 flex items-center justify-center hover:ring-2 hover:ring-primary/50 transition-all overflow-hidden p-0 shadow-sm"
              aria-label="User profile"
              aria-expanded={showProfileMenu}
            >
              <UserAvatar avatar={avatar} name={userName} size="md" />
            </button>

            {showProfileMenu && (
              <Card className="absolute right-0 mt-2 w-64 max-w-[calc(100vw-1.5rem)] p-4 shadow-xl z-50 border-border bg-card space-y-3">
                <div className="pb-3 border-b border-border flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full overflow-hidden border border-border shrink-0">
                    <UserAvatar avatar={avatar} name={userName} size="md" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-label-md font-bold text-foreground truncate">
                      {userName || "Student"}
                    </p>
                    <p className="text-label-sm text-muted-foreground truncate">
                      {userEmail || "Signed in"}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setShowAvatarModal(true);
                    setShowProfileMenu(false);
                  }}
                  className="w-full flex items-center justify-between text-body-sm text-foreground bg-surface-1 hover:bg-surface-2 border border-border/60 px-3 py-2 rounded-lg transition-colors group"
                >
                  <div className="flex items-center gap-2">
                    <AppIcon name="face" className="text-primary text-lg" />
                    <span className="font-semibold text-xs">Change Avatar</span>
                  </div>
                  <span className="text-[10px] text-muted-foreground group-hover:text-foreground transition-colors font-medium">
                    Edit
                  </span>
                </button>

                <Link
                  href="/billing"
                  onClick={() => setShowProfileMenu(false)}
                  className="flex items-center gap-2 text-body-sm text-muted-foreground hover:text-foreground transition-colors py-1.5"
                >
                  <AppIcon name="credit_card" className="text-lg" />
                  Billing & Credits
                </Link>
                <Link
                  href="/pricing"
                  onClick={() => setShowProfileMenu(false)}
                  className="flex items-center gap-2 text-body-sm text-muted-foreground hover:text-foreground transition-colors py-1.5"
                >
                  <AppIcon name="upgrade" className="text-lg" />
                  Plans & Pricing
                </Link>
                <Link
                  href="/settings"
                  onClick={() => setShowProfileMenu(false)}
                  className="flex items-center gap-2 text-body-sm text-muted-foreground hover:text-foreground transition-colors py-1.5"
                >
                  <AppIcon name="settings" className="text-lg" />
                  Settings & Preferences
                </Link>
                <div className="pt-2 border-t border-border space-y-2">
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={handleSignOut}
                    disabled={loggingOut}
                    className="w-full justify-start gap-2 !bg-[#DC2626] hover:!bg-[#B91C1C] !text-white font-semibold transition-colors shadow-sm"
                  >
                    <AppIcon name="logout" className="text-lg !text-white" />
                    {loggingOut ? "Signing out..." : "Sign Out"}
                  </Button>
                  {logoutError && (
                    <p
                      role="alert"
                      className="rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-2 text-[11px] leading-snug text-red-400"
                    >
                      {logoutError}
                    </p>
                  )}
                </div>
              </Card>
            )}
          </div>
        </div>
      </header>

      {/* Avatar Picker Modal */}
      <AvatarPickerModal
        isOpen={showAvatarModal}
        onClose={() => setShowAvatarModal(false)}
        currentAvatar={avatar}
        userName={userName}
        userId={userId}
        onAvatarSaved={(newAvatar) => setAvatar(newAvatar)}
      />
    </>
  );
}
