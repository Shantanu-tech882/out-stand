export default function SettingsLoading() {
  return (
    <div className="space-y-6 animate-pulse max-w-4xl">
      <div className="space-y-2">
        <div className="h-9 w-48 bg-card border border-border/50 rounded-xl" />
        <div className="h-5 w-80 max-w-full bg-card/60 border border-border/30 rounded-lg" />
      </div>
      {[1, 2, 3].map((i) => (
        <div key={i} className="h-44 bg-card border border-border/50 rounded-2xl p-6 space-y-4">
          <div className="h-6 w-52 bg-secondary/40 rounded-lg" />
          <div className="h-4 w-3/4 bg-secondary/30 rounded" />
          <div className="h-10 w-40 bg-secondary/40 rounded-xl" />
        </div>
      ))}
    </div>
  );
}
