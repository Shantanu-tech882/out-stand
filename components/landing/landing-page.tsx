import { LandingNavbar } from "@/components/landing/landing-navbar";
import { HeroSection } from "@/components/landing/hero-section";
import { TutorDemoSection } from "@/components/landing/tutor-demo-section";
import { BentoFeaturesSection } from "@/components/landing/bento-features-section";
import { HowItWorksSection } from "@/components/landing/how-it-works-section";
import { PricingSection } from "@/components/landing/pricing-section";
import { LandingFooter } from "@/components/landing/landing-footer";

interface LandingPageProps {
  paymentsEnabled: boolean;
}

export function LandingPage({ paymentsEnabled }: LandingPageProps) {
  return (
    <div
      style={{ colorScheme: "dark" }}
      className="dark min-h-dvh bg-background text-foreground overflow-x-clip selection:bg-primary/30 selection:text-foreground"
    >
      <LandingNavbar />
      <main>
        <HeroSection />
        <TutorDemoSection />
        <BentoFeaturesSection />
        <HowItWorksSection />
        <PricingSection paymentsEnabled={paymentsEnabled} />
      </main>
      <LandingFooter />
    </div>
  );
}
