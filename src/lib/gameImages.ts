// Local media is resolved by Vite at build time, never by constructed browser paths.
import fallbackIcon from "@/assets/xpro-logo.png";
const files = import.meta.glob<string>("/src/assets/games/**/*.{webp,jpg,png}", {
  eager: true, query: "?url", import: "default",
});
export interface ResponsiveImage { src: string; srcSet: string; sizes: string }
export interface GameAsset { name: string; aliases: readonly string[]; icon: ResponsiveImage; banner: ResponsiveImage }
function media(folder: string, stem: string, widths: readonly number[], sizes: string): ResponsiveImage {
  const variants = widths.map(width => ({ width, url: files[`/src/assets/games/${folder}/${stem}-${width}.webp`] }));
  if (variants.some(v => !v.url)) throw new Error(`Missing bundled game asset: ${folder}/${stem}`);
  return { src: variants[1]?.url || variants[0].url, srcSet: variants.map(v => `${v.url} ${v.width}w`).join(", "), sizes };
}
function asset(name: string, key: string, stem: string, aliases: readonly string[]): GameAsset {
  return { name, aliases, icon: media("icons", key, [96,192,384], "(min-width: 640px) 96px, 64px"),
    banner: media("banners/thumbs", stem, [480,800,1280], "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw") };
}
export const GAME_ASSETS = {
  pubg: asset("PUBG Mobile", "pubg", "pubg-mobile", ["PUBG"]),
  ml: asset("Mobile Legends: Bang Bang", "ml", "mobile-legends", ["Mobile Legends", "MLBB"]),
  coc: asset("Clash of Clans", "coc", "clash-of-clans", []),
  brawl: asset("Brawl Stars", "brawl", "brawl-stars", []),
  cr: asset("Clash Royale", "cr", "clash-royale", []),
  squad: asset("Squad Busters", "squad", "squad-busters", []),
  moco: asset("MO.CO", "moco", "moco", ["mo co"]),
  ff: asset("Free Fire", "ff", "free-fire", []),
  codm: asset("Call of Duty: Mobile", "codm", "cod-mobile", ["Call of Duty Mobile", "COD Mobile", "CODM"]),
  genshin: asset("Genshin Impact", "genshin", "genshin-impact", []),
  hok: asset("Honor of Kings", "hok", "honor-of-kings", []),
  fortnite: asset("Fortnite Mobile", "fortnite", "fortnite", ["Fortnite"]),
} satisfies Record<string, GameAsset>;
export type GameAssetKey = keyof typeof GAME_ASSETS;
const normalize = (name: string) => name.toLowerCase().replace(/[^a-z0-9\u0600-\u06ff]/g, "");
export function resolveGameAsset(name: string): GameAsset | undefined {
  const key = normalize(name);
  return Object.values(GAME_ASSETS).find(a => [a.name, ...a.aliases].some(n => normalize(n) === key));
}
// Only same-origin hosted media is trusted as a catalog override. Existing database values are not altered.
export function isSafeMediaUrl(url: string | null | undefined): url is string {
  return typeof url === "string" && /^\/(?:__l5e\/assets-v1\/|assets\/)[^\s]+$/.test(url) && !url.includes("..");
}
type Media = { name: string; image_url?: string | null; banner_url?: string | null };
const overrides = new Map<string, Media>();
export function registerGameMedia(items: Media[]) { for (const item of items) overrides.set(normalize(item.name), item); }
export function clearGameMediaRegistry() { overrides.clear(); }
export function getGameImage(name: string): string {
  const local = resolveGameAsset(name)?.icon.src;
  const override = overrides.get(normalize(name))?.image_url;
  return local || (isSafeMediaUrl(override) ? override : fallbackIcon);
}
export function getGameBanner(name: string): string {
  const local = resolveGameAsset(name)?.banner.src;
  const override = overrides.get(normalize(name))?.banner_url;
  return local || (isSafeMediaUrl(override) ? override : fallbackIcon);
}
export function getGameBannerResponsive(name: string): ResponsiveImage | null { return resolveGameAsset(name)?.banner || null; }
export function getGameIconResponsive(name: string): ResponsiveImage | null { return resolveGameAsset(name)?.icon || null; }
