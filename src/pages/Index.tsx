import { lazy, Suspense, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import Navbar from "@/components/landing/Navbar";
import AnnouncementBar from "@/components/landing/AnnouncementBar";
import HeroSection from "@/components/landing/HeroSection";
import GameMarquee from "@/components/landing/GameMarquee";
import StatsBar from "@/components/landing/StatsBar";
import GamesShowcase from "@/components/landing/GamesShowcase";
import ScrollProgress from "@/components/landing/ScrollProgress";
import ScrollToTop from "@/components/landing/ScrollToTop";
import FloatingCTA from "@/components/landing/FloatingCTA";
import SectionDivider from "@/components/landing/SectionDivider";

// Lazy-load below-the-fold sections
const LiveNotifications = lazy(() => import("@/components/landing/LiveNotifications"));
const ServicesOverview = lazy(() => import("@/components/landing/ServicesOverview"));
const HowItWorks = lazy(() => import("@/components/landing/HowItWorks"));
const FeaturedPackages = lazy(() => import("@/components/landing/FeaturedPackages"));
const SpecialOffers = lazy(() => import("@/components/landing/SpecialOffers"));
const GuestOrderSection = lazy(() => import("@/components/landing/GuestOrderSection"));
const PricingComparison = lazy(() => import("@/components/landing/PricingComparison"));
const FeaturesSection = lazy(() => import("@/components/landing/FeaturesSection"));
const TopBoosters = lazy(() => import("@/components/landing/TopBoosters"));
const TrustBadges = lazy(() => import("@/components/landing/TrustBadges"));
const RecentOrders = lazy(() => import("@/components/landing/RecentOrders"));
const TestimonialsSection = lazy(() => import("@/components/landing/TestimonialsSection"));
const FAQSection = lazy(() => import("@/components/landing/FAQSection"));
const CTASection = lazy(() => import("@/components/landing/CTASection"));
const FooterSection = lazy(() => import("@/components/landing/FooterSection"));
const CaseStudies = lazy(() => import("@/components/landing/CaseStudies"));
const BlogUpdates = lazy(() => import("@/components/landing/BlogUpdates"));
const LiveSupportCTA = lazy(() => import("@/components/landing/LiveSupportCTA"));
const BeforeAfterShowcase = lazy(() => import("@/components/landing/BeforeAfterShowcase"));
const AchievementsCounter = lazy(() => import("@/components/landing/AchievementsCounter"));
const PartnersMarquee = lazy(() => import("@/components/landing/PartnersMarquee"));
const QuickOrderPill = lazy(() => import("@/components/landing/QuickOrderPill"));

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
    import("@/lib/gameImages").then(({ registerGameMedia }) => {
      supabase
        .from("games")
        .select("name, image_url, banner_url")
        .eq("is_active", true)
        .then(({ data }) => {
          if (data && data.length > 0) {
            registerGameMedia(data as any);
            setGameNames(data.map((g: any) => g.name));
          }
        });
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

      <AnnouncementBar />
      <Navbar onScrollToOrder={scrollToOrder} />
      <main>
        {/* 1. Hero — first impression */}
        <HeroSection onScrollToOrder={scrollToOrder} />

        {/* 2. Game marquee — instant breadth signal */}
        <GameMarquee gameNames={gameNames} />

        {/* 3. Stats — credibility */}
        <StatsBar />

        <SectionDivider variant="gradient" />

        {/* 4. Services overview — what we offer */}
        <Suspense fallback={<SectionFallback />}>
          <div id="services">
            <ServicesOverview onScrollToOrder={scrollToOrder} />
          </div>
        </Suspense>

        {/* 5. Games showcase — browse & filter */}
        <GamesShowcase gameNames={gameNames} onScrollToOrder={scrollToOrder} />

        <SectionDivider variant="dots" />

        {/* 6. How it works — educate before asking to order */}
        <Suspense fallback={<SectionFallback />}>
          <HowItWorks />
        </Suspense>

        {/* 7. Featured packages */}
        <Suspense fallback={<SectionFallback />}>
          <FeaturedPackages onScrollToOrder={scrollToOrder} />
        </Suspense>

        {/* 7b. Before/After showcase */}
        <Suspense fallback={<SectionFallback />}>
          <BeforeAfterShowcase onScrollToOrder={scrollToOrder} />
        </Suspense>

        {/* 8. Special offers */}
        <Suspense fallback={<SectionFallback />}>
          <SpecialOffers onScrollToOrder={scrollToOrder} />
        </Suspense>


        <SectionDivider variant="gradient" />

        {/* 9. Guest order — primary conversion */}
        <Suspense fallback={<SectionFallback />}>
          <div id="order">
            <GuestOrderSection />
          </div>
        </Suspense>

        {/* 10. Pricing comparison vs competitors */}
        <Suspense fallback={<SectionFallback />}>
          <PricingComparison onScrollToOrder={scrollToOrder} />
        </Suspense>

        {/* 10b. Case Studies — proof of results */}
        <Suspense fallback={<SectionFallback />}>
          <CaseStudies onScrollToOrder={scrollToOrder} />
        </Suspense>

        <SectionDivider variant="dots" />

        {/* 11. Why us — features banner */}
        <Suspense fallback={<SectionFallback />}>
          <FeaturesSection />
        </Suspense>

        {/* 12. Meet the team */}
        <Suspense fallback={<SectionFallback />}>
          <TopBoosters />
        </Suspense>

        {/* 13. Trust badges */}
        <Suspense fallback={<SectionFallback />}>
          <TrustBadges />
        </Suspense>

        <SectionDivider variant="gradient" />

        {/* 14. Social proof — live activity + recent orders */}
        {/* 13c. Achievements counter */}
        <Suspense fallback={<SectionFallback />}>
          <AchievementsCounter />
        </Suspense>

        {/* 13d. Partners marquee */}
        <Suspense fallback={<SectionFallback />}>
          <PartnersMarquee />
        </Suspense>

        {/* 14. Social proof — live activity + recent orders */}
        <Suspense fallback={<SectionFallback />}>
          <LiveNotifications />
          <RecentOrders />
        </Suspense>

        {/* 15. Testimonials */}
        <Suspense fallback={<SectionFallback />}>
          <TestimonialsSection />
        </Suspense>

        {/* 16. FAQ */}
        <Suspense fallback={<SectionFallback />}>
          <FAQSection />
        </Suspense>

        {/* 16b. Live support CTA */}
        <Suspense fallback={<SectionFallback />}>
          <LiveSupportCTA />
        </Suspense>

        {/* 16c. Blog & updates */}
        <Suspense fallback={<SectionFallback />}>
          <BlogUpdates />
        </Suspense>

        <SectionDivider variant="dots" />

        {/* 17. Final CTA */}
        <Suspense fallback={<SectionFallback />}>
          <CTASection onScrollToOrder={scrollToOrder} />
        </Suspense>

        {/* 18. Footer */}
        <Suspense fallback={<SectionFallback />}>
          <FooterSection onScrollToOrder={scrollToOrder} />
        </Suspense>
      </main>

      <FloatingCTA />
      <ScrollToTop />
      <Suspense fallback={null}>
        <QuickOrderPill onScrollToOrder={scrollToOrder} />
      </Suspense>
    </div>
  );
};

export default Index;
