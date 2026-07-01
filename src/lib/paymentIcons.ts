import instapay from "@/assets/payments/instapay.png";
import vodafoneCash from "@/assets/payments/vodafone-cash.png";
import etisalatCash from "@/assets/payments/etisalat-cash.png";
import usdt from "@/assets/payments/usdt.png";
import wallet from "@/assets/payments/wallet.png";

/**
 * Maps a payment method (by code, name_ar, or name_en) to a custom icon asset.
 * Fallback: returns null so callers can render the emoji from the DB.
 */
export function getPaymentIcon(pm: {
  code?: string | null;
  name_ar?: string | null;
  name_en?: string | null;
  method_type?: string | null;
}): string | null {
  const hay = [pm.code, pm.name_ar, pm.name_en, pm.method_type]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  if (hay.includes("insta")) return instapay;
  if (hay.includes("vodafone") || hay.includes("فودافون")) return vodafoneCash;
  if (hay.includes("etisalat") || hay.includes("اتصالات")) return etisalatCash;
  if (hay.includes("usdt") || hay.includes("crypto") || hay.includes("tether")) return usdt;
  if (hay.includes("wallet") || hay.includes("محفظة") || hay.includes("رصيد")) return wallet;
  return null;
}
