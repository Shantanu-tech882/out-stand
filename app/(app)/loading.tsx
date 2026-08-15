export default function AppLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="flex justify-between items-center">
        <div className="space-y-2">
          <div className="h-8 w-48 bg-card border border-border/50 rounded-lg" />
          <div className="h-4 w-72 bg-card/60 border border-border/30 rounded" />
        </div>
        <div className="h-10 w-32 bg-card border border-border/50 rounded-lg" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="h-36 bg-card border border-border/50 rounded-2xl md:col-span-2" />
        <div className="h-36 bg-card border border-border/50 rounded-2xl" />
      </div>

      <div className="h-64 bg-card border border-border/50 rounded-2xl" />
    </div>
  );
}
