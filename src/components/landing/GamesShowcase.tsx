import { motion } from "framer-motion";
import { Gamepad2 } from "lucide-react";
import { getGameImage } from "@/lib/gameImages";

const fadeUp = {
  hidden: { opacity: 0, y: 30 },
  visible: (i: number) => ({
    opacity: 1, y: 0,
    transition: { delay: i * 0.08, duration: 0.5, ease: "easeOut" as const },
  }),
};

interface GamesShowcaseProps {
  gameNames: string[];
  onScrollToOrder: () => void;
}

const GamesShowcase = ({ gameNames, onScrollToOrder }: GamesShowcaseProps) => (
  <section className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-16">
    <motion.div
      initial={{ opacity: 0 }}
      whileInView={{ opacity: 1 }}
      viewport={{ once: true }}
      className="text-center mb-10"
    >
      <h2 className="font-display text-3xl md:text-5xl font-bold mb-3">
        الألعاب <span className="text-primary text-glow">المدعومة</span>
      </h2>
      <p className="text-muted-foreground text-sm sm:text-base max-w-xl mx-auto">
        تعزيز، شحن، وتدريب لأشهر الألعاب — اختر لعبتك وابدأ
      </p>
    </motion.div>

    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
      {gameNames.map((game, i) => {
        const img = getGameImage(game);
        return (
          <motion.div
            key={game}
            custom={i}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={fadeUp}
            whileHover={{ y: -6, scale: 1.03, transition: { duration: 0.25 } }}
            onClick={onScrollToOrder}
            className="group relative rounded-xl overflow-hidden border border-border/50 bg-card/60 backdrop-blur-sm cursor-pointer"
          >
            <div className="relative aspect-square bg-gradient-to-b from-primary/5 to-background/80 flex items-center justify-center p-4 sm:p-5 overflow-hidden">
              {img ? (
                <img
                  src={img}
                  alt={game}
                  className="h-16 w-16 sm:h-20 sm:w-20 md:h-28 md:w-28 object-contain drop-shadow-[0_0_20px_hsl(0_85%_50%/0.3)] transition-transform duration-300 group-hover:scale-110"
                  loading="lazy"
                />
              ) : (
                <Gamepad2 className="h-12 w-12 sm:h-16 sm:w-16 text-primary/30" />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-primary/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
            </div>
            <div className="p-2 sm:p-3 text-center border-t border-border/30">
              <h3 className="font-display font-bold text-foreground text-[11px] sm:text-xs md:text-sm">{game}</h3>
              <div className="flex items-center justify-center gap-1 mt-1">
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-green-500 animate-pulse" />
                <span className="text-[9px] sm:text-[10px] text-muted-foreground">متاح الآن</span>
              </div>
            </div>
          </motion.div>
        );
      })}
    </div>
  </section>
);

export default GamesShowcase;
