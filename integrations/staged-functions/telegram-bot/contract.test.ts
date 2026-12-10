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

Deno.test("Telegram media download errors never echo tokenized request URLs", () => {
  const downloadStart = source.indexOf("async function downloadTelegramImage");
  const downloadEnd = source.indexOf("\nasync function storeKycPhoto", downloadStart + 1);
  if (downloadStart < 0 || downloadEnd < 0) throw new Error("Safe Telegram image downloader is missing");
  const downloader = source.slice(downloadStart, downloadEnd);

  for (const marker of [
    "AbortSignal.timeout(15000)",
    "catch {",
    "تعذر تنزيل الصورة من Telegram.",
    "maxBytes",
    "KYC_IMAGE_EXTENSIONS[mimeType]",
  ]) {
    if (!downloader.includes(marker)) throw new Error("Missing safe Telegram download contract: " + marker);
  }
  if (downloader.includes("error.message") || downloader.includes("throw error")) {
    throw new Error("Telegram download exceptions must not expose the tokenized URL");
  }
  if (source.includes("paymentFileUrl")) {
    throw new Error("Payment proof flow must use the sanitized Telegram image downloader");
  }
  if (!source.includes("downloadTelegramImage(filePath, 8 * 1024 * 1024)")) {
    throw new Error("Payment proof flow is not using the sanitized downloader");
  }
});
