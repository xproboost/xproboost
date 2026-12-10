const source = await Deno.readTextFile(new URL("./index.ts", import.meta.url));

Deno.test("Telegram KYC images are stored as private object paths, never Telegram file URLs", () => {
  const uploaderStart = source.indexOf("async function storeKycPhoto");
  const uploaderEnd = source.indexOf("\nasync function ", uploaderStart + 1);
  if (uploaderStart < 0 || uploaderEnd < 0) throw new Error("Private KYC photo uploader is missing");
  const uploader = source.slice(uploaderStart, uploaderEnd);

  for (const marker of [
    '.from("kyc-documents")',
    '.upload(storagePath',
    'crypto.randomUUID()',
    'MAX_KYC_PHOTO_BYTES',
    'update({ [column]: storagePath })',
    'remove([storagePath])',
  ]) {
    if (!uploader.includes(marker)) throw new Error("Missing private KYC upload contract: " + marker);
  }

  for (const mime of ['"image/jpeg"', '"image/png"', '"image/webp"']) {
    if (!source.includes(mime)) throw new Error("Missing allowed KYC image MIME type: " + mime);
  }

  if (uploader.includes("id_photo_url: fileUrl") || uploader.includes("selfie_photo_url: fileUrl")) {
    throw new Error("A Telegram file URL must never be persisted in a KYC record");
  }
});

Deno.test("Telegram KYC photo handlers use the private storage uploader for both media types", () => {
  if (!source.includes('storeKycPhoto(state.botUserId, fileId, "id_photo_url")')) {
    throw new Error("Identity document handler does not use private storage");
  }
  if (!source.includes('storeKycPhoto(state.botUserId, fileId, "selfie_photo_url")')) {
    throw new Error("Selfie handler does not use private storage");
  }
  if (source.includes("const fileUrl = `https://api.telegram.org/file/bot")) {
    throw new Error("Telegram bot token URL construction must not remain in KYC persistence flow");
  }
});
