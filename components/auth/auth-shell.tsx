import type { ReactNode } from "react";
import { APP_NAME, APP_TAGLINE } from "@smartstudy/shared";
import { Card } from "@/components/ui/card";
import { BrandLogo } from "@/components/ui/brand-logo";
import { InstallAppButton } from "@/components/pwa/install-app-button";

export const AUTH_LABEL_CLASS = "block text-label-md text-slate-200";

export const AUTH_INPUT_CLASS =
  "w-full px-4 py-3 rounded-lg bg-slate-900/60 border border-white/15 text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-400/70 focus:border-blue-400/50 transition-colors";

export const AUTH_ERROR_CLASS =
  "mb-6 p-4 rounded-lg bg-red-500/15 border border-red-400/30 text-red-200 text-body-sm";

export const AUTH_FIELD_ERROR_CLASS = "text-label-sm text-red-300 mt-1";

export const AUTH_LINK_CLASS =
  "text-blue-400 hover:text-blue-300 font-medium hover:underline transition-colors";

/**
 * Shared centering container, brand header, and glassmorphic card surface for
 * all authentication routes (`/login`, `/signup`, `/forgot-password`, `/reset-password`).
 */
export function AuthPageShell({ children }: { children: ReactNode }) {
  return (
    <div className="relative min-h-dvh w-full flex flex-col justify-center items-center px-margin-mobile py-xl">
      <div className="relative z-10 w-full max-w-md space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <BrandLogo
            size={38}
            boxed
            boxClassName="rounded-2xl p-2 mb-2 shadow-lg shadow-indigo-500/15"
          />
          <h1 className="text-headline-lg font-bold text-white drop-shadow-md">
            {APP_NAME}
          </h1>
          <p className="text-body-md text-zinc-200 drop-shadow">{APP_TAGLINE}</p>
        </div>

        {/* Smoked Glassmorphic Card */}
        <Card className="p-8 bg-slate-950/65 backdrop-blur-xl border-white/15 text-slate-100 shadow-2xl">
          {children}
        </Card>

        {/* Subtle PWA Install trigger on mobile/desktop auth views when eligible */}
        <div className="flex justify-center">
          <InstallAppButton />
        </div>
      </div>
    </div>
  );
}

