import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Check, Crown, Zap, Shield, ArrowLeft } from "lucide-react";
import { useCurrency } from "@/hooks/useCurrency";
import { getGameImage } from "@/lib/gameImages";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";

const fadeUp = {
  hidden: { opacity: 0, y: 30 },
  visible: (i: number) => ({
    opacity: 1, y: 0,
    transition: { delay: i * 0.1, duration: 0.5, ease: "easeOut" as const },
  }),
};

interface PackageInfo {
  gameId: string;
  gameName: string;
  services: { name: string; price: number; type: string }[];
  popular?: boolean;
}

const serviceTypeLabels: Record<string, string> = {
  rank_boost: "رفع رتبة", trophy_push: "دفع كؤوس", farming: "فارمنج",
  coaching: "تدريب", challenge: "تحديات", top_up: "شحن",
  level_boost: "رفع مستوى", win_boost: "فوز مضمون", prestige: "برستيج",
};

const features = [
  { icon: Shield, label: "ضمان استرجاع كامل" },
  { icon: Zap, label: "تنفيذ سريع خلال ساعات" },
  { icon: Crown, label: "معززين محترفين موثقين" },
];

interface PricingComparisonProps {
  onScrollToOrder: () => void;
}

const PricingComparison = ({ onScrollToOrder }: PricingComparisonProps) => {
  const { format } = useCurrency();
  const [packages, setPackages] = useState<PackageInfo[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      const { data: games } = await supabase
        .from("games").select("id, name").eq("is_active", true).order("name").limit(4);
      if (!games || games.length === 0) { setLoading(false); return; }

      const gameIds = games.map(g => g.id);
      const { data: services } = await supabase
        .from("services").select("name, base_price, service_type, game_id")
        .eq("is_active", true).in("game_id", gameIds).order("sort_order");

      const pkgs: PackageInfo[] = games.map((g, idx) => ({
        gameId: g.id,
        gameName: g.name,
        popular: idx === 0,
        services: (services || [])
          .filter(s => s.game_id === g.id).slice(0, 5)
          .map(s => ({ name: s.name, price: s.base_price, type: s.service_type })),
      }));

      setPackages(pkgs.filter(p => p.services.length > 0));
      setLoading(false);
    };
    fetchData();
  }, []);

  if (loading || packages.length === 0) return null;

  return (
    <section className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-16">
      <motion.div initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} className="text-center mb-10">
        <h2 className="font-display text-3xl md:text-5xl font-bold mb-3">
          مقارنة <span className="text-primary text-glow">الأسعار</span>
        </h2>
        <p className="text-muted-foreground text-sm sm:text-base max-w-xl mx-auto">
          قارن بين خدماتنا واختر الأنسب لك
        </p>
      </motion.div>

      {/* Pricing cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        {packages.map((pkg, i) => {
          const img = getGameImage(pkg.gameName);
          const minPrice = Math.min(...pkg.services.map(s => s.price));
          return (
            <motion.div
              key={pkg.gameName}
              custom={i}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true }}
              variants={fadeUp}
              className={`relative glass-card rounded-2xl overflow-hidden transition-all duration-300 hover:-translate-y-2 hover:shadow-[0_0_40px_hsl(var(--primary)/0.12)] ${
                pkg.popular ? "border-primary/50 border-2" : "border-glow"
              }`}
            >
              {/* Popular badge */}
              {pkg.popular && (
                <div className="absolute top-0 left-0 right-0 bg-primary text-primary-foreground text-[10px] font-bold text-center py-1">
                  <Crown className="inline h-3 w-3 ml-1" />
                  الأكثر طلباً
                </div>
              )}

              {/* Header */}
              <div className={`p-5 text-center ${pkg.popular ? "pt-8" : ""}`}>
                <div className="h-14 w-14 mx-auto mb-3 rounded-xl bg-primary/10 flex items-center justify-center">
                  {img ? (
                    <img src={img} alt={pkg.gameName} className="h-10 w-10 object-contain" />
                  ) : (
                    <Zap className="h-6 w-6 text-primary" />
                  )}
                </div>
                <h3 className="font-display font-bold text-foreground text-sm sm:text-base mb-1">{pkg.gameName}</h3>
                <div className="text-primary font-display font-bold text-2xl">
                  {format(minPrice)}
                  <span className="text-xs text-muted-foreground font-normal mr-1">يبدأ من</span>
                </div>
              </div>

              {/* Services list */}
              <div className="px-4 pb-2 space-y-1.5">
                {pkg.services.map(s => (
                  <div key={s.name} className="flex items-center justify-between p-2 rounded-lg bg-secondary/30 hover:bg-secondary/50 transition-colors">
                    <div className="flex items-center gap-2 min-w-0">
                      <Check className="h-3.5 w-3.5 text-green-500 flex-shrink-0" />
                      <span className="text-[11px] sm:text-xs font-medium truncate">{s.name}</span>
                    </div>
                    <span className="font-display font-bold text-primary text-xs whitespace-nowrap mr-2">
                      {format(s.price)}
                    </span>
                  </div>
                ))}
              </div>

              {/* CTA */}
              <div className="p-4 pt-3">
                <Button asChild size="sm" className={`w-full font-display gap-1.5 ${pkg.popular ? "glow-primary" : ""}`}
                  variant={pkg.popular ? "default" : "outline"}>
                  <Link to={`/game/${pkg.gameId}`}>
                    عرض التفاصيل
                    <ArrowLeft className="h-3.5 w-3.5" />
                  </Link>
                </Button>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Features strip */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        className="mt-8 glass-card rounded-xl border-glow p-4"
      >
        <div className="flex flex-wrap items-center justify-center gap-6">
          {features.map(f => (
            <div key={f.label} className="flex items-center gap-2 text-xs sm:text-sm">
              <f.icon className="h-4 w-4 text-primary" />
              <span className="text-muted-foreground">{f.label}</span>
            </div>
          ))}
        </div>
      </motion.div>
    </section>
  );
};

export default PricingComparison;
