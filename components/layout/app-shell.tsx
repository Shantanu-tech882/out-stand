import { Sidebar } from "@/components/layout/sidebar";
import { MobileNav } from "@/components/layout/mobile-nav";
import { TopBar } from "@/components/layout/top-bar";
import { UserDataProvider } from "@/components/providers/user-data-provider";

interface AppShellProps {
  children: React.ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  return (
    <UserDataProvider>
      <div className="flex min-h-screen">
        <Sidebar />
        <main className="flex-1 md:ml-sidebar min-h-screen pb-24 md:pb-0">
          <TopBar />
          <div className="px-margin-mobile md:px-xxl py-lg md:py-xl max-w-container mx-auto">
            {children}
          </div>
        </main>
        <MobileNav />
      </div>
    </UserDataProvider>
  );
}
