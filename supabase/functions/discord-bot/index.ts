import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, x-signature-ed25519, x-signature-timestamp",
  "Content-Type": "application/json",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: corsHeaders });
const EPHEMERAL = 64;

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
  const seconds = Number(timestamp);
  if (!/^\d{1,12}$/.test(timestamp) || !Number.isSafeInteger(seconds) || Math.abs(Date.now() / 1000 - seconds) > 300) return false;
  const keyBytes = fromHex(publicKey);
  const signatureBytes = fromHex(signature);
  if (!keyBytes || keyBytes.length !== 32 || !signatureBytes || signatureBytes.length !== 64) return false;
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
  type?: number; name: string; description?: string;
  name_localizations?: Record<string, string> | null;
  description_localizations?: Record<string, string> | null;
  options?: unknown[]; default_member_permissions?: string | null;
  dm_permission?: boolean; contexts?: number[]; integration_types?: number[]; nsfw?: boolean;
};
function toCommandDefinition(command: Record<string, unknown>): DiscordCommand {
  const allowed = ["type", "name", "description", "name_localizations", "description_localizations", "options", "default_member_permissions", "dm_permission", "contexts", "integration_types", "nsfw"];
  const definition: Record<string, unknown> = {};
  for (const key of allowed) if (key in command) definition[key] = command[key];
  return definition as DiscordCommand;
}

// Add our menu command without removing any commands already configured in the application.
async function syncDiscordCommands(): Promise<void> {
  const applicationId = Deno.env.get("DISCORD_APPLICATION_ID") ?? "";
  const botToken = Deno.env.get("DISCORD_BOT_TOKEN") ?? "";
  if (!applicationId || !botToken) {
    console.warn("Discord command registration skipped: application ID or bot token is missing.");
    return;
  }
  const endpoint = `https://discord.com/api/v10/applications/${applicationId}/commands`;
  const headers = { Authorization: `Bot ${botToken}`, "Content-Type": "application/json" };
  const currentResponse = await fetch(endpoint, { headers });
  if (!currentResponse.ok) throw new Error(`Discord command list failed (${currentResponse.status})`);
  const current = await currentResponse.json() as Record<string, unknown>[];
  const commands = current.map(toCommandDefinition);
  const required: DiscordCommand[] = [
    { type: 1, name: "help", description: "عرض المساعدة والدعم" },
    { type: 1, name: "catalog", description: "عرض الألعاب والخدمات والأسعار" },
    { type: 1, name: "menu", description: "فتح القائمة التفاعلية الرئيسية" },
  ];
  let changed = false;
  for (const command of required) {
    if (!commands.some((item) => item.name === command.name && (item.type ?? 1) === 1)) {
      commands.push(command); changed = true;
    }
  }
  if (!changed) return;
  const response = await fetch(endpoint, { method: "PUT", headers, body: JSON.stringify(commands) });
  if (!response.ok) throw new Error(`Discord command registration failed (${response.status}): ${(await response.text()).slice(0, 300)}`);
  console.info("Discord interactive commands registered; existing commands preserved.");
}
void syncDiscordCommands().catch((error) => console.error("Discord command sync failed:", error));

type Button = { type: 2; style: number; label: string; custom_id?: string; url?: string; emoji?: { name: string } };
type ActionRow = { type: 1; components: Button[] };
const button = (label: string, custom_id: string, style = 2, emoji?: string): Button => ({
  type: 2, style, label, custom_id, ...(emoji ? { emoji: { name: emoji } } : {}),
});
const linkButton = (label: string, url: string): Button => ({ type: 2, style: 5, label, url });
const row = (...components: Button[]): ActionRow => ({ type: 1, components });
const SITE_URL = "https://xproboost.lovable.app";

