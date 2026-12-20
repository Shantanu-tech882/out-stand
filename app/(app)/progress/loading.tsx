export default function ProgressLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="space-y-2">
        <div className="h-8 w-48 max-w-full bg-card border border-border/50 rounded-lg" />
        <div className="h-4 w-80 max-w-full bg-card/60 border border-border/30 rounded" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-28 bg-card border border-border/50 rounded-2xl" />
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="h-64 bg-card border border-border/50 rounded-2xl" />
        <div className="h-64 bg-card border border-border/50 rounded-2xl" />
      </div>
    </div>
  );
}
