export default function DashboardLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      {/* Header Skeleton */}
      <div className="flex flex-wrap justify-between items-end gap-4">
        <div className="space-y-2">
          <div className="h-9 w-64 bg-card border border-border/50 rounded-xl" />
          <div className="h-5 w-80 bg-card/60 border border-border/30 rounded-lg" />
        </div>
        <div className="flex items-center gap-3">
          <div className="h-12 w-28 bg-card border border-border/50 rounded-xl" />
          <div className="h-12 w-24 bg-card border border-border/50 rounded-xl" />
          <div className="h-12 w-24 bg-card border border-border/50 rounded-xl" />
        </div>
      </div>

      {/* Quick Actions Skeleton */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-16 bg-card border border-border/50 rounded-xl" />
        ))}
      </div>

      {/* Main Grid Skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <div className="h-8 w-48 bg-card border border-border/50 rounded-lg" />
          <div className="h-80 bg-card border border-border/50 rounded-2xl" />
        </div>
        <div className="space-y-6">
          <div className="h-44 bg-card border border-border/50 rounded-2xl" />
          <div className="h-48 bg-card border border-border/50 rounded-2xl" />
        </div>
      </div>
    </div>
  );
}
