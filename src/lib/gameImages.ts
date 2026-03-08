import pubgMobile from "@/assets/games/pubg-mobile.png";
import mobileLegends from "@/assets/games/mobile-legends.png";
import clashOfClans from "@/assets/games/clash-of-clans.png";
import brawlStars from "@/assets/games/brawl-stars.png";
import clashRoyale from "@/assets/games/clash-royale.png";
import squadBusters from "@/assets/games/squad-busters.png";
import moco from "@/assets/games/moco.png";
import freeFire from "@/assets/games/free-fire.png";
import codMobile from "@/assets/games/cod-mobile.png";
import genshinImpact from "@/assets/games/genshin-impact.png";
import honorOfKings from "@/assets/games/honor-of-kings.png";
import fortnite from "@/assets/games/fortnite.png";

const gameImageMap: Record<string, string> = {
  "PUBG Mobile": pubgMobile,
  "Mobile Legends: Bang Bang": mobileLegends,
  "Clash of Clans": clashOfClans,
  "Brawl Stars": brawlStars,
  "Clash Royale": clashRoyale,
  "Squad Busters": squadBusters,
  "MO.CO": moco,
  "Free Fire": freeFire,
  "Call of Duty: Mobile": codMobile,
  "Genshin Impact": genshinImpact,
  "Honor of Kings": honorOfKings,
  "Fortnite Mobile": fortnite,
};

export function getGameImage(gameName: string): string | null {
  return gameImageMap[gameName] || null;
}
