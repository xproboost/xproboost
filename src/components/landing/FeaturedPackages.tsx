import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sparkles, ArrowLeft, Zap } from "lucide-react";
import { Link } from "react-router-dom";
import { getGameImage } from "@/lib/gameImages";
import { useCurrency } from "@/hooks/useCurrency";

interface PackageItem {
  id: string;
  name: string;
  description: string | null;
  price: number;
  gameName: string;
  gameId: string;
}

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.07, duration: 0.4, ease: "easeOut" as const },
  }),
};

interface FeaturedPackagesProps { catalogRevision: number; }

const FeaturedPackages = ({ catalogRevision }: FeaturedPackagesProps) => {
  const { format } = useCurrency();
  const [packages, setPackages] = useState<PackageItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const loadPackages = async () => {
      const { data: games, error: gamesError } = await supabase
        .from("games")
        .select("id, name")
        .eq("is_active", true)
        .order("name");

      if (!active) return;
      if (gamesError || !games?.length) {
        setPackages([]);
        setLoading(false);
        return;
      }

      const gameMap = new Map(games.map((game) => [game.id, game.name]));
      const { data: rows, error: packagesError } = await supabase
        .from("packages")
        .select("id, name, description, price, game_id")
        .eq("is_active", true)
        .in("game_id", games.map((game) => game.id))
        .order("price", { ascending: true })
        .limit(6);

      if (!active) return;
      if (!packagesError && rows) {
        setPackages(rows.map((row) => ({
          id: row.id,
          name: row.name,
          description: row.description,
          price: Number(row.price),
          gameName: gameMap.get(row.game_id) || "لعبة",
          gameId: row.game_id,
        })));
      }
      setLoading(false);
    };

    void loadPackages();
    return () => { active = false; };
  }, [catalogRevision]);

  if (loading || packages.length === 0) return null;

  return (
    <section className="relative z-10 mx-auto max-w-7xl px-4 py-16 sm:px-6">
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        className="mb-10 text-center"
      >
        <div className="mb-4 inline-flex items-center gap-2 rounded-full glass-card border-glow px-4 py-1.5">
          <Sparkles className="h-4 w-4 text-primary" />
          <span className="font-display text-xs font-bold text-primary">من الكتالوج النشط</span>
        </div>
        <h2 className="mb-3 font-display text-3xl font-bold md:text-5xl">
          باقات <span className="text-primary text-glow">متاحة حالياً</span>
        </h2>
        <p className="mx-auto max-w-xl text-sm text-muted-foreground sm:text-base">
          استعرض الباقات المرتبطة بالألعاب المفعّلة، وافتح صفحة اللعبة لمراجعة التفاصيل قبل الطلب.
        </p>
      </motion.div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 sm:gap-5">
        {packages.map((pkg, index) => {
          const image = getGameImage(pkg.gameName);
          return (
            <motion.article
              key={pkg.id}
              custom={index}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true }}
              variants={fadeUp}
              whileHover={{ y: -5 }}
              className="group overflow-hidden rounded-2xl glass-card border-glow transition-shadow hover:shadow-[0_18px_50px_-25px_hsl(var(--primary)/0.35)]"
            >
              <div className="p-5">
                <div className="mb-4 flex items-center justify-between gap-2">
                  <Badge variant="secondary" className="max-w-[70%] truncate text-[10px] font-display">
                    {pkg.gameName}
                  </Badge>
                  {index === 0 && (
                    <Badge className="border-primary/30 bg-primary/15 text-[10px] text-primary">
                      <Zap className="ml-1 h-3 w-3" />
                      أقل سعر ضمن المعروض
                    </Badge>
                  )}
                </div>

                <div className="mb-3 flex items-center gap-3">
                  {image ? (
                    <img src={image} alt="" aria-hidden="true" loading="lazy" decoding="async" className="h-11 w-11 rounded-lg object-contain" />
                  ) : (
                    <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 text-primary" aria-hidden="true">🎮</span>
                  )}
                  <h3 className="font-display text-lg font-bold leading-tight text-foreground">{pkg.name}</h3>
                </div>

                {pkg.description && (
                  <p className="mb-4 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                    {pkg.description}
                  </p>
                )}

                <div className="flex items-center justify-between gap-3 border-t border-border/30 pt-4">
                  <div>
                    <span className="block text-[10px] text-muted-foreground">السعر الأساسي</span>
                    <span className="font-display text-xl font-bold text-primary">{format(pkg.price)}</span>
                  </div>
                  <Button asChild size="sm" className="gap-1.5 font-display text-xs" variant="outline">
                    <Link to={"/game/" + pkg.gameId}>
                      تفاصيل اللعبة
                      <ArrowLeft className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                </div>
              </div>
            </motion.article>
          );
        })}
      </div>
    </section>
  );
};

export default FeaturedPackages;
