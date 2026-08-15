export default function FlashcardsLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="flex justify-between items-center">
        <div className="space-y-2">
          <div className="h-8 w-44 bg-card border border-border/50 rounded-lg" />
          <div className="h-4 w-72 bg-card/60 border border-border/30 rounded" />
        </div>
        <div className="h-10 w-36 bg-card border border-border/50 rounded-lg" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-48 bg-card border border-border/50 rounded-2xl" />
        ))}
      </div>
    </div>
  );
}
