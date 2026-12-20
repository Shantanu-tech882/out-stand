export default function BillingLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="space-y-2">
        <div className="h-8 w-44 max-w-full bg-card border border-border/50 rounded-lg" />
        <div className="h-4 w-72 max-w-full bg-card/60 border border-border/30 rounded" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="h-48 bg-card border border-border/50 rounded-2xl" />
        <div className="h-48 bg-card border border-border/50 rounded-2xl" />
        <div className="h-48 bg-card border border-border/50 rounded-2xl" />
      </div>

      <div className="h-64 bg-card border border-border/50 rounded-2xl" />
    </div>
  );
}
