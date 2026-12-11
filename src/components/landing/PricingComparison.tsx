import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { Check, Calculator, ClipboardList, ShieldCheck, Zap, ArrowLeft } from "lucide-react";
import { useCurrency } from "@/hooks/useCurrency";
import { getGameImage } from "@/lib/gameImages";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";

const fadeUp = {
  hidden: { opacity: 0, y: 30 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.08, duration: 0.45, ease: "easeOut" as const },
  }),
};

interface PackageInfo {
  gameId: string;
  gameName: string;
  services: { name: string; price: number }[];
}

const catalogNotes = [
  { icon: Calculator, label: "الأسعار الأساسية من الكتالوج النشط" },
  { icon: ClipboardList, label: "تفاصيل الخدمة قبل إنشاء الطلب" },
  { icon: ShieldCheck, label: "إعادة التحقق من السعر عند إنشاء الطلب" },
];

interface PricingComparisonProps { catalogRevision: number; }

const PricingComparison = ({ catalogRevision }: PricingComparisonProps) => {
  const { format } = useCurrency();
  const [packages, setPackages] = useState<PackageInfo[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const fetchData = async () => {
      const { data: games, error: gamesError } = await supabase
        .from("games")
        .select("id, name")
        .eq("is_active", true)
        .order("name")
        .limit(4);

      if (!active) return;
      if (gamesError || !games?.length) {
        setPackages([]);
        setLoading(false);
        return;
      }

      const gameIds = games.map((game) => game.id);
      const { data: services, error: servicesError } = await supabase
        .from("services")
        .select("name, base_price, service_type, game_id")
        .eq("is_active", true)
        .in("game_id", gameIds)
        .order("sort_order");

      if (!active) return;
      if (servicesError) {
        setPackages([]);
        setLoading(false);
        return;
      }

      const catalog: PackageInfo[] = games.map((game) => ({
        gameId: game.id,
        gameName: game.name,
        services: (services || [])
          .filter((service) => service.game_id === game.id)
          .slice(0, 5)
          .map((service) => ({
            name: service.name,
            price: Number(service.base_price),
          })),
      }));

      setPackages(catalog.filter((item) => item.services.length > 0));
      setLoading(false);
    };

    void fetchData();
    return () => { active = false; };
  }, [catalogRevision]);

  if (loading || packages.length === 0) return null;

  return (
    <section className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-16">
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        className="text-center mb-10"
      >
        <h2 className="font-display text-3xl md:text-5xl font-bold mb-3">
          أسعار <span className="text-primary text-glow">الخدمات المتاحة</span>
        </h2>
        <p className="text-muted-foreground text-sm sm:text-base max-w-xl mx-auto">
          استعرض الأسعار الأساسية للخدمات النشطة، ثم افتح اللعبة لمراجعة التفاصيل والخيارات المتاحة
        </p>
      </motion.div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        {packages.map((pkg, i) => {
          const img = getGameImage(pkg.gameName);
          const minPrice = Math.min(...pkg.services.map((service) => service.price));
          return (
            <motion.div
              key={pkg.gameId}
              custom={i}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true }}
              variants={fadeUp}
              whileHover={{ y: -5 }}
              className="relative glass-card rounded-2xl overflow-hidden border-glow transition-shadow duration-300 hover:shadow-[0_0_40px_hsl(var(--primary)/0.12)]"
            >
              <div className="p-5 text-center">
                <div className="h-14 w-14 mx-auto mb-3 rounded-xl bg-primary/10 flex items-center justify-center">
                  {img ? (
                    <img src={img} alt={pkg.gameName} loading="lazy" className="h-10 w-10 object-contain" />
                  ) : (
                    <Zap className="h-6 w-6 text-primary" />
                  )}
                </div>
                <h3 className="font-display font-bold text-foreground text-sm sm:text-base mb-1">{pkg.gameName}</h3>
                <div className="text-primary font-display font-bold text-2xl">
                  {format(minPrice)}
                  <span className="text-xs text-muted-foreground font-normal mr-1">سعر أساسي يبدأ من</span>
                </div>
              </div>

              <div className="px-4 pb-2 space-y-1.5">
                {pkg.services.map((service) => (
                  <div key={service.name} className="flex items-center justify-between p-2 rounded-lg bg-secondary/30 hover:bg-secondary/50 transition-colors">
                    <div className="flex items-center gap-2 min-w-0">
                      <Check className="h-3.5 w-3.5 text-green-500 flex-shrink-0" />
                      <span className="text-[11px] sm:text-xs font-medium truncate">{service.name}</span>
                    </div>
                    <span className="font-display font-bold text-primary text-xs whitespace-nowrap mr-2">
                      {format(service.price)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="p-4 pt-3">
                <Button asChild size="sm" className="w-full font-display gap-1.5" variant="outline">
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

      <p className="mt-4 text-center text-xs text-muted-foreground">
        الأسعار المعروضة أساسية وقد تتغير حسب الكمية والإضافات والكوبون وشروط الخدمة.
      </p>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        className="mt-8 glass-card rounded-xl border-glow p-4"
      >
        <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-6">
          {catalogNotes.map((note) => (
            <div key={note.label} className="flex items-center gap-2 text-xs sm:text-sm">
              <note.icon className="h-4 w-4 text-primary" />
              <span className="text-muted-foreground">{note.label}</span>
            </div>
          ))}
        </div>
      </motion.div>
    </section>
  );
};

export default PricingComparison;
