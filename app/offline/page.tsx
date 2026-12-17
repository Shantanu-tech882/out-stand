"use client";

import { useSyncExternalStore } from "react";
import { AquariumErrorShell } from "@/components/errors/aquarium-error-shell";

function subscribeToConnectivity(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }
  window.addEventListener("online", onStoreChange);
  window.addEventListener("offline", onStoreChange);
  return () => {
    window.removeEventListener("online", onStoreChange);
    window.removeEventListener("offline", onStoreChange);
  };
}

function getOnlineSnapshot(): boolean {
  if (typeof navigator === "undefined") {
    return false;
  }
  return navigator.onLine;
}

function getServerOfflineSnapshot(): boolean {
  return false;
}

export default function OfflinePage() {
  const isOnline = useSyncExternalStore(
    subscribeToConnectivity,
    getOnlineSnapshot,
    getServerOfflineSnapshot
  );

  if (isOnline) {
    return (
      <AquariumErrorShell
        badge="Connection Restored"
        badgeTone="emerald"
        title="You're back online."
        description="Your internet connection has been restored. Reconnect now to continue syncing your OUT-STAND study schedule and tasks."
        actions={[
          {
            label: "Reconnect Now",
            href: "/dashboard",
            variant: "primary",
          },
          {
            label: "Try Again",
            onClick: () => {
              if (typeof window !== "undefined") {
                window.location.reload();
              }
            },
            variant: "secondary",
          },
        ]}
      />
    );
  }

  return (
    <AquariumErrorShell
      badge="OFFLINE"
      badgeTone="amber"
      title="You're currently offline."
      description="No internet connection detected. Play with the tank while you wait—we'll detect automatically when you're back online."
      actions={[
        {
          label: "Try Again",
          onClick: () => {
            if (typeof window !== "undefined") {
              window.location.reload();
            }
          },
          variant: "primary",
        },
      ]}
    />
  );
}
