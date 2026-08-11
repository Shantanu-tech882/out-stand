import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center p-6 text-center">
      <div className="w-16 h-16 rounded-2xl bg-surface-1 flex items-center justify-center mb-6 border border-border text-muted-foreground">
        <span className="material-symbols-outlined text-[32px]">find_in_page</span>
      </div>
      <h1 className="text-4xl font-extrabold text-foreground mb-2">404</h1>
      <h2 className="text-xl font-semibold mb-2">Page Not Found</h2>
      <p className="text-muted-foreground max-w-md mb-6">
        The requested study resource or route does not exist or has been relocated.
      </p>
      <Link
        href="/dashboard"
        className="px-6 py-2.5 bg-primary text-primary-foreground font-semibold rounded-lg hover:bg-primary/90 transition-colors inline-flex items-center gap-2"
      >
        <span className="material-symbols-outlined text-[18px]">home</span>
        Back to Dashboard
      </Link>
    </div>
  );
}
