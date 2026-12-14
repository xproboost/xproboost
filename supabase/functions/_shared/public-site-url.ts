const DEFAULT_PUBLIC_SITE_URL = "https://xproboost.vercel.app";

export function normalizePublicSiteUrl(value: string | undefined): string {
  if (!value?.trim()) return DEFAULT_PUBLIC_SITE_URL;
  try {
    const parsed = new URL(value.trim());
    if (parsed.protocol !== "https:" || parsed.username || parsed.password) return DEFAULT_PUBLIC_SITE_URL;
    return parsed.origin;
  } catch {
    return DEFAULT_PUBLIC_SITE_URL;
  }
}
