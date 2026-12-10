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
  if (!source.includes('startsWith(`${record.bot_user_id}/kyc/`)')) {
    throw new Error("KYC media path must stay inside the bot user's private KYC folder");
  }
  if (/body\.path|payload\.path/.test(source)) {
    throw new Error("KYC media resolver must not accept a raw storage path from the caller");
  }
});
