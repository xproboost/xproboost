import { lazy, Suspense, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import Navbar from "@/components/landing/Navbar";
import HeroSection from "@/components/landing/HeroSection";
import GameMarquee from "@/components/landing/GameMarquee";
import LiveNotifications from "@/components/landing/LiveNotifications";
import StatsBar from "@/components/landing/StatsBar";
import GamesShowcase from "@/components/landing/GamesShowcase";
import ScrollProgress from "@/components/landing/ScrollProgress";
import ScrollToTop from "@/components/landing/ScrollToTop";
import FloatingCTA from "@/components/landing/FloatingCTA";

// Lazy-load below-the-fold sections to shrink initial bundle
const ServicesOverview = lazy(() => import("@/components/landing/ServicesOverview"));
const FeaturedPackages = lazy(() => import("@/components/landing/FeaturedPackages"));
const SpecialOffers = lazy(() => import("@/components/landing/SpecialOffers"));
const PricingComparison = lazy(() => import("@/components/landing/PricingComparison"));
const RecentOrders = lazy(() => import("@/components/landing/RecentOrders"));
const GuestOrderSection = lazy(() => import("@/components/landing/GuestOrderSection"));
const FeaturesSection = lazy(() => import("@/components/landing/FeaturesSection"));
const HowItWorks = lazy(() => import("@/components/landing/HowItWorks"));
const TrustBadges = lazy(() => import("@/components/landing/TrustBadges"));
const TopBoosters = lazy(() => import("@/components/landing/TopBoosters"));
const TestimonialsSection = lazy(() => import("@/components/landing/TestimonialsSection"));
const FAQSection = lazy(() => import("@/components/landing/FAQSection"));
const CTASection = lazy(() => import("@/components/landing/CTASection"));
const FooterSection = lazy(() => import("@/components/landing/FooterSection"));

const SectionFallback = () => (
  <div className="h-40 w-full flex items-center justify-center">
    <div className="h-6 w-6 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
  </div>
);

const Index = () => {
  const [gameNames, setGameNames] = useState<string[]>([
    "Brawl Stars", "Mobile Legends: Bang Bang", "Clash of Clans",
    "Clash Royale", "PUBG Mobile", "Squad Busters", "MO.CO",
  ]);

  useEffect(() => {
    supabase
      .from("games")
      .select("name")
      .eq("is_active", true)
      .then(({ data }) => {
        if (data && data.length > 0) setGameNames(data.map((g) => g.name));
      });
  }, []);

  const scrollToOrder = () => {
    document.getElementById("order")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div
      className="min-h-screen bg-background circuit-pattern relative overflow-hidden"
      dir="rtl"
    >
      <ScrollProgress />

      {/* Ambient effects */}
      <div className="fixed top-0 left-1/2 -translate-x-1/2 h-[500px] w-[800px] rounded-full bg-primary/4 blur-[150px] pointer-events-none" />
      <div className="fixed bottom-0 right-0 h-[300px] w-[300px] rounded-full bg-primary/3 blur-[100px] pointer-events-none" />
      <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-primary/20 to-transparent" />

      <Navbar onScrollToOrder={scrollToOrder} />
      <main>
        <HeroSection onScrollToOrder={scrollToOrder} />
        <GameMarquee gameNames={gameNames} />
        <LiveNotifications />
        <StatsBar />
        <GamesShowcase gameNames={gameNames} onScrollToOrder={scrollToOrder} />

        <Suspense fallback={<SectionFallback />}>
          <div id="services">
            <ServicesOverview onScrollToOrder={scrollToOrder} />
          </div>

          <FeaturedPackages onScrollToOrder={scrollToOrder} />
          <SpecialOffers onScrollToOrder={scrollToOrder} />
          <RecentOrders />

          <div id="order">
            <GuestOrderSection />
          </div>

          <PricingComparison onScrollToOrder={scrollToOrder} />
          <FeaturesSection />
          <HowItWorks />
          <TrustBadges />
          <TopBoosters />
          <TestimonialsSection />
          <FAQSection />
          <CTASection onScrollToOrder={scrollToOrder} />
          <FooterSection onScrollToOrder={scrollToOrder} />
        </Suspense>
      </main>

      <FloatingCTA />
      <ScrollToTop />
    </div>
  );
};

export default Index;
