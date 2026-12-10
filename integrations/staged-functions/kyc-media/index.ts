import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
  "Cache-Control": "no-store",
};

function respond(status: number, payload: Record<string, unknown>): Response {
  return new Response(JSON.stringify(payload), { status, headers: corsHeaders });
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return respond(405, { error: "method_not_allowed" });

  const authorization = req.headers.get("Authorization") || "";
  const accessToken = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
  if (!accessToken) return respond(401, { error: "authentication_required" });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return respond(500, { error: "media_service_unavailable" });
  }

  try {
    const authClient = createClient(supabaseUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${accessToken}` } },
    });
    const { data: userResult, error: userError } = await authClient.auth.getUser(accessToken);
    if (userError || !userResult.user) return respond(401, { error: "invalid_session" });

    const { data: adminRole, error: roleError } = await authClient
      .from("user_roles")
      .select("user_id")
      .eq("user_id", userResult.user.id)
      .eq("role", "admin")
      .maybeSingle();

    if (roleError) return respond(500, { error: "authorization_check_failed" });
    if (!adminRole) return respond(403, { error: "administrator_required" });

    let body: Record<string, unknown>;
    try {
      body = await req.json();
    } catch {
      return respond(400, { error: "invalid_request_body" });
    }

    const verificationId = typeof body.verification_id === "string" ? body.verification_id.trim() : "";
    const mediaType = body.media_type;
    if (!UUID_PATTERN.test(verificationId)
      || (mediaType !== "id_photo" && mediaType !== "selfie_photo")) {
      return respond(400, { error: "invalid_media_request" });
    }

    const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: record, error: recordError } = await serviceClient
      .from("kyc_verifications")
      .select("bot_user_id, id_photo_url, selfie_photo_url")
      .eq("id", verificationId)
      .maybeSingle();

    if (recordError) return respond(500, { error: "verification_lookup_failed" });
    if (!record || typeof record.bot_user_id !== "string") {
      return respond(404, { error: "verification_not_found" });
    }

    const storagePath = mediaType === "id_photo" ? record.id_photo_url : record.selfie_photo_url;
    if (typeof storagePath !== "string" || !storagePath
      || !storagePath.startsWith(`${record.bot_user_id}/kyc/`)
      || storagePath.includes("..")
      || storagePath.startsWith("http")
      || storagePath.startsWith("/")) {
      return respond(404, { error: "private_media_not_found" });
    }

    const { data: signedMedia, error: signingError } = await serviceClient
      .storage
      .from("kyc-documents")
      .createSignedUrl(storagePath, 300);

    if (signingError || !signedMedia?.signedUrl) {
      return respond(500, { error: "media_signing_failed" });
    }

    return respond(200, { signedUrl: signedMedia.signedUrl, expiresIn: 300 });
  } catch {
    // Do not log request bodies, document paths, signed URLs, or authorization material.
    return respond(500, { error: "media_service_error" });
  }
});
