import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { getGameBanner, getGameBannerResponsive, getGameImage } from "@/lib/gameImages";
import { Zap } from "lucide-react";

const FEATURED = [
  "Free Fire",
  "Call of Duty: Mobile",
  "Clash of Clans",
  "PUBG Mobile",
  "Mobile Legends: Bang Bang",
  "Brawl Stars",
  "Genshin Impact",
  "Fortnite Mobile",
];

interface Props {
  onClick?: () => void;
}

const HeroGamesMosaic = ({ onClick }: Props) => {
  const [offset, setOffset] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setOffset(o => (o + 1) % FEATURED.length), 4000);
    return () => clearInterval(t);
  }, []);

  const slot = (i: number) => FEATURED[(offset + i) % FEATURED.length];

  return (
    <div className="relative w-full max-w-md mx-auto h-[420px] sm:h-[520px] lg:h-[600px]">
      {/* Ambient red glow */}
      <div className="absolute inset-0 -m-8 bg-primary/15 blur-[100px] rounded-full pointer-events-none" />

      {/* Main large card (center) */}
      <Card
        name={slot(0)}
        badge="PRO ESPORTS"
        size="lg"
        onClick={onClick}
        className="absolute z-20 left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[58%] h-[82%] shadow-[0_25px_60px_-15px_hsl(var(--primary)/0.45)]"
      />

      {/* Secondary card – top right (RTL: visually right) */}
      <Card
        name={slot(1)}
        size="sm"
        onClick={onClick}
        className="absolute z-10 top-0 right-0 w-[50%] h-[44%] rotate-[6deg] hover:rotate-0 transition-transform duration-500 shadow-2xl"
      />

      {/* Secondary card – bottom left */}
      <Card
        name={slot(2)}
        size="sm"
        onClick={onClick}
        className="absolute z-30 bottom-0 left-0 w-[50%] h-[44%] -rotate-[6deg] hover:rotate-0 transition-transform duration-500 shadow-2xl"
      />

      {/* Floating badge (light, contrast pop) */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
        className="absolute -bottom-3 right-2 z-40 bg-foreground text-background rounded-2xl px-3 py-2 flex items-center gap-2 shadow-[0_15px_40px_-10px_rgba(0,0,0,0.6)]"
      >
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <Zap className="h-4 w-4" />
        </span>
        <div className="flex flex-col leading-tight text-right">
          <span className="text-[11px] font-display font-extrabold">أكثر من +{FEATURED.length}</span>
          <span className="text-[9px] opacity-70">لعبة متاحة للتعزيز</span>
        </div>
      </motion.div>
    </div>
  );
};

const Card = ({
  name,
  className = "",
  size = "sm",
  badge,
  onClick,
}: {
  name: string;
  className?: string;
  size?: "sm" | "lg";
  badge?: string;
  onClick?: () => void;
}) => {
  const banner = getGameBanner(name);
  const bannerR = getGameBannerResponsive(name);
  const logo = getGameImage(name);

  return (
    <button
      onClick={onClick}
      aria-label={name}
      className={`group overflow-hidden rounded-3xl border border-white/10 bg-card cursor-pointer ${className}`}
    >
      <AnimatePresence mode="wait">
        <motion.img
          key={name}
          src={bannerR?.src || banner || ""}
          srcSet={bannerR?.srcSet}
          sizes="(min-width: 1024px) 320px, (min-width: 640px) 260px, 50vw"
          alt={name}
          initial={{ opacity: 0, scale: 1.08 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.96 }}
          transition={{ duration: 0.7, ease: "easeOut" }}
          className="absolute inset-0 w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
          loading="eager"
          decoding="async"
        />
      </AnimatePresence>

      <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />

      {size === "lg" ? (
        <div className="absolute bottom-0 inset-x-0 p-5 text-right">
          {badge && (
            <span className="inline-block bg-primary text-primary-foreground text-[10px] font-display font-extrabold tracking-widest px-2 py-1 rounded mb-2">
              {badge}
            </span>
          )}
          <h3 className="font-display font-bold text-white text-lg sm:text-xl uppercase tracking-tight drop-shadow-lg">
            {name}
          </h3>
        </div>
      ) : (
        <div className="absolute bottom-2 right-2 left-2 flex items-center gap-2">
          {logo && (
            <img
              src={logo}
              alt=""
              className="shrink-0 h-7 w-7 rounded-lg bg-card/90 backdrop-blur p-1 border border-white/20"
            />
          )}
          <span className="font-display font-bold text-white text-[11px] sm:text-xs drop-shadow-md truncate">
            {name}
          </span>
        </div>
      )}
    </button>
  );
};

export default HeroGamesMosaic;
