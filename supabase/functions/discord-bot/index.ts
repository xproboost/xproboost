import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, x-signature-ed25519, x-signature-timestamp",
  "Content-Type": "application/json",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: corsHeaders });

function fromHex(value: string): Uint8Array | null {
  if (!/^[0-9a-f]+$/i.test(value) || value.length % 2 !== 0) return null;
  const bytes = new Uint8Array(value.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = Number.parseInt(value.slice(i * 2, i * 2 + 2), 16);
  return bytes;
}


function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  return buffer;
}

async function verifyDiscordRequest(request: Request, rawBody: string): Promise<boolean> {
  const publicKey = Deno.env.get("DISCORD_PUBLIC_KEY") ?? "";
  const signature = request.headers.get("x-signature-ed25519") ?? "";
  const timestamp = request.headers.get("x-signature-timestamp") ?? "";
  const timestampSeconds = Number(timestamp);
  if (!/^\\d{1,12}$/.test(timestamp) || !Number.isSafeInteger(timestampSeconds) || Math.abs(Date.now() / 1000 - timestampSeconds) > 300) return false;
  const keyBytes = fromHex(publicKey);
  const signatureBytes = fromHex(signature);
  if (!keyBytes || keyBytes.length !== 32 || !signatureBytes || signatureBytes.length !== 64 || !timestamp) return false;

  try {
    const key = await crypto.subtle.importKey("raw", toArrayBuffer(keyBytes), { name: "Ed25519" }, false, ["verify"]);
    const message = new TextEncoder().encode(timestamp + rawBody);
    return await crypto.subtle.verify({ name: "Ed25519" }, key, toArrayBuffer(signatureBytes), toArrayBuffer(message));
  } catch (error) {
    console.error("Discord signature verification failed:", error);
    return false;
  }
}

type DiscordCommand = {
  type?: number;
  name: string;
  description?: string;
  name_localizations?: Record<string, string> | null;
  description_localizations?: Record<string, string> | null;
  options?: unknown[];
  default_member_permissions?: string | null;
  dm_permission?: boolean;
  contexts?: number[];
  integration_types?: number[];
  nsfw?: boolean;
};

function toCommandDefinition(command: Record<string, unknown>): DiscordCommand {
  const allowed = [
    "type", "name", "description", "name_localizations",
    "description_localizations", "options", "default_member_permissions",
    "dm_permission", "contexts", "integration_types", "nsfw",
  ];
  const definition: Record<string, unknown> = {};
  for (const key of allowed) {
    if (key in command) definition[key] = command[key];
  }
  return definition as DiscordCommand;
}

// Register missing global slash commands without deleting commands already configured
// in the Discord application. Runs asynchronously so Discord's PING handshake stays fast.
async function syncDiscordCommands(): Promise<void> {
  const applicationId = Deno.env.get("DISCORD_APPLICATION_ID") ?? "";
  const botToken = Deno.env.get("DISCORD_BOT_TOKEN") ?? "";
  if (!applicationId || !botToken) {
    console.warn("Discord command registration skipped: DISCORD_APPLICATION_ID or DISCORD_BOT_TOKEN is missing.");
    return;
  }

  const endpoint = `https://discord.com/api/v10/applications/${applicationId}/commands`;
  const headers = {
    "Authorization": `Bot ${botToken}`,
    "Content-Type": "application/json",
  };

  const currentResponse = await fetch(endpoint, { headers });
  if (!currentResponse.ok) {
    const detail = (await currentResponse.text()).slice(0, 500);
    throw new Error(`Discord command list request failed (${currentResponse.status}): ${detail}`);
  }

  const current = await currentResponse.json() as Record<string, unknown>[];
  const commands = current.map(toCommandDefinition);
  const required: DiscordCommand[] = [
    { type: 1, name: "help", description: "عرض المساعدة" },
    { type: 1, name: "catalog", description: "عرض الألعاب والخدمات المتاحة" },
  ];

  let changed = false;
  for (const command of required) {
    if (!commands.some((existing) => existing.name === command.name && (existing.type ?? 1) === 1)) {
      commands.push(command);
      changed = true;
    }
  }

  if (!changed) {
    console.info("Discord slash commands already registered; existing commands preserved.");
    return;
  }

  const updateResponse = await fetch(endpoint, {
    method: "PUT",
    headers,
    body: JSON.stringify(commands),
  });
  if (!updateResponse.ok) {
    const detail = (await updateResponse.text()).slice(0, 500);
    throw new Error(`Discord command registration failed (${updateResponse.status}): ${detail}`);
  }
  console.info("Discord slash commands registered; existing global commands preserved.");
}

void syncDiscordCommands().catch((error) => {
  console.error("Discord slash command registration error:", error);
});

async function getCatalogSummary() {
  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!url || !anonKey) throw new Error("Supabase public configuration is missing");
  const supabase = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });

  const [{ data: games, error: gamesError }, { data: services, error: servicesError }] = await Promise.all([
    supabase.from("games").select("name").eq("is_active", true).order("name").limit(25),
    supabase.from("services").select("name, base_price, pricing_type, games(name)").eq("is_active", true).order("sort_order").limit(25),
  ]);
  if (gamesError) throw gamesError;
  if (servicesError) throw servicesError;

  const gameLines = (games ?? []).map((game) => `• ${game.name}`);
  const serviceLines = (services ?? []).map((service: any) =>
    `• ${service.games?.name ?? "لعبة"} — ${service.name}: ${Number(service.base_price).toFixed(2)} USD`
  );
  return [
    "**الألعاب المتاحة**",
    gameLines.length ? gameLines.join("\n") : "لا توجد ألعاب نشطة حاليًا.",
    "",
    "**الخدمات والأسعار**",
    serviceLines.length ? serviceLines.join("\n") : "قائمة الخدمات والأسعار قيد الإعداد.",
  ].join("\n");
}

Deno.serve(async (request: Request) => {
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) {
    return json({ error: "Content-Type must be application/json" }, 415);
  }
  const declaredLength = Number(request.headers.get("content-length") || 0);
  if (declaredLength > 64 * 1024) return json({ error: "Payload too large" }, 413);

  const rawBody = await request.text();
  if (new TextEncoder().encode(rawBody).byteLength > 64 * 1024) return json({ error: "Payload too large" }, 413);
  if (!(await verifyDiscordRequest(request, rawBody))) return json({ error: "Invalid request signature" }, 401);

  let interaction: any;
  try {
    interaction = JSON.parse(rawBody);
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }

  // Discord PING handshake.
  if (interaction.type === 1) return json({ type: 1 });

  if (interaction.type !== 2 || !interaction.data?.name) {
    return json({ type: 4, data: { content: "نوع التفاعل غير مدعوم.", flags: 64 } });
  }

  try {
    switch (interaction.data.name) {
      case "help":
        return json({ type: 4, data: { content: "أوامر Xpro BOOST:\n/help — عرض المساعدة\n/catalog — عرض الألعاب والخدمات المتاحة", flags: 64 } });
      case "catalog":
        return json({ type: 4, data: { content: await getCatalogSummary(), flags: 64, allowed_mentions: { parse: [] } } });
      default:
        return json({ type: 4, data: { content: "الأمر غير معروف. استخدم /help.", flags: 64 } });
    }
  } catch (error) {
    console.error("Discord interaction failed:", error);
    return json({ type: 4, data: { content: "حصل خطأ مؤقت أثناء تنفيذ الأمر. حاول مرة أخرى لاحقًا.", flags: 64 } });
  }
});
