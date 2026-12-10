import type { Json } from "@/integrations/supabase/types";

const PUBLIC_PAYMENT_DETAIL_LABELS: Record<string, string> = {
  account_number: "رقم الحساب",
  account_name: "اسم الحساب",
  bank_name: "البنك",
  wallet_number: "رقم المحفظة",
  phone_number: "رقم الهاتف",
  wallet_provider: "المحفظة",
  iban: "IBAN",
  swift: "SWIFT",
  branch: "الفرع",
  address: "العنوان",
  merchant_id: "معرّف التاجر",
  merchant_reference: "مرجع التاجر",
  reference: "الرقم المرجعي",
  payment_link: "رابط الدفع",
  qr_code_url: "رابط QR",
  receiver_name: "اسم المستلم",
  receiver_phone: "هاتف المستلم",
  cash_code: "كود الدفع النقدي",
  cash_agent: "وكيل الدفع",
  service_name: "الخدمة",
};

export function getPublicPaymentDetails(details: Json | null | undefined): Array<[string, string, string]> {
  if (!details || typeof details !== "object" || Array.isArray(details)) return [];

  return Object.entries(details)
    .filter(([key, value]) =>
      Object.prototype.hasOwnProperty.call(PUBLIC_PAYMENT_DETAIL_LABELS, key.toLowerCase())
      && (typeof value === "string" || typeof value === "number")
      && String(value).trim().length > 0
    )
    .map(([key, value]) => [
      key,
      PUBLIC_PAYMENT_DETAIL_LABELS[key.toLowerCase()],
      String(value),
    ] as [string, string, string]);
}
