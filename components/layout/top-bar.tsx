"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  isFirebaseClientConfigured,
  getFirebaseAuth,
} from "@/lib/firebase/client";
import { signOut as firebaseSignOut } from "firebase/auth";
import { APP_NAME } from "@smartstudy/shared";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { usePwa } from "@/components/providers/pwa-provider";
import { useUserData } from "@/components/providers/user-data-provider";
import { UserAvatar } from "@/components/ui/user-avatar";
import { AvatarPickerModal } from "@/components/ui/avatar-picker-modal";
import {
  getStoredAvatar,
  getStoredAvatarSync,
  subscribeToAvatarUpdates,
} from "@/lib/avatar-storage";

export function TopBar() {
  const router = useRouter();
  const { isInstallable, installApp } = usePwa();
  const { subscription, profile } = useUserData();
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showAvatarModal, setShowAvatarModal] = useState(false);
  const [avatar, setAvatar] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);

  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const userName = profile?.name || null;

  const userCheckedRef = useRef(false);

  useEffect(() => {
    // Hydration-safe initial avatar load on client after mount
    const storedSync = getStoredAvatarSync(userId);
    if (storedSync) setAvatar(storedSync);
  }, [userId]);

  useEffect(() => {
    if (userCheckedRef.current) return;
    userCheckedRef.current = true;

    // 1. Check Firebase current user
    if (isFirebaseClientConfigured()) {
      try {
        const auth = getFirebaseAuth();
        if (auth.currentUser) {
          if (auth.currentUser.email) setUserEmail(auth.currentUser.email);
          setUserId(auth.currentUser.uid);
          getStoredAvatar(auth.currentUser.uid).then((stored) => {
            if (stored) setAvatar(stored);
          });
          return;
        }
      } catch {}
    }

    // 2. Compatibility check: Supabase current user
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        setUserEmail(data.user.email || null);
        setUserId(data.user.id);
        getStoredAvatar(data.user.id).then((stored) => {
          if (stored) setAvatar(stored);
        });
      }
    });
  }, []);

  useEffect(() => {
    // Subscribe to live avatar changes across tabs/components
    const unsubscribe = subscribeToAvatarUpdates((newAvatar) => {
      setAvatar(newAvatar);
    }, userId);

    return () => unsubscribe();
  }, [userId]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        notifRef.current &&
        !notifRef.current.contains(event.target as Node)
      ) {
        setShowNotifications(false);
      }
      if (
        profileRef.current &&
        !profileRef.current.contains(event.target as Node)
      ) {
        setShowProfileMenu(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSignOut = async () => {
    // 1. Destroy server session cookie (__session)
    try {
      await fetch("/api/auth/session", { method: "DELETE" });
    } catch {}

    // 2. Sign out Firebase client if configured
    try {
      if (isFirebaseClientConfigured()) {
        const auth = getFirebaseAuth();
        await firebaseSignOut(auth);
      }
    } catch {}

    // 3. Sign out Supabase client for full cleanup
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
    } catch {}

    router.push("/login");
    router.refresh();
  };

  return (
    <>
      {/* Mobile Top Bar */}
      <header className="md:hidden flex justify-between items-center w-full px-margin-mobile h-16 bg-background border-b border-border z-30 sticky top-0">
        <h1 className="text-headline-md font-bold text-foreground">
          {APP_NAME}
        </h1>
        <div className="flex gap-3 items-center">
          {/* Notifications Button */}
          <div className="relative" ref={notifRef}>
            <button
              onClick={() => {
                setShowNotifications(!showNotifications);
                setShowProfileMenu(false);
              }}
              className="text-muted-foreground hover:text-foreground transition-colors p-1"
              aria-label="Notifications"
            >
              <span className="material-symbols-outlined text-2xl">
                notifications
              </span>
            </button>

            {showNotifications && (
              <Card className="absolute right-0 mt-2 w-80 p-4 shadow-xl z-50 border-border bg-card">
                <div className="flex justify-between items-center pb-2 border-b border-border mb-3">
                  <h4 className="text-label-md font-bold text-foreground">
                    Notifications
                  </h4>
                  <span className="text-label-sm text-muted-foreground">
                    Study Center
                  </span>
                </div>
                <div className="py-6 text-center text-body-sm text-muted-foreground">
                  <span className="material-symbols-outlined text-3xl mb-2 text-muted-foreground/60">
                    notifications_off
                  </span>
                  <p className="font-medium text-foreground">
                    No new notifications
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Study reminders will appear here when exams approach.
                  </p>
                </div>
              </Card>
            )}
          </div>

          {/* Profile Menu Button */}
          <div className="relative" ref={profileRef}>
            <button
              onClick={() => {
                setShowProfileMenu(!showProfileMenu);
                setShowNotifications(false);
              }}
              className="w-9 h-9 rounded-full border border-border bg-surface-2 flex items-center justify-center hover:ring-2 hover:ring-primary/50 transition-all overflow-hidden p-0"
              aria-label="Profile menu"
            >
              <UserAvatar avatar={avatar} name={userName} size="sm" />
            </button>

            {showProfileMenu && (
              <Card className="absolute right-0 mt-2 w-64 p-4 shadow-xl z-50 border-border bg-card space-y-3">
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
                    <span className="material-symbols-outlined text-primary text-lg">face</span>
                    <span className="font-semibold text-xs">Change Avatar</span>
                  </div>
                  <span className="text-[10px] text-muted-foreground group-hover:text-foreground transition-colors font-medium">Edit</span>
                </button>

                <Link
                  href="/billing"
                  onClick={() => setShowProfileMenu(false)}
                  className="flex items-center gap-2 text-body-sm text-muted-foreground hover:text-foreground transition-colors py-1.5"
                >
                  <span className="material-symbols-outlined text-lg">
                    credit_card
                  </span>
                  Billing & Credits
                </Link>
                <Link
                  href="/pricing"
                  onClick={() => setShowProfileMenu(false)}
                  className="flex items-center gap-2 text-body-sm text-muted-foreground hover:text-foreground transition-colors py-1.5"
                >
                  <span className="material-symbols-outlined text-lg">
                    upgrade
                  </span>
                  Plans & Pricing
                </Link>
                <Link
                  href="/settings"
                  onClick={() => setShowProfileMenu(false)}
                  className="flex items-center gap-2 text-body-sm text-muted-foreground hover:text-foreground transition-colors py-1.5"
                >
                  <span className="material-symbols-outlined text-lg">
                    settings
                  </span>
                  Settings & Preferences
                </Link>
                <div className="pt-2 border-t border-border">
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={handleSignOut}
                    className="w-full justify-start gap-2 !bg-[#DC2626] hover:!bg-[#B91C1C] !text-white font-semibold transition-colors shadow-sm"
                  >
                    <span className="material-symbols-outlined text-lg !text-white">
                      logout
                    </span>
                    Sign Out
                  </Button>
                </div>
              </Card>
            )}
          </div>
        </div>
      </header>

      {/* Desktop Top Bar */}
      <header className="hidden md:flex justify-between items-center w-full px-xxl h-20 z-30 sticky top-0 bg-background/90 backdrop-blur-sm border-b border-border/40">
        <div className="flex-1"></div>
        <div className="flex gap-4 items-center">
          {subscription && (
            <Link
              href="/billing"
              className={`px-3 py-1.5 rounded-lg border text-label-sm font-semibold transition-colors flex items-center gap-1.5 shadow-sm ${
                subscription.creditsRemaining === 0
                  ? "border-destructive/50 bg-destructive/10 text-destructive hover:bg-destructive/20"
                  : (subscription.tier === "FREE" ? subscription.creditsRemaining <= 2 : subscription.creditsRemaining <= 20)
                  ? "border-warning/50 bg-warning/10 text-warning hover:bg-warning/20"
                  : "border-border bg-card text-foreground hover:border-primary/50"
              }`}
              title="AI Credits Allowance • Click to manage"
            >
              <span className={subscription.creditsRemaining === 0 ? "text-destructive font-bold" : "text-primary font-bold"}>
                {subscription.creditsRemaining === 0 ? "⚠️" : "⚡"}
              </span>
              <span suppressHydrationWarning>
                {subscription.isAdmin
                  ? "Unlimited"
                  : `${subscription.creditsRemaining.toLocaleString()} / ${Math.max(
                      subscription.creditsRemaining,
                      (subscription.monthlyCredits || 0) + (subscription.extraCredits || 0)
                    ).toLocaleString()}`}
              </span>
              <span
                suppressHydrationWarning
                className={`text-[10px] px-1.5 py-0.5 rounded font-bold uppercase ${
                  subscription.creditsRemaining === 0
                    ? "bg-destructive text-destructive-foreground font-black"
                    : (subscription.tier === "FREE" ? subscription.creditsRemaining <= 2 : subscription.creditsRemaining <= 20)
                    ? "bg-warning/20 text-warning font-black"
                    : "bg-primary/10 text-primary"
                }`}
              >
                {subscription.creditsRemaining === 0
                  ? "LIMIT REACHED"
                  : subscription.isAdmin
                  ? "ADMIN"
                  : subscription.tier}
              </span>
            </Link>
          )}

          {isInstallable && (
            <button
              onClick={installApp}
              className="px-3 py-1.5 rounded-lg border border-primary/40 bg-primary/10 text-primary hover:bg-primary/20 text-label-sm font-semibold transition-colors flex items-center gap-1.5"
              title="Install SmartStudy AI App"
            >
              <span className="material-symbols-outlined text-[18px]">download</span>
              Install App
            </button>
          )}

          {/* Notifications Button */}
          <div className="relative" ref={notifRef}>
            <button
              onClick={() => {
                setShowNotifications(!showNotifications);
                setShowProfileMenu(false);
              }}
              className="w-10 h-10 rounded-full border border-border flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-accent transition-colors relative"
              aria-label="Notifications"
            >
              <span className="material-symbols-outlined">notifications</span>
            </button>

            {showNotifications && (
              <Card className="absolute right-0 mt-2 w-80 p-4 shadow-xl z-50 border-border bg-card">
                <div className="flex justify-between items-center pb-2 border-b border-border mb-3">
                  <h4 className="text-label-md font-bold text-foreground">
                    Notifications
                  </h4>
                  <span className="text-label-sm text-primary">All caught up</span>
                </div>
                <div className="py-6 text-center text-body-sm text-muted-foreground">
                  <span className="material-symbols-outlined text-3xl mb-2 text-muted-foreground/60">
                    notifications_off
                  </span>
                  <p className="font-medium text-foreground">
                    No unread notifications
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Session reminders and exam countdown alerts will display here.
                  </p>
                </div>
              </Card>
            )}
          </div>

          {/* Profile Menu Button */}
          <div className="relative" ref={profileRef}>
            <button
              onClick={() => {
                setShowProfileMenu(!showProfileMenu);
                setShowNotifications(false);
              }}
              className="w-10 h-10 rounded-full border border-border bg-surface-2 flex items-center justify-center hover:ring-2 hover:ring-primary/50 transition-all overflow-hidden p-0 shadow-sm"
              aria-label="User profile"
            >
              <UserAvatar avatar={avatar} name={userName} size="md" />
            </button>

            {showProfileMenu && (
              <Card className="absolute right-0 mt-2 w-64 p-4 shadow-xl z-50 border-border bg-card space-y-3">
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
                    <span className="material-symbols-outlined text-primary text-lg">face</span>
                    <span className="font-semibold text-xs">Change Avatar</span>
                  </div>
                  <span className="text-[10px] text-muted-foreground group-hover:text-foreground transition-colors font-medium">Edit</span>
                </button>

                <Link
                  href="/billing"
                  onClick={() => setShowProfileMenu(false)}
                  className="flex items-center gap-2 text-body-sm text-muted-foreground hover:text-foreground transition-colors py-1.5"
                >
                  <span className="material-symbols-outlined text-lg">
                    credit_card
                  </span>
                  Billing & Credits
                </Link>
                <Link
                  href="/pricing"
                  onClick={() => setShowProfileMenu(false)}
                  className="flex items-center gap-2 text-body-sm text-muted-foreground hover:text-foreground transition-colors py-1.5"
                >
                  <span className="material-symbols-outlined text-lg">
                    upgrade
                  </span>
                  Plans & Pricing
                </Link>
                <Link
                  href="/settings"
                  onClick={() => setShowProfileMenu(false)}
                  className="flex items-center gap-2 text-body-sm text-muted-foreground hover:text-foreground transition-colors py-1.5"
                >
                  <span className="material-symbols-outlined text-lg">
                    settings
                  </span>
                  Settings & Preferences
                </Link>
                <div className="pt-2 border-t border-border">
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={handleSignOut}
                    className="w-full justify-start gap-2 !bg-[#DC2626] hover:!bg-[#B91C1C] !text-white font-semibold transition-colors shadow-sm"
                  >
                    <span className="material-symbols-outlined text-lg !text-white">
                      logout
                    </span>
                    Sign Out
                  </Button>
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
