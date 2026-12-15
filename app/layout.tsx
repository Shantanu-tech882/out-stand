import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { PwaProvider } from "@/components/providers/pwa-provider";
import "./globals.css";
import "material-symbols/outlined.css";
import "katex/dist/katex.min.css";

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
};

export const metadata: Metadata = {
  title: "SmartStudy AI — Personalized Study Planner",
  description:
    "AI-powered personalized study planner for college and university students. Organize subjects, track progress, and optimize your study schedule.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "SmartStudy AI",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning className={hankenGrotesk.variable}>
      <body className="font-sans antialiased bg-background text-foreground min-h-screen">
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem
          disableTransitionOnChange
        >
          <PwaProvider>{children}</PwaProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
