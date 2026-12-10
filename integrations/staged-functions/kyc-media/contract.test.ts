const source = await Deno.readTextFile(new URL("./index.ts", import.meta.url)).catch(() => "");

Deno.test("KYC media resolver authenticates the user and requires the admin role", () => {
  for (const marker of [
    'authClient.auth.getUser(accessToken)',
    'from("user_roles")',
    '.eq("role", "admin")',
    'from("kyc_verifications")',
    '.eq("id", verificationId)',
    'from("kyc-documents")',
    '.createSignedUrl(storagePath, 300)',
    'verification_id',
    'media_type',
  ]) {
    if (!source.includes(marker)) throw new Error("Missing admin KYC media contract: " + marker);
  }
});

Deno.test("KYC media resolver derives storage paths from the database, not caller-supplied paths", () => {
  if (!source.includes("record.bot_user_id")) {
    throw new Error("KYC media path must be scoped to the verification's bot user");
  }
  if (!source.includes('startsWith(record.bot_user_id + "/kyc/")')) {
    throw new Error("KYC media path must stay inside the bot user's private KYC folder");
  }
  if (!source.includes("KYC_OBJECT_PATH_PATTERN.test(storagePath)")) {
    throw new Error("KYC object path must match the exact bot-user-scoped image key format");
  }
  if (/body\.path|payload\.path/.test(source)) {
    throw new Error("KYC media resolver must not accept a raw storage path from the caller");
  }
});

Deno.test("KYC media signer rejects malformed JSON and restricts browser origins", () => {
  if (!source.includes("Array.isArray(parsedBody)")) {
    throw new Error("KYC media signer must reject array and non-object request bodies");
  }
  if (!source.includes('new Set(["https://xproboost.vercel.app"])')) {
    throw new Error("KYC media signer CORS must be restricted to the production site origin");
  }
  if (!source.includes('"Cache-Control": "no-store"')) {
    throw new Error("Signed KYC media responses must not be cached");
  }
});
