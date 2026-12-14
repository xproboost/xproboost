import { normalizePublicSiteUrl } from "./public-site-url.ts";

Deno.test("public site URL keeps the configured HTTPS origin and removes paths", () => {
  const result = normalizePublicSiteUrl("https://xproboost.vercel.app/account/link-telegram/");
  if (result !== "https://xproboost.vercel.app") throw new Error("Expected normalized website origin");
});

Deno.test("public site URL falls back for insecure or malformed values", () => {
  for (const value of ["http://xproboost.vercel.app", "javascript:alert(1)", "not a URL"]) {
    if (normalizePublicSiteUrl(value) !== "https://xproboost.vercel.app") {
      throw new Error("Unsafe URL was not replaced with the canonical HTTPS origin");
    }
  }
});

Deno.test("public site URL falls back when configuration is absent", () => {
  if (normalizePublicSiteUrl(undefined) !== "https://xproboost.vercel.app") {
    throw new Error("Missing URL did not use canonical website origin");
  }
});
