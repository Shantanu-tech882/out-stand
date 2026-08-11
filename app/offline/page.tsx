import Link from "next/link";

export default function OfflinePage() {
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center p-6 text-center">
      <div className="w-16 h-16 rounded-2xl bg-surface-1 flex items-center justify-center mb-6 border border-border text-muted-foreground">
        <span className="material-symbols-outlined text-[32px]">wifi_off</span>
      </div>
      <h1 className="text-2xl font-bold mb-2">You are currently offline</h1>
      <p className="text-muted-foreground max-w-md mb-6">
        SmartStudy AI requires an active internet connection to synchronize your study schedule and study tasks securely.
      </p>
      <Link
        href="/dashboard"
        className="px-6 py-2.5 bg-primary text-primary-foreground font-semibold rounded-lg hover:bg-primary/90 transition-colors inline-flex items-center gap-2"
      >
        <span className="material-symbols-outlined text-[18px]">refresh</span>
        Retry Connection
      </Link>
    </div>
  );
}
