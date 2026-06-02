// Existing fallback assets (kept for games without uploaded replacements)
import brawlStars from "@/assets/games/brawl-stars.png";
import genshinImpact from "@/assets/games/genshin-impact.png";

import brawlBanner from "@/assets/games/banners/brawl-stars.jpg";
import genshinBanner from "@/assets/games/banners/genshin-impact.jpg";

// Uploaded official icons (CDN)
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

const PUBG = pubgAsset.url;
const CODM = codmAsset.url;
const COC = cocAsset.url;
const CR = crAsset.url;
const ML = mlAsset.url;
const FF = ffAsset.url;
const FORTNITE = fortniteAsset.url;
const HOK = hokAsset.url;
const SQUAD = squadAsset.url;
const MOCO = mocoAsset.url;

const gameImageMap: Record<string, string> = {
  "PUBG Mobile": PUBG,
  "Mobile Legends: Bang Bang": ML,
  "Clash of Clans": COC,
  "Brawl Stars": brawlStars,
  "Clash Royale": CR,
  "Squad Busters": SQUAD,
  "MO.CO": MOCO,
  "Free Fire": FF,
  "Call of Duty: Mobile": CODM,
  "Genshin Impact": genshinImpact,
  "Honor of Kings": HOK,
  "Fortnite Mobile": FORTNITE,
};

const gameBannerMap: Record<string, string> = {
  "PUBG Mobile": PUBG,
  "Mobile Legends: Bang Bang": ML,
  "Clash of Clans": COC,
  "Brawl Stars": brawlBanner,
  "Clash Royale": CR,
  "Squad Busters": SQUAD,
  "MO.CO": MOCO,
  "Free Fire": FF,
  "Call of Duty: Mobile": CODM,
  "Genshin Impact": genshinBanner,
  "Honor of Kings": HOK,
  "Fortnite Mobile": FORTNITE,
};

export function getGameImage(gameName: string): string | null {
  return gameImageMap[gameName] || null;
}

export function getGameBanner(gameName: string): string | null {
  return gameBannerMap[gameName] || null;
}
