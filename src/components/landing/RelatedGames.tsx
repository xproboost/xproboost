import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { getGameBanner, getGameBannerResponsive, getGameImage } from "@/lib/gameImages";
import { ArrowLeft, Gamepad2 } from "lucide-react";

interface Props {
  currentGameId: string;
}

const RelatedGames = ({ currentGameId }: Props) => {
  const [games, setGames] = useState<{ id: string; name: string }[]>([]);

  useEffect(() => {
    supabase
      .from("games")
      .select("id, name")
      .eq("is_active", true)
      .neq("id", currentGameId)
      .limit(6)
      .then(({ data }) => setGames(data || []));
  }, [currentGameId]);

  if (games.length === 0) return null;

  return (
    <section className="mt-12">
      <div className="flex items-end justify-between mb-4">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-bold">
            ألعاب <span className="text-primary text-glow">قد تعجبك</span>
          </h2>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">استكشف المزيد من الألعاب المدعومة</p>
        </div>
        <Link to="/" className="text-xs sm:text-sm text-primary hover:underline inline-flex items-center gap-1">
          عرض الكل <ArrowLeft className="h-3 w-3" />
        </Link>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {games.map((g, i) => {
          const banner = getGameBanner(g.name);
          const bannerR = getGameBannerResponsive(g.name);
          const logo = getGameImage(g.name);
          return (
            <motion.div
              key={g.id}
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.04 }}
            >
              <Link
                to={`/game/${g.id}`}
                className="group relative aspect-[4/5] rounded-xl overflow-hidden border border-border/40 block hover:border-primary/60 transition-all hover:-translate-y-1 hover:shadow-[0_8px_24px_hsl(var(--primary)/0.25)]"
              >
                {banner ? (
                  <img
                    src={bannerR?.src || banner}
                    srcSet={bannerR?.srcSet}
                    sizes="(min-width: 1024px) 16vw, (min-width: 640px) 33vw, 50vw"
                    alt={g.name}
                    className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                    loading="lazy"
                  />
                ) : (
                  <div className="absolute inset-0 bg-primary/10 flex items-center justify-center">
                    <Gamepad2 className="h-8 w-8 text-primary/40" />
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-background via-background/60 to-transparent" />
                <div className="absolute bottom-2 inset-x-2 flex items-center gap-1.5">
                  {logo && (
                    <img src={logo} alt="" className="h-6 w-6 rounded bg-card/80 p-0.5 border border-border/40 shrink-0" />
                  )}
                  <span className="text-[11px] font-display font-bold text-foreground truncate drop-shadow-lg">
                    {g.name}
                  </span>
                </div>
              </Link>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
};

export default RelatedGames;
