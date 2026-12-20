"use client";

import { createContext, useContext, useEffect, useState, ReactNode } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface PwaContextType {
  isInstallable: boolean;
  installApp: () => Promise<void>;
  isStandalone: boolean;
}

const PwaContext = createContext<PwaContextType>({
  isInstallable: false,
  installApp: async () => {},
  isStandalone: false,
});

export function PwaProvider({ children }: { children: ReactNode }) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstallable, setIsInstallable] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);

  useEffect(() => {
    // Service Worker: production-only registration
    // In development, Webpack HMR generates new chunk IDs on every change.
    // A cache-first SW would serve stale /_next/static/ JS, causing
    // "Cannot read properties of undefined (reading 'call')" at runtime.
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      if (process.env.NODE_ENV === "production") {
        navigator.serviceWorker
          .register("/sw.js", { scope: "/" })
          .catch((err) => {
            console.warn("[PWA] Service worker registration failed:", err);
          });
      } else {
        // Development: unregister any stale SW to prevent cached chunk conflicts
        navigator.serviceWorker.getRegistrations().then((registrations) => {
          registrations.forEach((r) => r.unregister());
        });
      }
    }

    // Detect standalone display mode and react to changes
    const standaloneQuery =
      typeof window !== "undefined"
        ? window.matchMedia("(display-mode: standalone)")
        : null;

    const updateStandalone = () => {
      if (typeof window === "undefined") return;
      const isStandaloneMode =
        Boolean(standaloneQuery?.matches) ||
        (navigator as unknown as { standalone?: boolean }).standalone === true;
      setIsStandalone(isStandaloneMode);
      if (isStandaloneMode) {
        setIsInstallable(false);
        setDeferredPrompt(null);
      }
    };

    updateStandalone();
    standaloneQuery?.addEventListener("change", updateStandalone);

    // Listen for native install prompt
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setIsInstallable(true);
    };

    const handleAppInstalled = () => {
      setIsStandalone(true);
      setIsInstallable(false);
      setDeferredPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      standaloneQuery?.removeEventListener("change", updateStandalone);
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const installApp = async () => {
    if (!deferredPrompt) return;
    try {
      await deferredPrompt.prompt();
      await deferredPrompt.userChoice;
    } finally {
      // Chromium allows prompt() only once per beforeinstallprompt event.
      setIsInstallable(false);
      setDeferredPrompt(null);
    }
  };

  return (
    <PwaContext.Provider value={{ isInstallable, installApp, isStandalone }}>
      {children}
    </PwaContext.Provider>
  );
}

export function usePwa() {
  return useContext(PwaContext);
}
