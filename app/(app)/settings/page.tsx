"use client";

import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import {
  isFirebaseClientConfigured,
  getFirebaseAuth,
} from "@/lib/firebase/client";
import { signOut as firebaseSignOut } from "firebase/auth";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { AdjustScheduleModal } from "@/components/study/adjust-schedule-modal";

export default function SettingsPage() {
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [userName, setUserName] = useState<string | null>(null);
  const [university, setUniversity] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);

  useEffect(() => {
    setMounted(true);

    // 1. Check Firebase current user
    if (isFirebaseClientConfigured()) {
      try {
        const auth = getFirebaseAuth();
        if (auth.currentUser?.email) {
          setUserEmail(auth.currentUser.email);
        }
      } catch {}
    }

    // 2. Compatibility check: Supabase current user
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        setUserEmail((prev) => prev || data.user.email || null);
      }
    });

    fetch("/api/onboarding")
      .then((res) => res.json())
      .then((data) => {
        if (data.profile) {
          setUserName(data.profile.name || null);
          setUniversity(data.profile.university || null);
        }
      })
      .catch(() => {});
  }, []);

  const handleSignOut = async () => {
    setLoggingOut(true);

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
            Manage your active subscription plan, buy extra AI credits, or view token consumption history.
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
            <Link href="/pricing">
              <Button variant="primary" className="gap-2">
                <span className="material-symbols-outlined text-lg">
                  upgrade
                </span>
                Upgrade Plan
              </Button>
            </Link>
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
        <Card className="p-6 border-border bg-card space-y-4">
          <h3 className="text-label-md font-bold text-foreground mb-1">
            Account Profile
          </h3>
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
            <Link href="/onboarding">
              <Button variant="secondary" size="sm">
                Edit Onboarding Data
              </Button>
            </Link>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleSignOut}
              disabled={loggingOut}
              className="flex items-center gap-1"
            >
              <span className="material-symbols-outlined text-base">logout</span>
              {loggingOut ? "Signing out..." : "Sign Out"}
            </Button>
          </div>
        </Card>

        {/* Application Info */}
        <Card className="p-6 border-border bg-card">
          <h3 className="text-label-md font-bold text-foreground mb-1">
            About SmartStudy AI
          </h3>
          <p className="text-body-sm text-muted-foreground">
            SmartStudy AI v0.2.1 — SaaS Hardened Foundation (Phase 1 & Phase 2 Complete)
          </p>
        </Card>
      </div>

      {/* Adjust Schedule Modal */}
      <AdjustScheduleModal
        isOpen={isScheduleModalOpen}
        onClose={() => setIsScheduleModalOpen(false)}
      />
    </>
  );
}
