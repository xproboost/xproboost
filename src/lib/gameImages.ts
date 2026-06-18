// Eagerly glob all generated variants — Vite returns hashed URLs
const bannerVariants = import.meta.glob<{ default: string }>(
  "@/assets/games/banners/thumbs/*.webp",
  { eager: true, query: "?url", import: "default" },
) as unknown as Record<string, string>;

const iconVariants = import.meta.glob<{ default: string }>(
  "@/assets/games/icons/*.webp",
  { eager: true, query: "?url", import: "default" },
) as unknown as Record<string, string>;

// Full-resolution originals (fallback)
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

// Maps: game name -> short key used in generated thumbnail filenames
const gameKey: Record<string, string> = {
  "PUBG Mobile": "pubg",
  "Mobile Legends: Bang Bang": "ml",
  "Clash of Clans": "coc",
  "Brawl Stars": "brawl",
  "Clash Royale": "cr",
  "Squad Busters": "squad",
  "MO.CO": "moco",
  "Free Fire": "ff",
  "Call of Duty: Mobile": "codm",
  "Genshin Impact": "genshin",
  "Honor of Kings": "hok",
  "Fortnite Mobile": "fortnite",
};

// Banner base file stems match in src/assets/games/banners/thumbs/<stem>-<w>.webp
const bannerStem: Record<string, string> = {
  "PUBG Mobile": "pubg-mobile",
  "Mobile Legends: Bang Bang": "mobile-legends",
  "Clash of Clans": "clash-of-clans",
  "Brawl Stars": "brawl-stars",
  "Clash Royale": "clash-royale",
  "Squad Busters": "squad-busters",
  "MO.CO": "moco",
  "Free Fire": "free-fire",
  "Call of Duty: Mobile": "cod-mobile",
  "Genshin Impact": "genshin-impact",
  "Honor of Kings": "honor-of-kings",
  "Fortnite Mobile": "fortnite",
};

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

function findVariant(map: Record<string, string>, suffix: string): string | null {
  const hit = Object.entries(map).find(([path]) => path.endsWith(suffix));
  return hit ? hit[1] : null;
}

// ---------------- Runtime override registry ----------------
// Allows the app to override icon/banner URLs per game at runtime
// from values stored in the `games` table by admins.
type Media = { image_url?: string | null; banner_url?: string | null };
const registry: Record<string, Media> = {};

export function registerGameMedia(
  items: Array<{ name: string; image_url?: string | null; banner_url?: string | null }>,
) {
  for (const it of items) {
    if (!it?.name) continue;
    registry[it.name] = {
      image_url: it.image_url ?? null,
      banner_url: it.banner_url ?? null,
    };
  }
}

export function clearGameMediaRegistry() {
  for (const k of Object.keys(registry)) delete registry[k];
}

export function getGameImage(gameName: string): string | null {
  return registry[gameName]?.image_url || gameImageMap[gameName] || null;
}

export function getGameBanner(gameName: string): string | null {
  return registry[gameName]?.banner_url || gameBannerMap[gameName] || null;
}

export interface ResponsiveImage {
  src: string;
  srcSet: string;
  sizes: string;
}

const BANNER_WIDTHS = [480, 800, 1280];
const ICON_WIDTHS = [96, 192, 384];

export function getGameBannerResponsive(gameName: string): ResponsiveImage | null {
  // If an admin override is registered, skip responsive variants
  if (registry[gameName]?.banner_url) return null;
  const stem = bannerStem[gameName];
  if (!stem) return null;
  const parts: string[] = [];
  let largest: string | null = null;
  for (const w of BANNER_WIDTHS) {
    const url = findVariant(bannerVariants, `/${stem}-${w}.webp`);
    if (url) {
      parts.push(`${url} ${w}w`);
      largest = url;
    }
  }
  if (!largest) return null;
  return {
    src: largest,
    srcSet: parts.join(", "),
    sizes: "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw",
  };
}

export function getGameIconResponsive(gameName: string): ResponsiveImage | null {
  if (registry[gameName]?.image_url) return null;
  const key = gameKey[gameName];
  if (!key) return null;
  const parts: string[] = [];
  let largest: string | null = null;
  for (const w of ICON_WIDTHS) {
    const url = findVariant(iconVariants, `/${key}-${w}.webp`);
    if (url) {
      parts.push(`${url} ${w}w`);
      largest = url;
    }
  }
  if (!largest) return null;
  return {
    src: largest,
    srcSet: parts.join(", "),
    sizes: "(min-width: 640px) 96px, 64px",
  };
}
