import { getGameImage } from "@/lib/gameImages";

interface GameMarqueeProps {
  gameNames: string[];
}

const GameMarquee = ({ gameNames }: GameMarqueeProps) => {
  // Double the list for seamless infinite scroll
  const items = [...gameNames, ...gameNames];

  return (
    <section className="relative z-10 py-8 overflow-hidden">
      <div className="absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-background to-transparent z-10 pointer-events-none" />
      <div className="absolute inset-y-0 right-0 w-24 bg-gradient-to-l from-background to-transparent z-10 pointer-events-none" />

      <div className="flex animate-marquee gap-8 w-max">
        {items.map((game, i) => {
          const img = getGameImage(game);
          return (
            <div
              key={`${game}-${i}`}
              className="flex items-center gap-3 px-5 py-3 rounded-xl bg-card/40 border border-border/20 backdrop-blur-sm shrink-0"
            >
              {img ? (
                <img src={img} alt={game} className="h-8 w-8 object-contain" />
              ) : (
                <div className="h-8 w-8 rounded bg-primary/10 flex items-center justify-center text-xs">🎮</div>
              )}
              <span className="font-display font-bold text-sm text-foreground whitespace-nowrap">
                {game}
              </span>
              <span className="h-1.5 w-1.5 rounded-full bg-green-500 animate-pulse" />
            </div>
          );
        })}
      </div>
    </section>
  );
};

export default GameMarquee;
