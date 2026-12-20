export default function TutorLoading() {
  return (
    <div className="flex flex-col min-h-[calc(100dvh-6rem)] lg:h-[calc(100dvh-6rem)] animate-pulse space-y-4">
      {/* Header Skeleton */}
      <div className="space-y-2">
        <div className="h-8 w-44 max-w-full bg-card border border-border/50 rounded-lg" />
        <div className="h-4 w-96 max-w-full bg-card/60 border border-border/30 rounded" />
      </div>

      {/* Control Bar Skeleton */}
      <div className="h-20 bg-card border border-border/50 rounded-2xl" />

      {/* Chat Area Skeleton */}
      <div className="flex-1 bg-card border border-border/50 rounded-2xl p-6 flex flex-col gap-4">
        <div className="h-16 w-3/4 bg-surface-1 border border-border/30 rounded-2xl" />
        <div className="h-16 w-2/3 bg-primary/10 border border-primary/20 rounded-2xl ml-auto" />
      </div>

      {/* Input Skeleton */}
      <div className="h-12 bg-card border border-border/50 rounded-xl" />
    </div>
  );
}
