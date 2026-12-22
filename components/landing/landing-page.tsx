import { LandingNavbar } from "@/components/landing/landing-navbar";
import { HeroSection } from "@/components/landing/hero-section";
import { TutorDemoSection } from "@/components/landing/tutor-demo-section";
import { BentoFeaturesSection } from "@/components/landing/bento-features-section";
import { HowItWorksSection } from "@/components/landing/how-it-works-section";
import { PricingSection } from "@/components/landing/pricing-section";
import { LandingFooter } from "@/components/landing/landing-footer";

interface LandingPageProps {
  paymentsEnabled: boolean;
  isAuthenticated: boolean;
}

export function LandingPage({
  paymentsEnabled,
  isAuthenticated,
}: LandingPageProps) {
  return (
    <div
      style={{ colorScheme: "dark" }}
      className="landing-dark-root dark min-h-dvh bg-[#0B0D12] text-[#F5F7FA] overflow-x-clip selection:bg-primary/30 selection:text-foreground"
    >
      <LandingNavbar isAuthenticated={isAuthenticated} />
      <main>
        <HeroSection isAuthenticated={isAuthenticated} />
        <TutorDemoSection />
        <BentoFeaturesSection />
        <HowItWorksSection />
        <PricingSection
          paymentsEnabled={paymentsEnabled}
          isAuthenticated={isAuthenticated}
        />
      </main>
      <LandingFooter isAuthenticated={isAuthenticated} />
    </div>
  );
}
