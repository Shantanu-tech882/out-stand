import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { PwaProvider } from "@/components/providers/pwa-provider";
import {
  ReloadLoader,
  RELOAD_BOOTSTRAP_SCRIPT,
} from "@/components/layout/reload-loader";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import "./globals.css";

const hankenGrotesk = localFont({
  src: "./fonts/HankenGrotesk-Variable.woff2",
  variable: "--font-hanken-grotesk",
  display: "swap",
  weight: "400 700",
});

export const viewport: Viewport = {
  themeColor: "#0f1319",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL?.trim() || "https://out-stand.vercel.app"
  ),
  title: {
    default: "OUT-STAND — Personalized Study Planner",
    template: "%s | OUT-STAND",
  },
  applicationName: "OUT-STAND",
  description:
    "AI-powered personalized study planner for school, college, and university students. Organize subjects, track progress, and optimize your study schedule.",
  openGraph: {
    url: "/",
    title: "OUT-STAND — Personalized Study Planner",
    description:
      "AI-powered personalized study planner for school, college, and university students. Organize subjects, track progress, and optimize your study schedule.",
    siteName: "OUT-STAND",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "OUT-STAND — Personalized Study Planner",
    description:
      "AI-powered personalized study planner for school, college, and university students.",
  },
  icons: {
    icon: [
      { url: "/icon.svg?v=4", type: "image/svg+xml" },
      { url: "/icon-192.png?v=4", sizes: "192x192", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png?v=4", sizes: "180x180", type: "image/png" }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "OUT-STAND",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning className={hankenGrotesk.variable}>
      <body className="font-sans antialiased bg-background text-foreground min-h-dvh overflow-x-clip">
        <script dangerouslySetInnerHTML={{ __html: RELOAD_BOOTSTRAP_SCRIPT }} />
        <ReloadLoader />
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem
          disableTransitionOnChange
        >
          <PwaProvider>{children}</PwaProvider>
        </ThemeProvider>
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
