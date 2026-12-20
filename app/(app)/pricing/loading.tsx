export default function PricingLoading() {
  return (
    <div className="space-y-8 animate-pulse">
      <div className="text-center space-y-3 max-w-2xl mx-auto">
        <div className="h-9 w-72 mx-auto bg-card border border-border/50 rounded-xl" />
        <div className="h-5 w-96 max-w-full mx-auto bg-card/60 border border-border/30 rounded-lg" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 lg:gap-6 pt-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-96 bg-card border border-border/50 rounded-2xl p-6 space-y-4">
            <div className="h-6 w-32 bg-secondary/40 rounded-lg" />
            <div className="h-10 w-24 bg-secondary/30 rounded-lg" />
            <div className="space-y-2 pt-2">
              <div className="h-4 w-full bg-secondary/30 rounded" />
              <div className="h-4 w-5/6 bg-secondary/30 rounded" />
              <div className="h-4 w-4/5 bg-secondary/30 rounded" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
