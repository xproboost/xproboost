import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Gamepad2, ArrowLeft, Zap, Star } from "lucide-react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { getGameImage } from "@/lib/gameImages";
import { useCurrency } from "@/hooks/useCurrency";

const fadeUp = {
  hidden: { opacity: 0, y: 40, scale: 0.95 },
  visible: (i: number) => ({
    opacity: 1, y: 0, scale: 1,
    transition: { delay: i * 0.08, duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94] },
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
      if (!games) return;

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

  return (
    <section className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-16">
      <motion.div initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} className="text-center mb-10">
        <h2 className="font-display text-3xl md:text-5xl font-bold mb-3">
          الألعاب <span className="text-primary text-glow">المدعومة</span>
        </h2>
        <p className="text-muted-foreground text-sm sm:text-base max-w-xl mx-auto">
          اختر لعبتك واستعرض الخدمات والأسعار — ابدأ الطلب فوراً
        </p>
      </motion.div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
        {gamesData.map((game, i) => {
          const img = getGameImage(game.name);
          return (
            <motion.div key={game.id} custom={i} initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp}>
              <Link
                to={`/game/${game.id}`}
                className="group relative rounded-2xl overflow-hidden border border-border/50 bg-card/60 backdrop-blur-sm block hover:border-primary/50 transition-all duration-300 hover:shadow-[0_0_40px_hsl(var(--primary)/0.15)] hover:-translate-y-1"
              >
                {/* Image area */}
                <div className="relative aspect-square bg-gradient-to-b from-primary/5 to-background/80 flex items-center justify-center p-4 sm:p-5 overflow-hidden">
                  {/* Animated background glow on hover */}
                  <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,hsl(var(--primary)/0.12),transparent_70%)] opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                  
                  {img ? (
                    <img src={img} alt={game.name}
                      className="h-16 w-16 sm:h-20 sm:w-20 md:h-28 md:w-28 object-contain drop-shadow-[0_0_25px_hsl(var(--primary)/0.3)] transition-all duration-500 group-hover:scale-115 group-hover:drop-shadow-[0_0_35px_hsl(var(--primary)/0.5)]"
                      loading="lazy" />
                  ) : (
                    <Gamepad2 className="h-12 w-12 sm:h-16 sm:w-16 text-primary/30" />
                  )}
                  
                  {/* Price badge */}
                  {game.minPrice > 0 && (
                    <motion.div 
                      className="absolute top-2 left-2 bg-primary text-primary-foreground text-[10px] sm:text-xs font-bold px-2.5 py-1 rounded-lg shadow-lg"
                      whileHover={{ scale: 1.05 }}
                    >
                      من {format(game.minPrice)}
                    </motion.div>
                  )}

                  {/* Service count badge */}
                  {game.serviceCount > 0 && (
                    <div className="absolute top-2 right-2 bg-card/90 backdrop-blur-sm text-foreground text-[10px] font-bold px-2 py-1 rounded-lg border border-border/50">
                      {game.serviceCount} خدمة
                    </div>
                  )}
                </div>

                {/* Info area */}
                <div className="p-3 sm:p-4 border-t border-border/30 bg-card/40">
                  <h3 className="font-display font-bold text-foreground text-xs sm:text-sm text-center mb-2">{game.name}</h3>
                  
                  {/* Service types */}
                  {game.serviceTypes.length > 0 && (
                    <div className="flex flex-wrap items-center justify-center gap-1 mb-2">
                      {game.serviceTypes.map(type => (
                        <span key={type} className="text-[8px] sm:text-[9px] px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 font-medium">
                          {serviceTypeLabels[type] || type}
                        </span>
                      ))}
                    </div>
                  )}
                  
                  {/* CTA */}
                  <div className="flex items-center justify-center gap-1.5 text-primary opacity-0 group-hover:opacity-100 transition-all duration-300 translate-y-1 group-hover:translate-y-0">
                    <span className="text-[10px] sm:text-xs font-display font-bold">عرض الخدمات</span>
                    <ArrowLeft className="h-3 w-3" />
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
