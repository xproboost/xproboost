import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sparkles, ArrowLeft, Zap } from "lucide-react";
import { getGameImage } from "@/lib/gameImages";

interface PackageItem {
  id: string;
  name: string;
  description: string | null;
  price: number;
  gameName: string;
}

const fadeUp = {
  hidden: { opacity: 0, y: 30 },
  visible: (i: number) => ({
    opacity: 1, y: 0,
    transition: { delay: i * 0.1, duration: 0.5, ease: "easeOut" as const },
  }),
};

interface FeaturedPackagesProps {
  onScrollToOrder: () => void;
}

const FeaturedPackages = ({ onScrollToOrder }: FeaturedPackagesProps) => {
  const [packages, setPackages] = useState<PackageItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      const { data: games } = await supabase
        .from("games")
        .select("id, name")
        .eq("is_active", true);

      if (!games) { setLoading(false); return; }

      const gameMap = Object.fromEntries(games.map(g => [g.id, g.name]));

      const { data: pkgs } = await supabase
        .from("packages")
        .select("id, name, description, price, game_id")
        .eq("is_active", true)
        .order("price", { ascending: true })
        .limit(6);

      if (pkgs && pkgs.length > 0) {
        setPackages(pkgs.map(p => ({
          ...p,
          gameName: gameMap[p.game_id] || "لعبة",
        })));
      }
      setLoading(false);
    };
    fetch();
  }, []);

  if (loading || packages.length === 0) return null;

  return (
    <section className="relative z-10 max-w-7xl mx-auto px-6 py-16">
      <motion.div
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true }}
        className="text-center mb-10"
      >
        <div className="inline-flex items-center gap-2 glass-card rounded-full px-4 py-1.5 mb-4 border-glow">
          <Sparkles className="h-4 w-4 text-primary" />
          <span className="text-xs font-display text-primary font-bold">باقات مميزة</span>
        </div>
        <h2 className="font-display text-3xl md:text-5xl font-bold mb-3">
          باقات <span className="text-primary text-glow">التوفير</span>
        </h2>
        <p className="text-muted-foreground text-base max-w-xl mx-auto">
          وفّر أكثر مع باقاتنا المجمّعة — خدمات متعددة بسعر واحد
        </p>
      </motion.div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {packages.map((pkg, i) => {
          const img = getGameImage(pkg.gameName);
          return (
            <motion.div
              key={pkg.id}
              custom={i}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true }}
              variants={fadeUp}
              whileHover={{ y: -6, transition: { duration: 0.2 } }}
              className="glass-card rounded-xl border-glow overflow-hidden group cursor-pointer"
              onClick={onScrollToOrder}
            >
              <div className="p-5">
                <div className="flex items-center justify-between mb-3">
                  <Badge variant="secondary" className="text-[10px] font-display">
                    {pkg.gameName}
                  </Badge>
                  {i === 0 && (
                    <Badge className="bg-primary/20 text-primary border-primary/30 text-[10px]">
                      <Zap className="h-3 w-3 ml-1" />
                      الأكثر طلباً
                    </Badge>
                  )}
                </div>

                <div className="flex items-center gap-3 mb-3">
                  {img && (
                    <img src={img} alt={pkg.gameName} className="h-10 w-10 object-contain rounded-lg" />
                  )}
                  <h3 className="font-display font-bold text-foreground text-lg leading-tight">
                    {pkg.name}
                  </h3>
                </div>

                {pkg.description && (
                  <p className="text-muted-foreground text-xs leading-relaxed mb-4 line-clamp-2">
                    {pkg.description}
                  </p>
                )}

                <div className="flex items-center justify-between pt-3 border-t border-border/30">
                  <div>
                    <span className="font-display text-2xl font-bold text-primary">${pkg.price}</span>
                  </div>
                  <Button size="sm" className="glow-primary font-display text-xs gap-1">
                    اطلب الآن
                    <ArrowLeft className="h-3 w-3" />
                  </Button>
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
};

export default FeaturedPackages;
