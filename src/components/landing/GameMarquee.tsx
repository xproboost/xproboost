import GameImage from "@/components/GameImage";
import { lazy, memo } from "react";
import { getGameImage } from "@/lib/gameImages";

interface GameMarqueeProps {
  gameNames: string[];
}

const GameMarquee = memo(({ gameNames }: GameMarqueeProps) => {
  const items = [...gameNames, ...gameNames];

  return (
    <section className="relative z-10 py-6 sm:py-8 overflow-hidden">
      <div className="absolute inset-y-0 left-0 w-16 sm:w-24 bg-gradient-to-r from-background to-transparent z-10 pointer-events-none" />
      <div className="absolute inset-y-0 right-0 w-16 sm:w-24 bg-gradient-to-l from-background to-transparent z-10 pointer-events-none" />

      <div className="flex animate-marquee gap-4 sm:gap-8 w-max">
        {items.map((game, i) => {
          const img = getGameImage(game);
          return (
            <div
              key={`${game}-${i}`}
              className="flex items-center gap-2 sm:gap-3 px-3 sm:px-5 py-2 sm:py-3 rounded-xl bg-card/40 border border-border/20 backdrop-blur-sm shrink-0 hover:border-primary/30 transition-colors"
            >
              {img ? (
                <GameImage game={game} sizes="32px" className="h-6 w-6 sm:h-8 sm:w-8" />
              ) : (
                <div className="h-6 w-6 sm:h-8 sm:w-8 rounded bg-primary/10 flex items-center justify-center text-xs">🎮</div>
              )}
              <span className="font-display font-bold text-xs sm:text-sm text-foreground whitespace-nowrap">{game}</span>
              <span className="h-1.5 w-1.5 rounded-full bg-gaming-green animate-pulse" />
            </div>
          );
        })}
      </div>
    </section>
  );
});

GameMarquee.displayName = "GameMarquee";

export default GameMarquee;
