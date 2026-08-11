export default function Loading() {
  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6">
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
        <span className="text-label-md font-medium text-muted-foreground">
          Loading SmartStudy AI...
        </span>
      </div>
    </div>
  );
}
