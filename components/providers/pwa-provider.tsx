"use client";

import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { IosInstallModal } from "@/components/pwa/ios-install-modal";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export type PwaInstallMethod = "native" | "ios" | null;

interface PwaContextType {
  isInstallable: boolean;
  installMethod: PwaInstallMethod;
  installApp: () => Promise<void>;
  isStandalone: boolean;
}

const PwaContext = createContext<PwaContextType>({
  isInstallable: false,
  installMethod: null,
  installApp: async () => {},
  isStandalone: false,
});

function isIosOrIpadOs(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return false;
  }
  const ua = navigator.userAgent || "";
  const isLegacyIos = /iPad|iPhone|iPod/i.test(ua);
  // iPadOS 13+ uses a desktop Macintosh userAgent string with multi-touch input
  const isIpadOsDesktopUa =
    /Macintosh/i.test(ua) &&
    typeof navigator.maxTouchPoints === "number" &&
    navigator.maxTouchPoints > 1;
  return (
    (isLegacyIos || isIpadOsDesktopUa) &&
    !(window as unknown as { MSStream?: unknown }).MSStream
  );
}

export function PwaProvider({ children }: { children: ReactNode }) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installMethod, setInstallMethod] = useState<PwaInstallMethod>(null);
  const [isInstallable, setIsInstallable] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [isIosGuideOpen, setIsIosGuideOpen] = useState(false);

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

    const iosBrowser = isIosOrIpadOs();

    const updateStandalone = () => {
      if (typeof window === "undefined") return;
      const isStandaloneMode =
        Boolean(standaloneQuery?.matches) ||
        (navigator as unknown as { standalone?: boolean }).standalone === true;
      setIsStandalone(isStandaloneMode);
      if (isStandaloneMode) {
        setIsInstallable(false);
        setInstallMethod(null);
        setDeferredPrompt(null);
        setIsIosGuideOpen(false);
      } else if (iosBrowser) {
        setInstallMethod((prev) => (prev === "native" ? "native" : "ios"));
        setIsInstallable(true);
      }
    };

    updateStandalone();
    standaloneQuery?.addEventListener("change", updateStandalone);

    // Listen for native install prompt
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setInstallMethod("native");
      setIsInstallable(true);
      setIsIosGuideOpen(false);
    };

    const handleAppInstalled = () => {
      setIsStandalone(true);
      setIsInstallable(false);
      setInstallMethod(null);
      setDeferredPrompt(null);
      setIsIosGuideOpen(false);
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
    if (deferredPrompt) {
      try {
        await deferredPrompt.prompt();
        await deferredPrompt.userChoice;
      } finally {
        // Chromium allows prompt() only once per beforeinstallprompt event.
        setIsInstallable(false);
        setInstallMethod(null);
        setDeferredPrompt(null);
      }
      return;
    }

    if (installMethod === "ios" && !isStandalone) {
      setIsIosGuideOpen(true);
    }
  };

  return (
    <PwaContext.Provider
      value={{ isInstallable, installMethod, installApp, isStandalone }}
    >
      {children}
      <IosInstallModal
        open={isIosGuideOpen && !isStandalone}
        onClose={() => setIsIosGuideOpen(false)}
      />
    </PwaContext.Provider>
  );
}

export function usePwa() {
  return useContext(PwaContext);
}
