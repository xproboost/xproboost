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

// Cinematic banners (16:9)
import pubgBanner from "@/assets/games/banners/pubg-mobile.jpg";
import mlBanner from "@/assets/games/banners/mobile-legends.jpg";
import cocBanner from "@/assets/games/banners/clash-of-clans.jpg";
import brawlBanner from "@/assets/games/banners/brawl-stars.jpg";
import crBanner from "@/assets/games/banners/clash-royale.jpg";
import squadBanner from "@/assets/games/banners/squad-busters.jpg";
import mocoBanner from "@/assets/games/banners/moco.jpg";
import ffBanner from "@/assets/games/banners/free-fire.jpg";
import codBanner from "@/assets/games/banners/cod-mobile.jpg";
import genshinBanner from "@/assets/games/banners/genshin-impact.jpg";
import hokBanner from "@/assets/games/banners/honor-of-kings.jpg";
import fortniteBanner from "@/assets/games/banners/fortnite.jpg";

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

const gameBannerMap: Record<string, string> = {
  "PUBG Mobile": pubgBanner,
  "Mobile Legends: Bang Bang": mlBanner,
  "Clash of Clans": cocBanner,
  "Brawl Stars": brawlBanner,
  "Clash Royale": crBanner,
  "Squad Busters": squadBanner,
  "MO.CO": mocoBanner,
  "Free Fire": ffBanner,
  "Call of Duty: Mobile": codBanner,
  "Genshin Impact": genshinBanner,
  "Honor of Kings": hokBanner,
  "Fortnite Mobile": fortniteBanner,
};

export function getGameImage(gameName: string): string | null {
  return gameImageMap[gameName] || null;
}

export function getGameBanner(gameName: string): string | null {
  return gameBannerMap[gameName] || null;
}
