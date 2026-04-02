import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Check, X as XIcon } from "lucide-react";

const fadeUp = {
  hidden: { opacity: 0, y: 30 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.1, duration: 0.5, ease: "easeOut" as const },
  }),
};

interface PackageInfo {
  gameName: string;
  services: { name: string; price: number; type: string }[];
}

const serviceTypeLabels: Record<string, string> = {
  rank_boost: "رفع رتبة",
  trophy_push: "دفع كؤوس",
  farming: "فارمنج",
  coaching: "تدريب",
  challenge: "تحديات",
  top_up: "شحن",
  level_boost: "رفع مستوى",
  win_boost: "فوز مضمون",
  prestige: "برستيج",
  event: "أحداث",
};

interface PricingComparisonProps {
  onScrollToOrder: () => void;
}

const PricingComparison = ({ onScrollToOrder }: PricingComparisonProps) => {
  const [packages, setPackages] = useState<PackageInfo[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      const { data: games } = await supabase
        .from("games")
        .select("id, name")
        .eq("is_active", true)
        .order("name")
        .limit(4);

      if (!games || games.length === 0) {
        setLoading(false);
        return;
      }

      const gameIds = games.map((g) => g.id);
      const { data: services } = await supabase
        .from("services")
        .select("name, base_price, service_type, game_id")
        .eq("is_active", true)
        .in("game_id", gameIds)
        .order("sort_order");

      const pkgs: PackageInfo[] = games.map((g) => ({
        gameName: g.name,
        services: (services || [])
          .filter((s) => s.game_id === g.id)
          .slice(0, 5)
          .map((s) => ({
            name: s.name,
            price: s.base_price,
            type: s.service_type,
          })),
      }));

      setPackages(pkgs.filter((p) => p.services.length > 0));
      setLoading(false);
    };

    fetchData();
  }, []);

  if (loading || packages.length === 0) return null;

  // Collect all unique service types across all games
  const allTypes = Array.from(
    new Set(packages.flatMap((p) => p.services.map((s) => s.type)))
  );

  return (
    <section className="relative z-10 max-w-7xl mx-auto px-6 py-16">
      <motion.div
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true }}
        className="text-center mb-10"
      >
        <h2 className="font-display text-3xl md:text-5xl font-bold mb-3">
          مقارنة <span className="text-primary text-glow">الأسعار</span>
        </h2>
        <p className="text-muted-foreground text-base max-w-xl mx-auto">
          قارن بين خدماتنا واختر الأنسب لك — أسعار تبدأ من $5
        </p>
      </motion.div>

      {/* Desktop table */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        className="hidden md:block overflow-x-auto"
      >
        <div className="glass-card rounded-2xl border-glow overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border/30">
                <th className="p-4 text-right font-display font-bold text-muted-foreground">
                  نوع الخدمة
                </th>
                {packages.map((pkg) => (
                  <th
                    key={pkg.gameName}
                    className="p-4 text-center font-display font-bold text-foreground"
                  >
                    {pkg.gameName}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {allTypes.map((type, i) => (
                <motion.tr
                  key={type}
                  custom={i}
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true }}
                  variants={fadeUp}
                  className="border-b border-border/20 hover:bg-primary/5 transition-colors"
                >
                  <td className="p-4 font-medium">
                    <Badge variant="secondary" className="text-xs">
                      {serviceTypeLabels[type] || type}
                    </Badge>
                  </td>
                  {packages.map((pkg) => {
                    const svc = pkg.services.find((s) => s.type === type);
                    return (
                      <td key={pkg.gameName} className="p-4 text-center">
                        {svc ? (
                          <button
                            onClick={onScrollToOrder}
                            className="inline-flex items-center gap-1 font-display font-bold text-primary hover:underline cursor-pointer"
                          >
                            ${svc.price}
                          </button>
                        ) : (
                          <span className="text-muted-foreground/30">—</span>
                        )}
                      </td>
                    );
                  })}
                </motion.tr>
              ))}
            </tbody>
          </table>

          {/* Features row */}
          <div className="p-4 border-t border-border/30 bg-primary/5">
            <div className="grid grid-cols-3 gap-4 text-xs text-center">
              {[
                { label: "ضمان استرجاع", available: true },
                { label: "دعم 24/7", available: true },
                { label: "VPN محمي", available: true },
              ].map((f) => (
                <div key={f.label} className="flex items-center justify-center gap-1.5">
                  <Check className="h-3.5 w-3.5 text-green-500" />
                  <span className="text-muted-foreground">{f.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </motion.div>

      {/* Mobile cards */}
      <div className="md:hidden grid gap-4">
        {packages.map((pkg, i) => (
          <motion.div
            key={pkg.gameName}
            custom={i}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={fadeUp}
            className="glass-card rounded-xl border-glow p-4"
          >
            <h3 className="font-display font-bold text-lg mb-3 text-center">
              {pkg.gameName}
            </h3>
            <div className="space-y-2">
              {pkg.services.map((s) => (
                <div
                  key={s.name}
                  className="flex items-center justify-between p-2 rounded-lg bg-secondary/30"
                >
                  <div>
                    <span className="text-xs font-medium">{s.name}</span>
                    <Badge variant="secondary" className="text-[9px] mr-2">
                      {serviceTypeLabels[s.type] || s.type}
                    </Badge>
                  </div>
                  <span className="font-display font-bold text-primary text-sm">
                    ${s.price}
                  </span>
                </div>
              ))}
            </div>
            <button
              onClick={onScrollToOrder}
              className="mt-3 w-full text-center text-xs text-primary hover:underline font-display font-bold"
            >
              اطلب الآن ←
            </button>
          </motion.div>
        ))}
      </div>
    </section>
  );
};

export default PricingComparison;
