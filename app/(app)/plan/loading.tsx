export default function PlanLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="flex justify-between items-center">
        <div className="space-y-2">
          <div className="h-8 w-44 bg-card border border-border/50 rounded-lg" />
          <div className="h-4 w-80 bg-card/60 border border-border/30 rounded" />
        </div>
        <div className="h-10 w-36 bg-card border border-border/50 rounded-lg" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
        {[1, 2, 3, 4, 5, 6, 7].map((i) => (
          <div key={i} className="h-24 bg-card border border-border/50 rounded-xl" />
        ))}
      </div>

      <div className="h-80 bg-card border border-border/50 rounded-2xl" />
    </div>
  );
}
