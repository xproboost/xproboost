import { supabase } from "@/integrations/supabase/client";

export type KycMediaType = "id_photo" | "selfie_photo";

const EXPECTED_SUPABASE_HOST = "dmwvdyhmcgxzgcxhseur.supabase.co";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function getKycSignedMedia(
  verificationId: string,
  mediaType: KycMediaType,
): Promise<string> {
  if (!UUID_PATTERN.test(verificationId)
    || (mediaType !== "id_photo" && mediaType !== "selfie_photo")) {
    throw new Error("طلب عرض المستند غير صالح.");
  }

  const { data, error } = await supabase.functions.invoke("kyc-media", {
    body: { verification_id: verificationId, media_type: mediaType },
  });

  if (error || typeof data?.signedUrl !== "string" || data.expiresIn !== 300) {
    throw new Error("تعذر فتح مستند التحقق بأمان.");
  }

  let signedUrl: URL;
  try {
    signedUrl = new URL(data.signedUrl);
  } catch {
    throw new Error("تعذر فتح مستند التحقق بأمان.");
  }

  if (signedUrl.protocol !== "https:"
    || signedUrl.hostname !== EXPECTED_SUPABASE_HOST
    || !!signedUrl.username
    || !!signedUrl.password
    || !!signedUrl.hash
    || !signedUrl.pathname.includes("/storage/v1/object/sign/kyc-documents/")) {
    throw new Error("تعذر فتح مستند التحقق بأمان.");
  }

  return signedUrl.toString();
}
