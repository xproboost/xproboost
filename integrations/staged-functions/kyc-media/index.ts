import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const ALLOWED_ORIGINS = new Set(["https://xproboost.vercel.app"]);
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const KYC_OBJECT_PATH_PATTERN = /^[0-9a-f-]{36}\/kyc\/(?:identity|selfie)-[0-9a-f-]{36}\.(?:jpg|png|webp)$/i;

function getCorsHeaders(req: Request): HeadersInit {
  const requestOrigin = req.headers.get("Origin") || "";
  const allowedOrigin = ALLOWED_ORIGINS.has(requestOrigin)
    ? requestOrigin
    : "https://xproboost.vercel.app";
  return {
    "Access-Control-Allow-Origin": allowedOrigin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
    "Vary": "Origin",
  };
}

function respond(req: Request, status: number, payload: Record<string, unknown>): Response {
  return new Response(JSON.stringify(payload), { status, headers: getCorsHeaders(req) });
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: getCorsHeaders(req) });
  if (req.method !== "POST") return respond(req, 405, { error: "method_not_allowed" });

  const authorization = req.headers.get("Authorization") || "";
  const accessToken = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
  if (!accessToken) return respond(req, 401, { error: "authentication_required" });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return respond(req, 500, { error: "media_service_unavailable" });
  }

  try {
    const authClient = createClient(supabaseUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: "Bearer " + accessToken } },
    });
    const { data: userResult, error: userError } = await authClient.auth.getUser(accessToken);
    if (userError || !userResult.user) return respond(req, 401, { error: "invalid_session" });

    const { data: adminRole, error: roleError } = await authClient
      .from("user_roles")
      .select("user_id")
      .eq("user_id", userResult.user.id)
      .eq("role", "admin")
      .maybeSingle();

    if (roleError) return respond(req, 500, { error: "authorization_check_failed" });
    if (!adminRole) return respond(req, 403, { error: "administrator_required" });

    let parsedBody: unknown;
    try {
      parsedBody = await req.json();
    } catch {
      return respond(req, 400, { error: "invalid_request_body" });
    }
    if (!parsedBody || typeof parsedBody !== "object" || Array.isArray(parsedBody)) {
      return respond(req, 400, { error: "invalid_request_body" });
    }
    const body = parsedBody as Record<string, unknown>;

    const verificationId = typeof body.verification_id === "string" ? body.verification_id.trim() : "";
    const mediaType = body.media_type;
    if (!UUID_PATTERN.test(verificationId)
      || (mediaType !== "id_photo" && mediaType !== "selfie_photo")) {
      return respond(req, 400, { error: "invalid_media_request" });
    }

    const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: record, error: recordError } = await serviceClient
      .from("kyc_verifications")
      .select("bot_user_id, id_photo_url, selfie_photo_url")
      .eq("id", verificationId)
      .maybeSingle();

    if (recordError) return respond(req, 500, { error: "verification_lookup_failed" });
    if (!record || typeof record.bot_user_id !== "string" || !UUID_PATTERN.test(record.bot_user_id)) {
      return respond(req, 404, { error: "verification_not_found" });
    }

    const storagePath = mediaType === "id_photo" ? record.id_photo_url : record.selfie_photo_url;
    if (typeof storagePath !== "string" || !storagePath
      || !storagePath.startsWith(record.bot_user_id + "/kyc/")
      || !KYC_OBJECT_PATH_PATTERN.test(storagePath)) {
      return respond(req, 404, { error: "private_media_not_found" });
    }

    const { data: signedMedia, error: signingError } = await serviceClient
      .storage
      .from("kyc-documents")
      .createSignedUrl(storagePath, 300);

    if (signingError || !signedMedia?.signedUrl) {
      return respond(req, 500, { error: "media_signing_failed" });
    }

    return respond(req, 200, { signedUrl: signedMedia.signedUrl, expiresIn: 300 });
  } catch {
    // Do not log request bodies, document paths, signed URLs, or authorization material.
    return respond(req, 500, { error: "media_service_error" });
  }
});
