export default function FlashcardsLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div className="space-y-2 max-w-full">
          <div className="h-8 w-44 max-w-full bg-card border border-border/50 rounded-lg" />
          <div className="h-4 w-72 max-w-full bg-card/60 border border-border/30 rounded" />
        </div>
        <div className="h-10 w-36 bg-card border border-border/50 rounded-lg shrink-0" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-48 bg-card border border-border/50 rounded-2xl" />
        ))}
      </div>
    </div>
  );
}
