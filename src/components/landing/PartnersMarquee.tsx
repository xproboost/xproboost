import { motion } from "framer-motion";
import { Shield, Award, Gem, Crown, Flame, Zap, Star, Trophy } from "lucide-react";

const partners = [
  { name: "ProGaming MENA", icon: Shield },
  { name: "Elite Boosters", icon: Award },
  { name: "Diamond League", icon: Gem },
  { name: "Royal Esports", icon: Crown },
  { name: "Firestorm Team", icon: Flame },
  { name: "Neon Arena", icon: Zap },
  { name: "Stellar Gaming", icon: Star },
  { name: "Champion Guild", icon: Trophy },
];

const PartnersMarquee = () => {
  const doubled = [...partners, ...partners];

  return (
    <section className="relative py-14 sm:py-20 overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-10"
        >
          <p className="text-xs sm:text-sm text-muted-foreground uppercase tracking-[0.3em] font-display font-bold mb-2">
            موثوقون من قِبَل
          </p>
          <h2 className="font-display text-2xl sm:text-4xl font-bold">
            <span className="text-primary drop-shadow-[0_0_15px_hsl(var(--primary)/0.5)]">فرق واحترافيون</span> حول العالم
          </h2>
        </motion.div>
      </div>

      <div className="relative">
        <div className="absolute inset-y-0 right-0 w-24 sm:w-40 bg-gradient-to-l from-background to-transparent z-10 pointer-events-none" />
        <div className="absolute inset-y-0 left-0 w-24 sm:w-40 bg-gradient-to-r from-background to-transparent z-10 pointer-events-none" />

        <div className="flex overflow-hidden">
          <motion.div
            className="flex gap-6 shrink-0 pr-6"
            animate={{ x: ["0%", "-50%"] }}
            transition={{ duration: 30, repeat: Infinity, ease: "linear" }}
          >
            {doubled.map((p, i) => (
              <div
                key={i}
                className="group flex items-center gap-3 shrink-0 px-6 py-4 rounded-xl bg-card/40 border border-white/5 backdrop-blur-sm hover:border-primary/40 hover:bg-card/60 transition-all"
              >
                <div className="h-10 w-10 rounded-lg bg-gradient-to-br from-primary/20 to-transparent border border-primary/20 flex items-center justify-center group-hover:shadow-[0_0_20px_hsl(var(--primary)/0.5)] transition-shadow">
                  <p.icon className="h-5 w-5 text-primary" />
                </div>
                <span className="font-display font-bold text-sm sm:text-base whitespace-nowrap text-foreground/80">
                  {p.name}
                </span>
              </div>
            ))}
          </motion.div>
        </div>
      </div>
    </section>
  );
};

export default PartnersMarquee;
