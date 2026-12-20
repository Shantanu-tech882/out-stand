import { BrandLogo } from "@/components/ui/brand-logo";

export default function AppLoading() {
  return (
    <div
      role="status"
      aria-label="Loading OUT-STAND"
      className="min-h-[65dvh] bg-[#0d1117]/60 rounded-2xl flex flex-col items-center justify-center p-6 gap-5"
    >
      <BrandLogo size={64} animated glow />
      <span className="text-xs font-semibold tracking-[0.28em] text-slate-400 uppercase">
        OUT-STAND
      </span>
      <div className="h-[2px] w-44 bg-slate-800/80 overflow-hidden rounded-full">
        <div className="h-full w-1/2 rounded-full bg-gradient-to-r from-transparent via-indigo-400 to-blue-400 outstand-progress-bar" />
      </div>
    </div>
  );
}