function mainMenu() {
  return {
    content: "🎮 **مرحباً بك في Xpro BOOST**\nمن هنا تقدر تتصفح الخدمات وتوصل للمساعدة بسرعة. اختار اللي تحتاجه:",
    components: [
      row(button("🎮 الكتالوج والأسعار", "xpb_catalog", 1), button("❓ المساعدة", "xpb_help")),
      row(linkButton("🌐 فتح الموقع", SITE_URL)),
    ],
    allowed_mentions: { parse: [] },
  };
}
function helpMenu() {
  return {
    content: "🛟 **مركز المساعدة — Xpro BOOST**\n\n• استخدم **الكتالوج والأسعار** لمراجعة الألعاب والخدمات النشطة.\n• لإتمام الطلب أو متابعة طلب قائم، افتح الموقع وسجّل الدخول إلى حسابك.\n• لا ترسل كلمة المرور أو رموز التحقق لأي شخص.\n\nلو واجهتك مشكلة، تواصل من خلال قنوات الدعم الرسمية بالموقع.",
    components: [
      row(button("🎮 عرض الكتالوج", "xpb_catalog", 1), button("🏠 القائمة الرئيسية", "xpb_home")),
      row(linkButton("🌐 الموقع والدعم", SITE_URL)),
    ],
    allowed_mentions: { parse: [] },
  };
}
async function getCatalogMessage() {
  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!url || !anonKey) throw new Error("Supabase public configuration is missing");
  const supabase = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const [{ data: games, error: gamesError }, { data: services, error: servicesError }] = await Promise.all([
    supabase.from("games").select("name").eq("is_active", true).order("name").limit(20),
    supabase.from("services").select("name, base_price, pricing_type, games(name)").eq("is_active", true).order("sort_order").limit(20),
  ]);
  if (gamesError) throw gamesError;
  if (servicesError) throw servicesError;
  const gameLines = (games ?? []).map((item: any) => `• ${String(item.name).slice(0, 70)}`);
  const serviceLines = (services ?? []).map((item: any) => {
    const price = Number(item.base_price);
    const priceText = Number.isFinite(price) ? `${price.toFixed(2)} USD` : "السعر عند الطلب";
    return `• ${String(item.games?.name ?? "خدمة").slice(0, 45)} — ${String(item.name).slice(0, 65)}: **${priceText}**`;
  });
  let content = "🛍️ **كتالوج Xpro BOOST**\n\n**الألعاب النشطة**\n" +
    (gameLines.length ? gameLines.join("\n") : "لا توجد ألعاب نشطة حالياً.") +
    "\n\n**الخدمات والأسعار**\n" +
    (serviceLines.length ? serviceLines.join("\n") : "لا توجد خدمات نشطة حالياً.");
  if (content.length > 1850) content = content.slice(0, 1840) + "\n…\nللتفاصيل الكاملة افتح الموقع.";
  return {
    content,
    components: [
      row(button("🔄 تحديث الكتالوج", "xpb_catalog", 1), button("🏠 القائمة الرئيسية", "xpb_home")),
      row(button("❓ المساعدة", "xpb_help"), linkButton("🛒 الطلب من الموقع", SITE_URL)),
    ],
    allowed_mentions: { parse: [] },
  };
}
function interactionMessage(payload: Record<string, unknown>, ephemeral = true) {
  return json({ type: 4, data: { ...payload, ...(ephemeral ? { flags: EPHEMERAL } : {}) } });
}
function updateMessage(payload: Record<string, unknown>) {
  return json({ type: 7, data: payload });
}

Deno.serve(async (request: Request) => {
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) return json({ error: "Content-Type must be application/json" }, 415);
  const declaredLength = Number(request.headers.get("content-length") || 0);
  if (declaredLength > 64 * 1024) return json({ error: "Payload too large" }, 413);
  const rawBody = await request.text();
  if (new TextEncoder().encode(rawBody).byteLength > 64 * 1024) return json({ error: "Payload too large" }, 413);
  if (!(await verifyDiscordRequest(request, rawBody))) return json({ error: "Invalid request signature" }, 401);
  let interaction: any;
  try { interaction = JSON.parse(rawBody); } catch { return json({ error: "Invalid JSON" }, 400); }

  if (interaction.type === 1) return json({ type: 1 }); // Discord endpoint verification
  try {
    // Button interactions
    if (interaction.type === 3) {
      const customId = String(interaction.data?.custom_id ?? "");
      if (customId === "xpb_home") return updateMessage(mainMenu());
      if (customId === "xpb_help") return updateMessage(helpMenu());
      if (customId === "xpb_catalog") return updateMessage(await getCatalogMessage());
      return interactionMessage({ content: "الزر غير معروف أو انتهت صلاحيته. افتح القائمة من /menu.", allowed_mentions: { parse: [] } });
    }

    if (interaction.type !== 2 || !interaction.data?.name) {
      return interactionMessage({ content: "نوع التفاعل غير مدعوم." });
    }
    switch (interaction.data.name) {
      case "menu": return interactionMessage(mainMenu());
      case "help": return interactionMessage(helpMenu());
      case "catalog": return interactionMessage(await getCatalogMessage());
      default: return interactionMessage({ content: "الأمر غير معروف. استخدم /menu لفتح القائمة." });
    }
  } catch (error) {
    console.error("Discord interaction failed:", error);
    if (interaction.type === 3) return updateMessage({
      content: "⚠️ تعذر تحميل هذا القسم حالياً. حاول مرة أخرى بعد قليل.",
      components: [row(button("🔄 إعادة المحاولة", "xpb_catalog", 1), button("🏠 الرئيسية", "xpb_home"))],
      allowed_mentions: { parse: [] },
    });
    return interactionMessage({ content: "حصل خطأ مؤقت أثناء تنفيذ الطلب. حاول مرة أخرى لاحقاً." });
  }
});
