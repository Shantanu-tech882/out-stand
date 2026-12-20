"use client";

import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  isFirebaseClientConfigured,
  getFirebaseAuth,
} from "@/lib/firebase/client";
import { onAuthStateChanged, signOut as firebaseSignOut } from "firebase/auth";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { AdjustScheduleModal } from "@/components/study/adjust-schedule-modal";
import { UserAvatar } from "@/components/ui/user-avatar";
import { AvatarPickerModal } from "@/components/ui/avatar-picker-modal";
import { clearNotificationCache } from "@/components/layout/notification-center";
import { clearUserDataCache } from "@/components/providers/user-data-provider";
import { usePwa } from "@/components/providers/pwa-provider";
import { isPaymentsEnabled } from "@/lib/billing/payments-config";
import { performClientLogout } from "@/lib/auth/client-logout";
import {
  getStoredAvatar,
  getStoredAvatarSync,
  subscribeToAvatarUpdates,
} from "@/lib/avatar-storage";

export default function SettingsPage() {
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const { isInstallable, isStandalone, installApp } = usePwa();
  const paymentsEnabled = isPaymentsEnabled();
  const [mounted, setMounted] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [userName, setUserName] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [university, setUniversity] = useState<string | null>(null);
  const [avatar, setAvatar] = useState<string | null>(null);
  const [isAvatarModalOpen, setIsAvatarModalOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);

  useEffect(() => {
    setMounted(true);

    let unsubscribe: (() => void) | undefined;
    if (isFirebaseClientConfigured()) {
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
      } catch {}
    }

    fetch("/api/onboarding")
      .then((res) => res.json())
      .then((data) => {
        if (data.profile) {
          setUserName(data.profile.name || null);
          setUniversity(data.profile.university || null);
        }
      })
      .catch(() => {});

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, []);

  useEffect(() => {
    const syncAvatar = getStoredAvatarSync(userId);
    if (syncAvatar) setAvatar(syncAvatar);

    const unsubscribe = subscribeToAvatarUpdates((newAvatar) => {
      setAvatar(newAvatar);
    }, userId);

    return () => unsubscribe();
  }, [userId]);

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

  const themes = [
    { value: "light", label: "Light", icon: "light_mode" },
    { value: "dark", label: "Obsidian Deep", icon: "dark_mode" },
    { value: "system", label: "System", icon: "contrast" },
  ] as const;

  return (
    <>
      <PageHeader
        title="Settings & Preferences"
        description="Manage your account, study commitment, and appearance themes."
      />

      <div className="max-w-2xl space-y-6">
        {/* Install App (visible only when browser marks app installable) */}
        {isInstallable && !isStandalone && (
          <Card className="p-6 border-primary/30 bg-primary/5 flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0">
              <h3 className="text-label-md font-bold text-foreground mb-1">
                Install OUT-STAND App
              </h3>
              <p className="text-body-sm text-muted-foreground">
                Add OUT-STAND to your home screen for full-screen access and offline fallback support.
              </p>
            </div>
            <Button
              type="button"
              onClick={installApp}
              className="gap-2 shrink-0 min-h-[44px]"
            >
              <span className="material-symbols-outlined text-[18px]">
                download
              </span>
              <span>Install App</span>
            </Button>
          </Card>
        )}

        {/* Appearance Theme */}
        <Card className="p-6 border-border bg-card">
          <h3 className="text-label-md font-bold text-foreground mb-1">
            Appearance & Theme
          </h3>
          <p className="text-body-sm text-muted-foreground mb-6">
            Select your visual interface theme.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {themes.map((t) => (
              <Button
                key={t.value}
                variant={mounted && theme === t.value ? "primary" : "secondary"}
                className="justify-start gap-3 h-12"
                onClick={() => setTheme(t.value)}
                aria-label={`Switch to ${t.label} theme`}
              >
                <span className="material-symbols-outlined text-[20px]">
                  {t.icon}
                </span>
                {t.label}
              </Button>
            ))}
          </div>
        </Card>

        {/* Study Availability & Preferences */}
        <Card className="p-6 border-border bg-card">
          <h3 className="text-label-md font-bold text-foreground mb-1">
            Study Availability & Schedule
          </h3>
          <p className="text-body-sm text-muted-foreground mb-4">
            Adjust your daily study time targets and preferred peak study period.
          </p>
          <Button
            variant="secondary"
            onClick={() => setIsScheduleModalOpen(true)}
            className="flex items-center gap-2"
          >
            <span className="material-symbols-outlined text-lg">
              schedule
            </span>
            Adjust Schedule Commitment
          </Button>
        </Card>

        {/* Subscription & AI Credits */}
        <Card className="p-6 border-border bg-card">
          <h3 className="text-label-md font-bold text-foreground mb-1">
            Subscription & AI Credits
          </h3>
          <p className="text-body-sm text-muted-foreground mb-4">
            Manage your active subscription plan, buy extra AI credits, or view AI credit usage.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/billing">
              <Button variant="secondary" className="gap-2">
                <span className="material-symbols-outlined text-lg">
                  account_balance_wallet
                </span>
                Billing & Credits
              </Button>
            </Link>
            {paymentsEnabled ? (
              <Link href="/pricing">
                <Button variant="primary" className="gap-2">
                  <span className="material-symbols-outlined text-lg">
                    upgrade
                  </span>
                  Upgrade Plan
                </Button>
              </Link>
            ) : (
              <Button variant="secondary" disabled className="gap-2">
                <span className="material-symbols-outlined text-lg">
                  upgrade
                </span>
                Temporarily Unavailable
              </Button>
            )}
            <Link href="/settings/ai-usage">
              <Button variant="secondary" className="gap-2">
                <span className="material-symbols-outlined text-lg">
                  analytics
                </span>
                AI Usage Analytics
              </Button>
            </Link>
          </div>
        </Card>

        {/* Account Info & Profile */}
        <Card className="p-6 border-border bg-card space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
            <div className="flex items-center gap-4">
              <UserAvatar avatar={avatar} name={userName} size="xl" />
              <div>
                <h3 className="text-label-md font-bold text-foreground">
                  {userName || "Student"}
                </h3>
                <p className="text-body-sm text-muted-foreground">
                  {userEmail || "Signed in"}
                </p>
                <p className="text-xs text-primary font-medium mt-0.5">
                  {avatar?.startsWith("preset:")
                    ? "Curated Preset Avatar"
                    : avatar?.startsWith("data:")
                    ? "Custom Uploaded Photo"
                    : "Default Initial Avatar"}
                </p>
              </div>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setIsAvatarModalOpen(true)}
              className="gap-1.5 shrink-0"
            >
              <span className="material-symbols-outlined text-base">face</span>
              <span>Change Avatar</span>
            </Button>
          </div>

          <div className="space-y-2 text-body-sm">
            <div className="flex justify-between py-2 border-b border-border/50">
              <span className="text-muted-foreground">Full Name:</span>
              <span className="text-foreground font-semibold">
                {userName || "Student"}
              </span>
            </div>
            <div className="flex justify-between py-2 border-b border-border/50">
              <span className="text-muted-foreground">College / University:</span>
              <span className="text-foreground font-semibold">
                {university || "Not set"}
              </span>
            </div>
            <div className="flex justify-between py-2 border-b border-border/50">
              <span className="text-muted-foreground">Account Email:</span>
              <span className="text-foreground font-semibold">
                {userEmail || "Loading..."}
              </span>
            </div>
          </div>

          <div className="pt-2 flex flex-wrap gap-3">
            <Link href="/onboarding?edit=true&from=settings">
              <Button variant="secondary" size="sm">
                Edit Onboarding Data
              </Button>
            </Link>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleSignOut}
              disabled={loggingOut}
              className="flex items-center gap-1 bg-red-600 hover:bg-red-700 text-white font-medium transition-colors shadow-sm"
            >
              <span className="material-symbols-outlined text-base">logout</span>
              {loggingOut ? "Signing out..." : "Sign Out"}
            </Button>
          </div>
          {logoutError && (
            <p
              role="alert"
              className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-400"
            >
              {logoutError}
            </p>
          )}
        </Card>
      </div>

      {/* Adjust Schedule Modal */}
      <AdjustScheduleModal
        isOpen={isScheduleModalOpen}
        onClose={() => setIsScheduleModalOpen(false)}
      />

      {/* Avatar Picker Modal */}
      <AvatarPickerModal
        isOpen={isAvatarModalOpen}
        onClose={() => setIsAvatarModalOpen(false)}
        currentAvatar={avatar}
        userName={userName}
        userId={userId}
        onAvatarSaved={(newAvatar) => setAvatar(newAvatar)}
      />
    </>
  );
}
