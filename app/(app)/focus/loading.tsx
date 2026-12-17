export default function FocusLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="space-y-2">
        <div className="h-9 w-56 bg-card border border-border/50 rounded-xl" />
        <div className="h-5 w-72 bg-card/60 border border-border/30 rounded-lg" />
      </div>
      <div className="max-w-2xl mx-auto bg-card border border-border/50 rounded-2xl p-8 space-y-6">
        <div className="flex justify-center gap-3">
          <div className="h-10 w-28 bg-secondary/40 rounded-xl" />
          <div className="h-10 w-28 bg-secondary/40 rounded-xl" />
        </div>
        <div className="h-44 w-44 mx-auto rounded-full bg-secondary/30 border border-border/40" />
        <div className="h-12 w-full bg-secondary/40 rounded-xl" />
        <div className="flex justify-center gap-3">
          <div className="h-11 w-32 bg-secondary/40 rounded-xl" />
          <div className="h-11 w-24 bg-secondary/30 rounded-xl" />
        </div>
      </div>
    </div>
  );
}
