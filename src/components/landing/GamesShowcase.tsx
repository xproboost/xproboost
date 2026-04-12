import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Gamepad2, ArrowLeft, Star } from "lucide-react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { getGameImage } from "@/lib/gameImages";
import { useCurrency } from "@/hooks/useCurrency";

const fadeUp = {
  hidden: { opacity: 0, y: 30, scale: 0.95 },
  visible: (i: number) => ({
    opacity: 1, y: 0, scale: 1,
    transition: { delay: i * 0.06, duration: 0.45, ease: "easeOut" as const },
  }),
};

interface GameWithServices {
  id: string;
  name: string;
  serviceCount: number;
  minPrice: number;
  serviceTypes: string[];
}

const serviceTypeLabels: Record<string, string> = {
  rank_boost: "رفع رتبة", trophy_push: "كؤوس", farming: "فارمنج",
  coaching: "تدريب", top_up: "شحن", level_boost: "رفع مستوى",
  win_boost: "فوز", prestige: "برستيج", challenge: "تحديات",
  placement: "تصنيف", event: "أحداث",
};

interface GamesShowcaseProps {
  gameNames: string[];
  onScrollToOrder: () => void;
}

const GamesShowcase = ({ gameNames, onScrollToOrder }: GamesShowcaseProps) => {
  const { format } = useCurrency();
  const [gamesData, setGamesData] = useState<GameWithServices[]>([]);

  useEffect(() => {
    const fetchGamesWithServices = async () => {
      const { data: games } = await supabase.from("games").select("id, name").eq("is_active", true).order("name");
      if (!games || games.length === 0) return;

      const { data: services } = await supabase.from("services").select("game_id, base_price, service_type").eq("is_active", true);
      if (!services) { setGamesData(games.map(g => ({ id: g.id, name: g.name, serviceCount: 0, minPrice: 0, serviceTypes: [] }))); return; }

      const result = games.map(g => {
        const gameSvcs = services.filter(s => s.game_id === g.id);
        const types = [...new Set(gameSvcs.map(s => s.service_type))];
        const prices = gameSvcs.map(s => s.base_price).filter(p => p > 0);
        return {
          id: g.id, name: g.name,
          serviceCount: gameSvcs.length,
          minPrice: prices.length > 0 ? Math.min(...prices) : 0,
          serviceTypes: types.slice(0, 3),
        };
      });
      setGamesData(result);
    };
    fetchGamesWithServices();
  }, [gameNames]);

  if (gamesData.length === 0) return null;

  return (
    <section className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-14 sm:py-16">
      <motion.div initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} className="text-center mb-8 sm:mb-10">
        <h2 className="font-display text-2xl sm:text-3xl md:text-5xl font-bold mb-2 sm:mb-3">
          الألعاب <span className="text-primary text-glow">المدعومة</span>
        </h2>
        <p className="text-muted-foreground text-xs sm:text-base max-w-xl mx-auto">
          اختر لعبتك واستعرض الخدمات والأسعار — ابدأ الطلب فوراً
        </p>
      </motion.div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
        {gamesData.map((game, i) => {
          const img = getGameImage(game.name);
          return (
            <motion.div key={game.id} custom={i} initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp}>
              <Link
                to={`/game/${game.id}`}
                className="group relative rounded-2xl overflow-hidden border border-border/40 bg-card/70 backdrop-blur-sm block hover:border-primary/40 transition-all duration-300 hover:shadow-[0_4px_30px_hsl(var(--primary)/0.12)] hover:-translate-y-1 active:scale-[0.98]"
              >
                {/* Image area */}
                <div className="relative aspect-[4/3] bg-gradient-to-b from-primary/5 to-background/60 flex items-center justify-center p-3 sm:p-5 overflow-hidden">
                  <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,hsl(var(--primary)/0.08),transparent_70%)] opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                  
                  {img ? (
                    <img src={img} alt={game.name}
                      className="h-14 w-14 sm:h-18 sm:w-18 md:h-24 md:w-24 object-contain drop-shadow-[0_0_20px_hsl(var(--primary)/0.25)] transition-all duration-500 group-hover:scale-110 group-hover:drop-shadow-[0_0_30px_hsl(var(--primary)/0.4)]"
                      loading="lazy" />
                  ) : (
                    <Gamepad2 className="h-10 w-10 sm:h-14 sm:w-14 text-primary/30" />
                  )}
                  
                  {/* Price badge */}
                  {game.minPrice > 0 && (
                    <div className="absolute top-2 left-2 bg-primary text-primary-foreground text-[9px] sm:text-xs font-bold px-2 py-0.5 sm:py-1 rounded-lg shadow-lg">
                      من {format(game.minPrice)}
                    </div>
                  )}

                  {/* Service count */}
                  {game.serviceCount > 0 && (
                    <div className="absolute top-2 right-2 bg-card/90 backdrop-blur-sm text-foreground text-[9px] sm:text-[10px] font-bold px-1.5 py-0.5 rounded-md border border-border/40">
                      {game.serviceCount} خدمة
                    </div>
                  )}
                </div>

                {/* Info */}
                <div className="p-2.5 sm:p-3 border-t border-border/20 bg-card/50">
                  <h3 className="font-display font-bold text-foreground text-[11px] sm:text-sm text-center mb-1.5 truncate">{game.name}</h3>
                  
                  {game.serviceTypes.length > 0 && (
                    <div className="flex flex-wrap items-center justify-center gap-1 mb-1.5">
                      {game.serviceTypes.map(type => (
                        <span key={type} className="text-[7px] sm:text-[9px] px-1.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/15 font-medium">
                          {serviceTypeLabels[type] || type}
                        </span>
                      ))}
                    </div>
                  )}
                  
                  <div className="flex items-center justify-center gap-1 text-primary opacity-60 group-hover:opacity-100 transition-all duration-300">
                    <span className="text-[9px] sm:text-xs font-display font-bold">عرض الخدمات</span>
                    <ArrowLeft className="h-2.5 w-2.5 sm:h-3 sm:w-3 group-hover:-translate-x-0.5 transition-transform" />
                  </div>
                </div>
              </Link>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
};

export default GamesShowcase;
