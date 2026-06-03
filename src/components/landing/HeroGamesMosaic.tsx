import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { getGameBanner, getGameBannerResponsive, getGameImage } from "@/lib/gameImages";
import { Flame } from "lucide-react";

const FEATURED = [
  "PUBG Mobile",
  "Mobile Legends: Bang Bang",
  "Free Fire",
  "Call of Duty: Mobile",
  "Clash of Clans",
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
    const t = setInterval(() => setOffset(o => (o + 1) % FEATURED.length), 3200);
    return () => clearInterval(t);
  }, []);

  const slot = (i: number) => FEATURED[(offset + i) % FEATURED.length];

  return (
    <div className="relative w-full max-w-md mx-auto aspect-[5/6] sm:aspect-square">
      {/* Ambient glow */}
      <div className="absolute -inset-6 rounded-[2rem] bg-primary/20 blur-3xl pointer-events-none" />

      <div className="relative grid grid-cols-2 grid-rows-3 sm:grid-rows-2 gap-2 sm:gap-3 h-full">
        {/* Featured large tile */}
        <Tile name={slot(0)} className="col-span-2 row-span-1 sm:row-span-2 sm:col-span-1" featured onClick={onClick} />
        <Tile name={slot(1)} className="col-span-1 row-span-1" onClick={onClick} />
        <Tile name={slot(2)} className="col-span-1 row-span-1" onClick={onClick} />
      </div>

      {/* Floating live badge */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
        className="absolute -bottom-2 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-background/90 backdrop-blur-md border border-primary/40 shadow-[0_8px_24px_hsl(var(--primary)/0.35)]"
      >
        <Flame className="h-3.5 w-3.5 text-primary" />
        <span className="text-[11px] font-display font-bold text-foreground whitespace-nowrap">
          +{FEATURED.length} لعبة متاحة الآن
        </span>
      </motion.div>
    </div>
  );
};

const Tile = ({
  name,
  className = "",
  featured = false,
  onClick,
}: {
  name: string;
  className?: string;
  featured?: boolean;
  onClick?: () => void;
}) => {
  const banner = getGameBanner(name);
  const bannerR = getGameBannerResponsive(name);
  const logo = getGameImage(name);

  return (
    <button
      onClick={onClick}
      className={`relative overflow-hidden rounded-2xl border border-border/40 bg-card group cursor-pointer ${className}`}
    >
      <AnimatePresence mode="wait">
        <motion.img
          key={name}
          src={bannerR?.src || banner || ""}
          srcSet={bannerR?.srcSet}
          sizes="(min-width: 640px) 240px, 50vw"
          alt={name}
          initial={{ opacity: 0, scale: 1.1 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          transition={{ duration: 0.7, ease: "easeOut" }}
          className="absolute inset-0 w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
          loading="eager"
          decoding="async"
        />
      </AnimatePresence>

      <div className="absolute inset-0 bg-gradient-to-t from-background via-background/30 to-transparent" />
      <div className="absolute inset-0 bg-gradient-to-br from-transparent to-primary/15 opacity-0 group-hover:opacity-100 transition-opacity" />

      <div className="absolute bottom-2 right-2 left-2 flex items-center gap-2">
        {logo && (
          <img
            src={logo}
            alt=""
            className={`shrink-0 rounded-lg bg-card/90 backdrop-blur p-1 border border-border/40 ${featured ? "h-9 w-9" : "h-7 w-7"}`}
          />
        )}
        <span className={`font-display font-bold text-foreground drop-shadow-lg leading-tight truncate ${featured ? "text-sm" : "text-[11px]"}`}>
          {name}
        </span>
      </div>
    </button>
  );
};

export default HeroGamesMosaic;
