"use client";

import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function SettingsPage() {
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    setMounted(true);
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        setUserEmail(data.user.email || null);
      }
    });
  }, []);

  const handleSignOut = async () => {
    setLoggingOut(true);
    const supabase = createClient();
    await supabase.auth.signOut();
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
        title="Settings"
        description="Customize your SmartStudy AI experience."
      />

      <div className="max-w-2xl space-y-6">
        {/* Appearance */}
        <Card className="p-6">
          <h3 className="text-label-md text-foreground mb-1">Appearance</h3>
          <p className="text-body-sm text-muted-foreground mb-6">
            Choose your preferred color theme.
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

        {/* Account Info & Logout */}
        <Card className="p-6">
          <h3 className="text-label-md text-foreground mb-1">Account Profile</h3>
          <p className="text-body-sm text-muted-foreground mb-4">
            Signed in as:{" "}
            <span className="text-foreground font-semibold">
              {userEmail || "Loading..."}
            </span>
          </p>
          <Button
            variant="destructive"
            onClick={handleSignOut}
            disabled={loggingOut}
          >
            {loggingOut ? "Signing out..." : "Sign Out"}
          </Button>
        </Card>

        {/* About */}
        <Card className="p-6">
          <h3 className="text-label-md text-foreground mb-1">About</h3>
          <p className="text-body-sm text-muted-foreground">
            SmartStudy AI v0.2.0 — Phase 2 Auth & Onboarding
          </p>
        </Card>
      </div>
    </>
  );
}
