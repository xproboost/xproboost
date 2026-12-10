export const FALLBACK_USD_TO_EGP = 50;
const RATE_ENDPOINT = "/functions/v1/exchange-rate";
const RATE_TIMEOUT_MS = 3500;

export type FetchLike = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export async function loadUsdToEgpRate(
  supabaseUrl: string,
  publicKey: string,
  fetcher: FetchLike = fetch,
): Promise<number> {
  const baseUrl = supabaseUrl.trim().replace(/\/+$/, "");
  if (!baseUrl || !publicKey.trim()) return FALLBACK_USD_TO_EGP;

  try {
    const response = await fetcher(baseUrl + RATE_ENDPOINT, {
      method: "GET",
      headers: {
        apikey: publicKey,
        Authorization: "Bearer " + publicKey,
      },
      signal: AbortSignal.timeout(RATE_TIMEOUT_MS),
    });
    if (!response.ok) return FALLBACK_USD_TO_EGP;

    const payload = await response.json() as { rate?: unknown };
    const rate = Number(payload?.rate);
    if (!Number.isFinite(rate) || rate <= 0 || rate > 1000) {
      return FALLBACK_USD_TO_EGP;
    }
    return rate;
  } catch {
    return FALLBACK_USD_TO_EGP;
  }
}

export function formatPriceBothCurrencies(
  value: unknown,
  exchangeRate: number,
  decimals = 2,
): string {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0) return "السعر عند الطلب";
  const rate = Number.isFinite(exchangeRate) && exchangeRate > 0 && exchangeRate <= 1000
    ? exchangeRate
    : FALLBACK_USD_TO_EGP;
  return "$" + amount.toFixed(decimals) + " (" + Math.round(amount * rate) + " ج.م)";
}
