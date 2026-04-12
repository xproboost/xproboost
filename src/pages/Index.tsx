import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import Navbar from "@/components/landing/Navbar";
import HeroSection from "@/components/landing/HeroSection";
import GameMarquee from "@/components/landing/GameMarquee";
import LiveNotifications from "@/components/landing/LiveNotifications";
import StatsBar from "@/components/landing/StatsBar";
import GamesShowcase from "@/components/landing/GamesShowcase";
import ServicesOverview from "@/components/landing/ServicesOverview";
import FeaturedPackages from "@/components/landing/FeaturedPackages";
import SpecialOffers from "@/components/landing/SpecialOffers";
import PricingComparison from "@/components/landing/PricingComparison";
import RecentOrders from "@/components/landing/RecentOrders";
import GuestOrderSection from "@/components/landing/GuestOrderSection";
import FeaturesSection from "@/components/landing/FeaturesSection";
import HowItWorks from "@/components/landing/HowItWorks";
import TrustBadges from "@/components/landing/TrustBadges";
import TopBoosters from "@/components/landing/TopBoosters";
import TestimonialsSection from "@/components/landing/TestimonialsSection";
import FAQSection from "@/components/landing/FAQSection";
import CTASection from "@/components/landing/CTASection";
import FooterSection from "@/components/landing/FooterSection";
import FloatingCTA from "@/components/landing/FloatingCTA";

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
      {/* Ambient effects */}
      <div className="fixed top-0 left-1/2 -translate-x-1/2 h-[500px] w-[800px] rounded-full bg-primary/4 blur-[150px] pointer-events-none" />
      <div className="fixed bottom-0 right-0 h-[300px] w-[300px] rounded-full bg-primary/3 blur-[100px] pointer-events-none" />
      <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-primary/20 to-transparent" />

      <Navbar onScrollToOrder={scrollToOrder} />
      <HeroSection onScrollToOrder={scrollToOrder} />
      <GameMarquee gameNames={gameNames} />
      <LiveNotifications />
      <StatsBar />
      <GamesShowcase gameNames={gameNames} onScrollToOrder={scrollToOrder} />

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
      <FloatingCTA />
    </div>
  );
};

export default Index;
