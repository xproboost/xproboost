import { lazy, Suspense, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { registerGameMedia } from "@/lib/gameImages";
import Navbar from "@/components/landing/Navbar";
import AnnouncementBar from "@/components/landing/AnnouncementBar";
import HeroSection from "@/components/landing/HeroSection";
import GamesShowcase from "@/components/landing/GamesShowcase";
import ScrollProgress from "@/components/landing/ScrollProgress";
import FloatingCTA from "@/components/landing/FloatingCTA";
import SectionDivider from "@/components/landing/SectionDivider";
import "@/components/landing/landing-premium.css";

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
  <div className="flex h-40 w-full items-center justify-center" aria-label="جارٍ تحميل القسم">
    <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
  </div>
);

type ServicePreview = { id: string; name: string; description: string | null };

const Index = () => {
  // Only render games returned by the active catalog; never imply unsupported games are available.
  const [gameNames, setGameNames] = useState<string[]>([]);
  const [servicePreviews, setServicePreviews] = useState<ServicePreview[]>([]);
  const [activeServiceCount, setActiveServiceCount] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    const loadCatalog = async () => {
      const [gamesResult, servicesResult, serviceCountResult] = await Promise.all([
        supabase.from("games").select("id, name, image_url, banner_url").eq("is_active", true).order("name"),
        supabase.from("services").select("id, name, description, game_id").eq("is_active", true).order("sort_order").limit(6),
        supabase.from("services").select("id", { count: "exact", head: true }).eq("is_active", true),
      ]);

      if (!active) return;
      setActiveServiceCount(serviceCountResult.error ? null : serviceCountResult.count ?? 0);
      const activeGameIds = new Set((gamesResult.data || []).map((game) => game.id));
      if (gamesResult.data) {
        registerGameMedia(gamesResult.data);
        setGameNames(gamesResult.data.map((game) => game.name));
      }
      if (!servicesResult.error && servicesResult.data) {
        setServicePreviews(servicesResult.data.filter((service) => activeGameIds.has(service.game_id)).slice(0, 6));
      }
    };

    void loadCatalog();
    return () => { active = false; };
  }, []);

  const scrollToOrder = () => {
    document.getElementById("order")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="xpro-landing min-h-screen relative overflow-hidden" dir="rtl">
      <a href="#main-content" className="xpro-skip-link">تخطّي إلى المحتوى</a>
      <ScrollProgress />
      <div className="pointer-events-none fixed -top-40 left-1/2 h-[500px] w-[800px] -translate-x-1/2 rounded-full bg-primary/[0.035] blur-[150px]" aria-hidden="true" />
      <div className="pointer-events-none fixed bottom-0 right-0 h-[300px] w-[300px] rounded-full bg-accent/[0.025] blur-[100px]" aria-hidden="true" />
      <AnnouncementBar />
      <Navbar onScrollToOrder={scrollToOrder} />

      <main id="main-content">
        <HeroSection gameNames={gameNames} activeServiceCount={activeServiceCount} onScrollToOrder={scrollToOrder} />
        <SectionDivider variant="gradient" />

        <Suspense fallback={<SectionFallback />}>
          <div id="services"><ServicesOverview services={servicePreviews} onScrollToOrder={scrollToOrder} /></div>
        </Suspense>

        <GamesShowcase gameNames={gameNames} onScrollToOrder={scrollToOrder} />
        <SectionDivider variant="dots" />

        <Suspense fallback={<SectionFallback />}><HowItWorks /></Suspense>
        <Suspense fallback={<SectionFallback />}><FeaturedPackages /></Suspense>
        <Suspense fallback={<SectionFallback />}><SpecialOffers onScrollToOrder={scrollToOrder} /></Suspense>
        <SectionDivider variant="gradient" />

        <Suspense fallback={<SectionFallback />}>
          <div id="order"><GuestOrderSection /></div>
        </Suspense>
        <Suspense fallback={<SectionFallback />}><PaymentMethodsBar /></Suspense>
        <Suspense fallback={<SectionFallback />}><PricingComparison /></Suspense>

        <SectionDivider variant="dots" />
        <Suspense fallback={<SectionFallback />}><FeaturesSection /></Suspense>
        <Suspense fallback={<SectionFallback />}><TrustBadges /></Suspense>
        <SectionDivider variant="gradient" />
        <Suspense fallback={<SectionFallback />}><FAQSection /></Suspense>
        <SectionDivider variant="dots" />
        <Suspense fallback={<SectionFallback />}><DiscordCommunity /></Suspense>
        <Suspense fallback={<SectionFallback />}><CTASection onScrollToOrder={scrollToOrder} /></Suspense>
        <Suspense fallback={<SectionFallback />}><FooterSection onScrollToOrder={scrollToOrder} /></Suspense>
      </main>

      <FloatingCTA />
    </div>
  );
};

export default Index;
