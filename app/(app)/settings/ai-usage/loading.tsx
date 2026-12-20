export default function AIUsageLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="space-y-2">
        <div className="h-8 w-48 max-w-full bg-card border border-border/50 rounded-lg" />
        <div className="h-4 w-80 max-w-full bg-card/60 border border-border/30 rounded" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="h-36 bg-card border border-border/50 rounded-2xl" />
        <div className="h-36 bg-card border border-border/50 rounded-2xl" />
        <div className="h-36 bg-card border border-border/50 rounded-2xl" />
      </div>

      <div className="h-72 bg-card border border-border/50 rounded-2xl" />
    </div>
  );
}
