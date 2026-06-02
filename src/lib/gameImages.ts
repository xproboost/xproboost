// Cinematic 16:9 banners (generated from official icons)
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

// Official square icons (CDN — from uploaded assets)
import pubgAsset from "@/assets/games/uploaded/pubg.webp.asset.json";
import codmAsset from "@/assets/games/uploaded/codm.webp.asset.json";
import cocAsset from "@/assets/games/uploaded/coc.webp.asset.json";
import crAsset from "@/assets/games/uploaded/cr.webp.asset.json";
import mlAsset from "@/assets/games/uploaded/ml.webp.asset.json";
import ffAsset from "@/assets/games/uploaded/ff.webp.asset.json";
import fortniteAsset from "@/assets/games/uploaded/fortnite.jpeg.asset.json";
import hokAsset from "@/assets/games/uploaded/hok.jpeg.asset.json";
import squadAsset from "@/assets/games/uploaded/squad.jpeg.asset.json";
import mocoAsset from "@/assets/games/uploaded/moco.jpeg.asset.json";
import brawlAsset from "@/assets/games/uploaded/brawl.webp.asset.json";
import genshinAsset from "@/assets/games/uploaded/genshin.webp.asset.json";

const gameImageMap: Record<string, string> = {
  "PUBG Mobile": pubgAsset.url,
  "Mobile Legends: Bang Bang": mlAsset.url,
  "Clash of Clans": cocAsset.url,
  "Brawl Stars": brawlAsset.url,
  "Clash Royale": crAsset.url,
  "Squad Busters": squadAsset.url,
  "MO.CO": mocoAsset.url,
  "Free Fire": ffAsset.url,
  "Call of Duty: Mobile": codmAsset.url,
  "Genshin Impact": genshinAsset.url,
  "Honor of Kings": hokAsset.url,
  "Fortnite Mobile": fortniteAsset.url,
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
