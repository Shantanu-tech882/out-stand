export default function SubjectDetailLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="flex flex-wrap justify-between items-center gap-4">
        <div className="space-y-2">
          <div className="h-4 w-32 bg-card/60 border border-border/30 rounded" />
          <div className="h-9 w-64 bg-card border border-border/50 rounded-xl" />
        </div>
        <div className="h-10 w-36 bg-card border border-border/50 rounded-xl" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-24 bg-card border border-border/50 rounded-2xl" />
        ))}
      </div>
      <div className="space-y-3">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-20 bg-card border border-border/50 rounded-xl" />
        ))}
      </div>
    </div>
  );
}
