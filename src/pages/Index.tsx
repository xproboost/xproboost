import { lazy, Suspense, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useCatalogRevision } from "@/hooks/useCatalogRevision";
import { registerGameMedia } from "@/lib/gameImages";
import Navbar from "@/components/landing/Navbar";
import AnnouncementBar from "@/components/landing/AnnouncementBar";
import HeroSection from "@/components/landing/HeroSection";
import GamesShowcase from "@/components/landing/GamesShowcase";
import ScrollProgress from "@/components/landing/ScrollProgress";
import FloatingCTA from "@/components/landing/FloatingCTA";
import SectionDivider from "@/components/landing/SectionDivider";

// Lazy-load below-the-fold sections
const ServicesOverview = lazy(() => import("@/components/landing/ServicesOverview"));
const HowItWorks = lazy(() => import("@/components/landing/HowItWorks"));
const FeaturedPackages = lazy(() => import("@/components/landing/FeaturedPackages"));
const SpecialOffers = lazy(() => import("@/components/landing/SpecialOffers"));
const GuestOrderSection = lazy(() => import("@/components/landing/GuestOrderSection"));
const PaymentMethodsBar = lazy(() => import("@/components/landing/PaymentMethodsBar"));
const PricingComparison = lazy(() => import("@/components/landing/PricingComparison"));
const FeaturesSection = lazy(() => import("@/components/landing/FeaturesSection"));
const TrustBadges = lazy(() => import("@/components/landing/TrustBadges"));
const FAQSection = lazy(() => import("@/components/landing/FAQSection"));
const DiscordCommunity = lazy(() => import("@/components/landing/DiscordCommunity"));
const CTASection = lazy(() => import("@/components/landing/CTASection"));
const FooterSection = lazy(() => import("@/components/landing/FooterSection"));


const SectionFallback = () => (
  <div className="h-40 w-full flex items-center justify-center">
    <div className="h-6 w-6 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
  </div>
);

type ServicePreview = { id: string; name: string; description: string | null };

const Index = () => {
  const catalogRevision = useCatalogRevision(supabase);
  // Only render games returned by the active catalog; never imply unsupported games are available.
  const [gameNames, setGameNames] = useState<string[]>([]);
  const [servicePreviews, setServicePreviews] = useState<ServicePreview[]>([]);
  const [activeServiceCount, setActiveServiceCount] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    const loadCatalog = async () => {
      const [gamesResult, servicesResult, serviceGameIdsResult, serviceCountResult] = await Promise.all([
        supabase
          .from("games")
          .select("id, name, image_url, banner_url")
          .eq("is_active", true)
          .order("name"),
        supabase
          .from("services")
          .select("id, name, description, game_id")
          .eq("is_active", true)
          .order("sort_order")
          .limit(6),
        supabase
          .from("services")
          .select("game_id")
          .eq("is_active", true),
        supabase
          .from("services")
          .select("id", { count: "exact", head: true })
          .eq("is_active", true),
      ]);

      if (!active) return;
      setActiveServiceCount(serviceCountResult.error || serviceGameIdsResult.error ? null : serviceCountResult.count ?? 0);
      const activeGameIds = new Set((gamesResult.data || []).map((game) => game.id));
      const orderableGameIds = new Set((serviceGameIdsResult.data || []).map((service) => service.game_id));
      if (gamesResult.data) {
        registerGameMedia(gamesResult.data);
        setGameNames(gamesResult.data.filter((game) => orderableGameIds.has(game.id)).map((game) => game.name));
      }
      if (!servicesResult.error && servicesResult.data) {
        setServicePreviews(
          servicesResult.data
            .filter((service) => activeGameIds.has(service.game_id))
            .slice(0, 6)
        );
      }
    };

    void loadCatalog();
    return () => { active = false; };
  }, [catalogRevision]);

  const scrollToOrder = () => {
    document.getElementById("order")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="min-h-screen bg-background circuit-pattern relative overflow-hidden" dir="rtl">
      <ScrollProgress />

      {/* Ambient effects */}
      <div className="fixed top-0 left-1/2 -translate-x-1/2 h-[500px] w-[800px] rounded-full bg-primary/4 blur-[150px] pointer-events-none" />
      <div className="fixed bottom-0 right-0 h-[300px] w-[300px] rounded-full bg-primary/3 blur-[100px] pointer-events-none" />
      <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-primary/20 to-transparent" />

      <AnnouncementBar />
      <Navbar onScrollToOrder={scrollToOrder} />

      <main>
        {/* 1. Hero */}
        <HeroSection gameNames={gameNames} activeServiceCount={activeServiceCount} onScrollToOrder={scrollToOrder} />

        <SectionDivider variant="gradient" />

        {/* 3. What we offer */}
        <Suspense fallback={<SectionFallback />}>
          <div id="services">
            <ServicesOverview services={servicePreviews} onScrollToOrder={scrollToOrder} />
          </div>
        </Suspense>

        {/* 4. Browse games */}
        <GamesShowcase gameNames={gameNames} catalogRevision={catalogRevision} onScrollToOrder={scrollToOrder} />

        <SectionDivider variant="dots" />

        {/* 5. How it works */}
        <Suspense fallback={<SectionFallback />}>
          <HowItWorks />
        </Suspense>

        {/* 6. Featured packages */}
        <Suspense fallback={<SectionFallback />}>
          <FeaturedPackages catalogRevision={catalogRevision} />
        </Suspense>

        {/* 8. Special offers */}
        <Suspense fallback={<SectionFallback />}>
          <SpecialOffers onScrollToOrder={scrollToOrder} />
        </Suspense>

        <SectionDivider variant="gradient" />

        {/* 9. Primary conversion — guest order */}
        <Suspense fallback={<SectionFallback />}>
          <div id="order">
            <GuestOrderSection catalogRevision={catalogRevision} />
          </div>
        </Suspense>

        {/* 9b. Payment methods */}
        <Suspense fallback={<SectionFallback />}>
          <PaymentMethodsBar catalogRevision={catalogRevision} />
        </Suspense>

        {/* 10. Active catalog prices */}
        <Suspense fallback={<SectionFallback />}>
          <PricingComparison catalogRevision={catalogRevision} />
        </Suspense>


        <SectionDivider variant="dots" />

        {/* 11. Why us */}
        <Suspense fallback={<SectionFallback />}>
          <FeaturesSection />
        </Suspense>

        {/* 13. Trust */}
        <Suspense fallback={<SectionFallback />}>
          <TrustBadges />
        </Suspense>

        <SectionDivider variant="gradient" />

        {/* 16. FAQ */}
        <Suspense fallback={<SectionFallback />}>
          <FAQSection />
        </Suspense>

        <SectionDivider variant="dots" />

        {/* Discord community */}
        <Suspense fallback={<SectionFallback />}>
          <DiscordCommunity />
        </Suspense>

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
    </div>
  );
};

export default Index;
