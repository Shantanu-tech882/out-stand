"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { usePathname } from "next/navigation";
import { Sidebar } from "@/components/layout/sidebar";
import { MobileNav } from "@/components/layout/mobile-nav";
import { TopBar } from "@/components/layout/top-bar";
import {
  UserDataProvider,
  type InitialUserData,
} from "@/components/providers/user-data-provider";
import { FocusTimerProvider } from "@/components/providers/focus-timer-provider";

const SIDEBAR_STORAGE_KEY = "smartstudy_desktop_sidebar_open";
const DESKTOP_MEDIA_QUERY = "(min-width: 1024px)";

interface AppLayoutContextValue {
  desktopSidebarOpen: boolean;
  mobileDrawerOpen: boolean;
  isDesktop: boolean;
  toggleMenu: () => void;
  closeMobileDrawer: () => void;
}

const AppLayoutContext = createContext<AppLayoutContextValue>({
  desktopSidebarOpen: true,
  mobileDrawerOpen: false,
  isDesktop: true,
  toggleMenu: () => {},
  closeMobileDrawer: () => {},
});

export function useAppLayout() {
  return useContext(AppLayoutContext);
}

interface AppShellProps {
  children: React.ReactNode;
  initialUserData?: InitialUserData;
}

export function AppShell({ children, initialUserData }: AppShellProps) {
  const pathname = usePathname();
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [isDesktop, setIsDesktop] = useState(true);

  // Sync persisted desktop preference & media query state after mount (hydration-safe)
  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(SIDEBAR_STORAGE_KEY);
      if (stored === "false") {
        setDesktopSidebarOpen(false);
      } else if (stored === "true") {
        setDesktopSidebarOpen(true);
      }
    } catch {
      // Ignore storage access errors
    }

    const media = window.matchMedia(DESKTOP_MEDIA_QUERY);
    const updateMatches = (matches: boolean) => {
      setIsDesktop(matches);
      if (matches) {
        setMobileDrawerOpen(false);
      }
    };

    updateMatches(media.matches);
    const listener = (e: MediaQueryListEvent) => updateMatches(e.matches);
    media.addEventListener("change", listener);
    return () => media.removeEventListener("change", listener);
  }, []);

  // Automatically close mobile drawer on route navigation
  useEffect(() => {
    setMobileDrawerOpen(false);
  }, [pathname]);

  // Escape key dismissal & body scroll lock when mobile drawer is open
  useEffect(() => {
    if (!mobileDrawerOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileDrawerOpen(false);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [mobileDrawerOpen]);

  const toggleMenu = useCallback(() => {
    const currentlyDesktop =
      typeof window !== "undefined"
        ? window.matchMedia(DESKTOP_MEDIA_QUERY).matches
        : isDesktop;

    if (currentlyDesktop) {
      setDesktopSidebarOpen((prev) => {
        const next = !prev;
        try {
          window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
        } catch {
          // Ignore storage access errors
        }
        return next;
      });
    } else {
      setMobileDrawerOpen((prev) => !prev);
    }
  }, [isDesktop]);

  const closeMobileDrawer = useCallback(() => {
    setMobileDrawerOpen(false);
  }, []);

  return (
    <UserDataProvider initialData={initialUserData}>
      <FocusTimerProvider>
        <AppLayoutContext.Provider
          value={{
            desktopSidebarOpen,
            mobileDrawerOpen,
            isDesktop,
            toggleMenu,
            closeMobileDrawer,
          }}
        >
          <div className="flex min-h-dvh w-full bg-background overflow-x-clip">
            <Sidebar />
            <div className="flex-1 min-w-0 flex flex-col min-h-dvh transition-all duration-200 ease-in-out">
              <TopBar />
              <main className="flex-1 min-w-0 pb-[calc(5rem+env(safe-area-inset-bottom,0px))] md:pb-0">
                <div className="safe-main-px py-lg md:py-xl max-w-7xl w-full mx-auto">
                  {children}
                </div>
              </main>
            </div>
            <MobileNav />
          </div>
        </AppLayoutContext.Provider>
      </FocusTimerProvider>
    </UserDataProvider>
  );
}
