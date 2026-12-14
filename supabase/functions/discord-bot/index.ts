import { getPublishedButtonOverrides, getPublishedCommandOverrides } from "../_shared/bot-ui-config.ts";
import { normalizePublicSiteUrl } from "../_shared/public-site-url.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import {
  dedupeDiscordCommandDefinitions,
  findLogicalDiscordResources,
  groupLogicalDiscordResources,
  normalizeDiscordResourceName,
  normalizeDiscordRoleName,
} from "./resource-identity.ts";

declare const EdgeRuntime: { waitUntil(promise: Promise<unknown>): void };

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, x-signature-ed25519, x-signature-timestamp",
  "Content-Type": "application/json",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: corsHeaders });
const EPHEMERAL = 64;
const SITE_URL = normalizePublicSiteUrl(Deno.env.get("XPRO_SITE_URL"));
const DISCORD_API = "https://discord.com/api/v10";
const VIEW_CHANNEL = "1024";
const SEND_MESSAGES = "2048";
const READ_MESSAGE_HISTORY = "65536";
const STAFF_CHANNEL_PERMISSIONS = "68608";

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
  } catch {
    console.warn("Discord request signature verification failed.");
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
    "type", "name", "description", "name_localizations", "description_localizations",
    "options", "default_member_permissions", "dm_permission", "contexts", "integration_types", "nsfw",
  ];
  const definition: Record<string, unknown> = {};
  for (const key of allowed) if (key in command) definition[key] = command[key];
  return definition as DiscordCommand;
}
function stableCommandJson(value: unknown): string {
  if (Array.isArray(value)) return "[" + value.map(stableCommandJson).join(",") + "]";
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    return "{" + Object.keys(record).sort().map((key) =>
      JSON.stringify(key) + ":" + stableCommandJson(record[key])
    ).join(",") + "}";
  }
  return JSON.stringify(value) ?? "undefined";
}

async function syncDiscordCommands(): Promise<void> {
  const applicationId = Deno.env.get("DISCORD_APPLICATION_ID") ?? "";
  const botToken = Deno.env.get("DISCORD_BOT_TOKEN") ?? "";
  if (!applicationId || !botToken) {
    console.warn("Discord command registration skipped: required application configuration is missing.");
    return;
  }
  const endpoint = DISCORD_API + "/applications/" + applicationId + "/commands";
  const headers = { Authorization: "Bot " + botToken, "Content-Type": "application/json" };
  const currentResponse = await fetch(endpoint, { headers });
  if (!currentResponse.ok) throw new Error("Discord command list failed (" + currentResponse.status + ")");
  const current = await currentResponse.json() as Record<string, unknown>[];
  const commands = dedupeDiscordCommandDefinitions(current.map(toCommandDefinition)); 
  let changed = commands.length !== current.length;
  const required: DiscordCommand[] = [
    { type: 1, name: "help", description: "عرض المساعدة والدعم" },
    { type: 1, name: "catalog", description: "تصفح الألعاب والخدمات والأسعار" },
    { type: 1, name: "menu", description: "فتح القائمة التفاعلية الرئيسية" },
    { type: 1, name: "preferences", description: "عرض وتخصيص اللغة والألعاب ونوع العضوية" },
    { type: 1, name: "workspace", description: "فتح مساحة العمل الخاصة بنوع عضويتك" },
    { type: 1, name: "setup", description: "تهيئة سيرفر Xpro BOOST", default_member_permissions: "32" },
    { type: 1, name: "audit", description: "مراجعة القنوات والفئات والرتب دون حذف", default_member_permissions: "32" },
    { type: 1, name: "publish", description: "نشر لوحة Xpro BOOST في القناة الحالية", default_member_permissions: "32" },
    { type: 1, name: "support", description: "فتح تذكرة دعم خاصة بفريق Xpro BOOST" },
    { type: 1, name: "health", description: "فحص اتصال البوت وصلاحياته في السيرفر", default_member_permissions: "32" },
    { type: 1, name: "organize", description: "معاينة ترتيب القنوات ونقل المؤهل منها بعد التأكيد", default_member_permissions: "32" },
    { type: 1, name: "admin", description: "أدوات إدارة سيرفر Discord", default_member_permissions: "32" },
    { type: 1, name: "control", description: "مركز إدارة Xpro BOOST حسب صلاحيات حسابك المرتبط" },
    { type: 1, name: "stats", description: "عرض إحصائيات سيرفر Xpro BOOST", default_member_permissions: "32" },
    { type: 1, name: "vip", description: "تعيين أو سحب رتبة VIP من عضو", default_member_permissions: "268435456", options: [
      { type: 6, name: "member", description: "العضو المستهدف", required: true },
      { type: 3, name: "action", description: "الإجراء المطلوب", required: true, choices: [
        { name: "منح VIP", value: "grant" }, { name: "سحب VIP", value: "revoke" },
      ] },
    ] },
    { type: 1, name: "unban", description: "رفع الحظر عن مستخدم باستخدام Discord ID", default_member_permissions: "4", options: [
      { type: 3, name: "user_id", description: "Discord User ID", required: true, min_length: 17, max_length: 20 },
    ] },
    { type: 1, name: "announce", description: "إرسال إعلان إلى قناة تحديثات الإدارة", options: [
      { type: 3, name: "message", description: "نص الإعلان", required: true, min_length: 3, max_length: 1800 },
    ] },
    { type: 1, name: "search", description: "بحث إداري عن طلب أو عميل", options: [
      { type: 3, name: "scope", description: "مكان البحث", required: true, choices: [
        { name: "الطلبات", value: "orders" }, { name: "العملاء", value: "users" },
      ] },
      { type: 3, name: "query", description: "رقم الطلب أو اسم/معرف العميل", required: true, min_length: 2, max_length: 80 },
    ] }, 
    { type: 1, name: "link", description: "ربط حساب Discord بحساب Xpro BOOST", contexts: [1], integration_types: [0], options: [
      { type: 3, name: "token", description: "رمز الربط من صفحة حسابك على الموقع", required: true, min_length: 56, max_length: 56 },
    ] },
    { type: 1, name: "orders", description: "عرض آخر طلباتك المرتبطة بحساب Xpro BOOST", contexts: [1], integration_types: [0] },
    { type: 1, name: "order", description: "إنشاء طلب خدمة من داخل Discord", contexts: [1], integration_types: [0] },
    { type: 1, name: "referral", description: "فتح كود الإحالة الشخصي عبر Telegram" },
  ];
  const commandOverrides = await getPublishedCommandOverrides(await getSupabaseServiceRole(), "discord");
  for (const [name, override] of commandOverrides) {
    if (override.enabled) continue;
    const index = commands.findIndex((item) => item.name === name && (item.type ?? 1) === 1);
    if (index >= 0) {
      commands.splice(index, 1);
      changed = true;
    }
  }
  const configurableRequired = required.flatMap((command) => {
    const override = commandOverrides.get(command.name);
    if (override && !override.enabled) return [];
    return [{
      ...command,
      ...(override ? { description: override.description } : {}),
    }];
  });
  for (const command of configurableRequired) {
    const existingIndex = commands.findIndex((item) =>
      item.name === command.name && (item.type ?? 1) === (command.type ?? 1)
    );
    if (existingIndex < 0) {
      commands.push(command);
      changed = true;
    } else {
      const updated = { ...commands[existingIndex], ...command };
      if (stableCommandJson(commands[existingIndex]) !== stableCommandJson(updated)) {
        // Update stale legacy definitions (especially option schemas) while retaining
        // optional context/install settings and unrelated commands already registered.
        commands[existingIndex] = updated;
        changed = true;
      }
    }
  }
  if (changed) {
    const response = await fetch(endpoint, { method: "PUT", headers, body: JSON.stringify(commands) });
    if (!response.ok) throw new Error("Discord command registration failed (" + response.status + ")");
    console.info("Discord commands synchronized; existing global commands preserved.");
  }

  // Guild-scoped registration is optional and must be explicitly configured.
  // This prevents a deployment from silently targeting a hard-coded production server.
  const guildId = Deno.env.get("DISCORD_GUILD_ID")?.trim() ?? "";
  if (!guildId) {
    console.info("Discord guild command synchronization skipped: DISCORD_GUILD_ID is not configured.");
    return;
  }
  if (!/^\d{17,20}$/.test(guildId)) {
    throw new Error("Discord guild command synchronization skipped: DISCORD_GUILD_ID is invalid.");
  }
  const guildEndpoint = DISCORD_API + "/applications/" + applicationId + "/guilds/" + guildId + "/commands";
  const guildCurrentResponse = await fetch(guildEndpoint, { headers });
  if (!guildCurrentResponse.ok) throw new Error("Discord guild command list failed (" + guildCurrentResponse.status + ")");
  const guildCurrent = await guildCurrentResponse.json() as Record<string, unknown>[];
  const guildCommands = dedupeDiscordCommandDefinitions(guildCurrent.map(toCommandDefinition));
  let guildChanged = guildCommands.length !== guildCurrent.length;
  const guildRequired: DiscordCommand[] = required;
  for (const command of guildRequired) {
    const existingIndex = guildCommands.findIndex((item) =>
      item.name === command.name && (item.type ?? 1) === (command.type ?? 1)
    );
    if (existingIndex < 0) {
      guildCommands.push(command);
      guildChanged = true;
    } else {
      const updated = { ...guildCommands[existingIndex], ...command };
      if (stableCommandJson(guildCommands[existingIndex]) !== stableCommandJson(updated)) {
        guildCommands[existingIndex] = updated;
        guildChanged = true;
      }
    }
  }
  if (guildChanged) {
    const guildResponse = await fetch(guildEndpoint, { method: "PUT", headers, body: JSON.stringify(guildCommands) });
    if (!guildResponse.ok) throw new Error("Discord guild command synchronization failed (" + guildResponse.status + ")");
    console.info("Discord guild commands synchronized without duplicate names.");
  }
}
void syncDiscordCommands().catch(() => console.error("Discord command synchronization failed."));

type Button = { type: 2; style: number; label: string; custom_id?: string; url?: string };
type SelectOption = { label: string; value: string; description?: string };
type SelectMenu = { type: 3; custom_id: string; placeholder: string; min_values: number; max_values: number; options: SelectOption[] };
type UserSelectMenu = { type: 5; custom_id: string; placeholder: string; min_values: number; max_values: number };
type Component = Button | SelectMenu | UserSelectMenu;
type ActionRow = { type: 1; components: Component[] };
const button = (label: string, customId: string, style = 2): Button => ({ type: 2, style, label, custom_id: customId });
const linkButton = (label: string, url: string): Button => ({ type: 2, style: 5, label, url });
const selectMenu = (customId: string, placeholder: string, options: SelectOption[]): SelectMenu => ({
  type: 3, custom_id: customId, placeholder, min_values: 1, max_values: 1, options: options.slice(0, 25),
});
const userSelectMenu = (customId: string, placeholder: string): UserSelectMenu => ({
  type: 5, custom_id: customId, placeholder, min_values: 1, max_values: 1,
});
const row = (...components: Component[]): ActionRow => ({ type: 1, components });
const cleanText = (value: unknown, max = 90): string =>
  String(value ?? "").replace(/[\r\n]+/g, " ").trim().slice(0, max) || "—";
const usd = (value: unknown): string => {
  const amount = Number(value);
  return Number.isFinite(amount) ? "$" + amount.toFixed(2) + " USD" : "السعر عند الطلب";
};
function hasServerManagementPermission(interaction: any): boolean {
  const raw = interaction.member?.permissions;
  if (typeof raw !== "string" || !/^\d+$/.test(raw)) return false;
  const permissions = BigInt(raw);
  return (permissions & 8n) === 8n || (permissions & 32n) === 32n;
}

function visualCard(title: string, description: string, color = 0x6d5dfc, fields: Array<{ name: string; value: string; inline?: boolean }> = []): { title: string; description: string; color: number; fields: Array<{ name: string; value: string; inline?: boolean }>; footer: { text: string }; image?: { url: string } } {
  return {
    title,
    description,
    color,
    fields,
    footer: { text: "XPRO BOOST • PREMIUM GAMING EXPERIENCE" },
  };
}
function safeHttpsUrl(value: unknown): string | null {
  try {
    const parsed = new URL(String(value ?? ""));
    return parsed.protocol === "https:" ? parsed.toString() : null;
  } catch { return null; }
}
async function getMemberLocale(interaction: any): Promise<"ar" | "en"> {
  const guildId = String(interaction.guild_id ?? "");
  const memberRoleIds = Array.isArray(interaction.member?.roles) ? interaction.member.roles.map(String) : [];
  if (!isSnowflake(guildId) || !memberRoleIds.length) return "ar";
  const roles = await discordApi("/guilds/" + guildId + "/roles");
  return roles.some((role: any) => role.name === "Xpro • English | الإنجليزية" && memberRoleIds.includes(String(role.id))) ? "en" : "ar";
}

async function mainMenu(locale: "ar" | "en" = "ar") {
  const en = locale === "en";
  const payload: Record<string, any> = {
    embeds: [visualCard("✦ XPRO BOOST • COMMAND CENTER",
      en ? "Your gaming and services hub. Choose a destination below for a faster, simpler experience." : "منصة الألعاب والخدمات في مكان واحد. اختار وجهتك من الأزرار بالأسفل واستمتع بتجربة سهلة وسريعة.",
      0x6d5dfc, [
        { name: "🎮 GAME HUB", value: en ? "Browse games, services, and prices." : "تصفح الألعاب والخدمات والأسعار.", inline: true },
        { name: "🎫 SUPPORT", value: en ? "Open a private support ticket." : "افتح تذكرة دعم خاصة.", inline: true },
        { name: "🛡️ SERVER", value: en ? "Admin controls are available to moderators only." : "لوحة الإدارة تظهر للمشرفين فقط عند فتحها.", inline: true },
      ])],
    components: [
      row(button(en ? "🎮 Catalog" : "🎮 الكتالوج", "xpb_catalog", 1), button(en ? "❓ Help" : "❓ المساعدة", "xpb_help")),
      row(button(en ? "🎫 Support ticket" : "🎫 فتح تذكرة دعم", "xpb_ticket", 3), button(en ? "🛠️ Server admin" : "🛠️ إدارة السيرفر", "xpb_admin")),
      row(button(en ? "⚙️ My preferences" : "⚙️ تخصيص تجربتي", "xpb_preferences")),
      row(button(en ? "🧭 My workspace" : "🧭 مساحة عملي", "xpb_workspace")),
      row(linkButton(en ? "🛍️ Open new shop" : "🛍️ المتجر الجديد", SITE_URL + "/shop"), linkButton(en ? "🌐 Open website" : "🌐 فتح الموقع", SITE_URL)),
    ],
    allowed_mentions: { parse: [] },
  };
  const overrides = await getPublishedButtonOverrides(await getSupabaseServiceRole(), "discord");
  const configuredRows = (payload.components ?? []).map((actionRow: any, index: number) => {
    const components = (actionRow.components ?? []).map((component: any) => {
      const override = overrides.get(String(component.custom_id ?? ""));
      if (!override) return component;
      if (!override.enabled) return null;
      return { ...component, label: override.label };
    }).filter(Boolean);
    const orders = components
      .map((component: any) => overrides.get(String(component.custom_id ?? ""))?.order)
      .filter((order: unknown): order is number => Number.isInteger(order));
    return { actionRow: { ...actionRow, components }, index, order: orders.length ? Math.min(...orders) : null };
  }).filter((entry: any) => entry.actionRow.components.length > 0);
  const sortableRows = configuredRows.filter((entry: any) => entry.order !== null);
  if (sortableRows.length > 1) {
    const sortedRows = [...sortableRows].sort((a: any, b: any) => a.order - b.order || a.index - b.index);
    let cursor = 0;
    for (let index = 0; index < configuredRows.length; index++) {
      if (configuredRows[index].order !== null) configuredRows[index] = sortedRows[cursor++];
    }
  }
  payload.components = configuredRows.map((entry: any) => entry.actionRow);
  return payload;
}
function helpTopicMessage(topic: string, locale: "ar" | "en" = "ar") {
  const en = locale === "en";
  const topics: Record<string, { title: string; body: string }> = {
    orders: { title: en ? "📦 ORDERS & SERVICES" : "📦 الطلبات والخدمات", body: en ? "Browse active games and services from Catalog. Sign in on the website to place and track orders. Never share your password or verification code." : "تصفح الألعاب والخدمات من الكتالوج. سجّل الدخول إلى الموقع لإنشاء الطلب ومتابعته. لا تشارك كلمة المرور أو رمز التحقق." },
    account: { title: en ? "⚙️ PROFILE & PREFERENCES" : "⚙️ الملف الشخصي والتفضيلات", body: en ? "Use My Preferences to review your language, membership role, and selected game roles. Change them through Discord Channels & Roles, then Customize." : "استخدم «تخصيص تجربتي» لمراجعة اللغة ونوع العضوية ورتب الألعاب. للتعديل افتح Channels & Roles في Discord ثم Customize." },
    safety: { title: en ? "🛡️ ACCOUNT SAFETY" : "🛡️ أمان الحساب", body: en ? "Never share passwords, one-time codes, recovery codes, or private payment credentials. Staff will never need your password. Open a private support ticket if something looks suspicious." : "لا تشارك كلمة المرور أو رموز التحقق أو الاسترداد أو بيانات الدفع الخاصة. فريق الدعم لا يحتاج إلى كلمة مرورك. افتح تذكرة خاصة إذا لاحظت شيئًا مريبًا." },
  };
  const item = topics[topic];
  if (!item) return helpMenu(locale);
  return {
    embeds: [visualCard(item.title, item.body, 0x16a085)],
    components: [
      row(button(en ? "↩️ Help center" : "↩️ مركز المساعدة", "xpb_help")),
      row(button(en ? "🎫 Contact support" : "🎫 التواصل مع الدعم", "xpb_ticket", 3), button(en ? "🏠 Home" : "🏠 الرئيسية", "xpb_home")),
    ],
    allowed_mentions: { parse: [] },
  };
}
function helpMenu(locale: "ar" | "en" = "ar") {
  const en = locale === "en";
  const description = en
    ? "Everything you need to get started:\n\n• Browse active games and services in the catalog.\n• Prices are shown in USD as stored in the platform.\n• To place or track an order, open the website and sign in.\n• Never share your password or verification codes.\n\nNeed help from our team? Open a private ticket below."
    : "كل شيء واضح من هنا:\n\n• تصفح الألعاب والخدمات من الكتالوج.\n• الأسعار الأساسية معروضة بالدولار كما هي مسجلة في النظام.\n• لإتمام الطلب أو متابعة طلب قائم، افتح الموقع وسجّل الدخول.\n• لا ترسل كلمة المرور أو رموز التحقق لأي شخص.\n\nتحتاج مساعدة من الفريق؟ افتح تذكرة خاصة من الزر بالأسفل.";
  return {
    embeds: [visualCard("🛟 SUPPORT CENTER", description, 0x16a085)],
    components: [
      row(button(en ? "🎮 Browse catalog" : "🎮 عرض الكتالوج", "xpb_catalog", 1), button(en ? "🎫 Support ticket" : "🎫 تذكرة دعم", "xpb_ticket", 3)),
      row(button(en ? "📦 Orders" : "📦 الطلبات", "xpb_help_orders"), button(en ? "⚙️ Profile" : "⚙️ الملف الشخصي", "xpb_help_account")),
      row(button(en ? "🛡️ Account safety" : "🛡️ أمان الحساب", "xpb_help_safety")),
      row(button(en ? "🏠 Main menu" : "🏠 القائمة الرئيسية", "xpb_home"), linkButton(en ? "🌐 Website" : "🌐 الموقع", SITE_URL)),
    ],
    allowed_mentions: { parse: [] },
  };
}
async function getPreferencesMessage(interaction: any) {
  const guildId = String(interaction.guild_id ?? "");
  const memberRoleIds = Array.isArray(interaction.member?.roles) ? interaction.member.roles.map(String) : [];
  if (!isSnowflake(guildId) || !memberRoleIds.length) {
    return { content: "افتح هذا القسم من داخل سيرفر Xpro BOOST بعد إكمال الانضمام.", flags: EPHEMERAL };
  }
  const roles = await discordApi("/guilds/" + guildId + "/roles");
  const selected = roles.filter((role: any) => memberRoleIds.includes(String(role.id)) &&
    (String(role.name).startsWith("Xpro • ") || String(role.name).startsWith("Game • ")));
  const isEnglish = selected.some((role: any) => role.name === "Xpro • English | الإنجليزية");
  const account = selected.find((role: any) => ["Xpro • Customer | عميل", "Xpro • Booster | معزز", "Xpro • Seller | تاجر", "Xpro • Marketer | مسوق", "Xpro • Partner | شريك"].includes(String(role.name)));
  const language = isEnglish ? "English" : selected.some((role: any) => role.name === "Xpro • Arabic | العربية") ? "العربية" : (isEnglish ? "English" : "لم يتم الاختيار");
  const games = selected.filter((role: any) => String(role.name).startsWith("Game • ")).map((role: any) => cleanText(String(role.name).slice(7), 60));
  const accountLabels: Record<string, string> = {
    "Xpro • Customer | عميل": "عميل / Customer",
    "Xpro • Booster | معزز": "معزز / Booster",
    "Xpro • Seller | تاجر": "تاجر / Seller",
    "Xpro • Marketer | مسوق": "مسوق / Marketer",
    "Xpro • Partner | شريك": "شريك / Partner",
  };
  const lines = [
    isEnglish ? "Your current Xpro BOOST profile is shown below." : "دي إعدادات عضويتك الحالية في Xpro BOOST.",
    "",
    (isEnglish ? "**Account type:** " : "**نوع العضوية:** ") + (account ? (accountLabels[account.name] ?? account.name) : (isEnglish ? "Not selected" : "لم يتم الاختيار")),
    (isEnglish ? "**Language:** " : "**اللغة:** ") + language,
    (isEnglish ? "**Selected games:** " : "**الألعاب المختارة:** ") + (games.length ? games.join("، ") : (isEnglish ? "No games selected" : "لم تختر ألعاباً بعد")),
    "",
    isEnglish
      ? "To change your choices, open this server's **Channels & Roles** tab, choose **Customize**, and update your answers. Discord will update the roles and game channels linked to your choices."
      : "لتعديل اختياراتك: افتح تبويب **Channels & Roles** في السيرفر، ثم **Customize**، وغيّر إجاباتك. Discord سيحدّث الرتب وقنوات الألعاب المرتبطة باختياراتك.",
  ];
  return {
    embeds: [visualCard(isEnglish ? "⚙️ YOUR XPRO PROFILE" : "⚙️ ملفك وإعداداتك", lines.join("\n"), 0x5865f2)],
    components: [row(linkButton("🔗 ربط حساب Discord", SITE_URL + "/account/link-discord"), button(isEnglish ? "🏠 Home" : "🏠 الرئيسية", "xpb_home"), button(isEnglish ? "❓ Help" : "❓ المساعدة", "xpb_help"))],
    allowed_mentions: { parse: [] },
  };
}

async function getWorkspaceMessage(interaction: any) {
  const guildId = String(interaction.guild_id ?? "");
  const userId = String(interaction.member?.user?.id ?? interaction.user?.id ?? "");
  if (!isSnowflake(guildId) || !isSnowflake(userId)) {
    return { content: "افتح مساحة العمل من داخل سيرفر Xpro BOOST.", flags: EPHEMERAL };
  }
  const [roles, channels] = await Promise.all([
    discordApi("/guilds/" + guildId + "/roles"),
    discordApi("/guilds/" + guildId + "/channels"),
  ]);
  const memberRoleIds = Array.isArray(interaction.member?.roles) ? interaction.member.roles.map(String) : [];
  const memberRoles = roles.filter((role: any) => memberRoleIds.includes(String(role.id)));
  const en = memberRoles.some((role: any) => role.name === "Xpro • English | الإنجليزية");
  const accountRoleNames = ["Xpro • Booster | معزز", "Xpro • Seller | تاجر", "Xpro • Customer | عميل", "Xpro • Marketer | مسوق", "Xpro • Partner | شريك"];
  const accountRoles = memberRoles.filter((role: any) => accountRoleNames.includes(String(role.name)));
  const gameRoles = memberRoles.filter((role: any) => String(role.name).startsWith("Game • "));
  const lines: string[] = [];
  const channelLines: string[] = [];
  const workspaceNames: Record<string, { ar: string; en: string; channel: string; guidanceAr: string; guidanceEn: string }> = {
    "Xpro • Booster | معزز": { ar: "المعزز", en: "Booster", channel: "booster-workbench-مساحة-المعززين", guidanceAr: "تابع الألعاب التي تقدم لها التعزيز، وراجع طلباتك وإرشادات تقديم الخدمة من الموقع.", guidanceEn: "Follow the games you boost and manage service requests through the website." },
    "Xpro • Seller | تاجر": { ar: "التاجر", en: "Seller", channel: "seller-studio-استوديو-التجار", guidanceAr: "جهّز عروضك ومنتجاتك وتابع نشاط البيع من لوحة حسابك على الموقع.", guidanceEn: "Prepare your offers and manage selling activity from your website dashboard." },
    "Xpro • Customer | عميل": { ar: "العميل", en: "Customer", channel: "customer-lounge-مجتمع-العملاء", guidanceAr: "اكتشف الألعاب والخدمات، واسأل المجتمع، وتابع طلباتك من الموقع.", guidanceEn: "Discover games and services, talk to the community, and track orders on the website." },
    "Xpro • Marketer | مسوق": { ar: "المسوق", en: "Marketer", channel: "marketer-hub-مركز-المسوقين", guidanceAr: "راجع أدوات التسويق والإحالات وروابطك من حسابك على الموقع.", guidanceEn: "Manage your marketing and referral activity from your website account." },
    "Xpro • Partner | شريك": { ar: "الشريك", en: "Partner", channel: "partner-lounge-مجتمع-الشركاء", guidanceAr: "تابع مساحة الشراكات والتواصل مع فريق Xpro.", guidanceEn: "Use the partner lounge to coordinate with the Xpro team." },
  };
  if (!accountRoles.length) {
    lines.push(en ? "No account type is assigned yet." : "لم يتم تعيين نوع عضوية لك بعد.");
    lines.push(en ? "Open My Preferences and update your answers in Channels & Roles → Customize." : "افتح تخصيص تجربتي وعدّل إجاباتك من Channels & Roles ثم Customize.");
  } else {
    for (const role of accountRoles) {
      const spec = workspaceNames[String(role.name)];
      if (!spec) continue;
      lines.push("**" + (en ? spec.en : spec.ar) + "**");
      lines.push(en ? spec.guidanceEn : spec.guidanceAr);
      const channel = channels.find((item: any) => item.type === 0 && item.name === spec.channel);
      if (channel) channelLines.push((en ? spec.en : spec.ar) + ": <#" + String(channel.id) + ">");
    }
  }
  if (gameRoles.length) {
    const gameChannels = gameRoles.map((role: any) => {
      const gameName = String(role.name).slice("Game • ".length);
      const channel = channels.find((item: any) => item.type === 0 && item.name.startsWith("game-") && String(item.topic ?? "").includes(gameName));
      return channel ? "<#" + String(channel.id) + ">" : null;
    }).filter(Boolean);
    lines.push("");
    lines.push((en ? "**Your selected game spaces:** " : "**قنوات الألعاب المختارة:** ") + (gameChannels.length ? gameChannels.join(" • ") : (en ? "No linked channels found. Update Channels & Roles." : "لا توجد قنوات مرتبطة. حدّث اختياراتك من Channels & Roles.")));
  } else {
    lines.push("");
    lines.push(en ? "No game spaces selected yet. Choose games from Channels & Roles → Customize." : "لم تختر ألعاباً بعد. اختر ألعابك من Channels & Roles ثم Customize.");
  }
  const description = [en ? "Your personalized Xpro workspace." : "مساحة Xpro المخصصة حسب عضويتك.", "", ...lines, "", ...channelLines].join("\n");
  return {
    embeds: [visualCard(en ? "🧭 MY XPRO WORKSPACE" : "🧭 مساحة عملي في XPRO", description.slice(0, 3800), 0x6d5dfc)],
    components: [
      row(button(en ? "🎮 Catalog" : "🎮 الكتالوج", "xpb_catalog", 1), button(en ? "⚙️ Preferences" : "⚙️ تخصيص تجربتي", "xpb_preferences")),
      row(button(en ? "🏠 Home" : "🏠 الرئيسية", "xpb_home"), linkButton(en ? "🌐 Website dashboard" : "🌐 لوحة الموقع", SITE_URL)),
    ],
    allowed_mentions: { parse: [] },
  };
}

function setupPreview() {
  return {
    embeds: [visualCard("🛠️ SERVER SETUP • PREVIEW", "سيتم إنشاء العناصر الناقصة فقط:\n\n• فئة عامة وقنوات المجتمع.\n• فئة خاصة للطاقم وقنواتها.\n• رتب Staff وSupport بدون صلاحيات إدارية.\n\nلن يتم حذف أو إعادة تسمية أو تعديل أي عنصر موجود. يلزم Manage Channels وManage Roles وView Channels وSend Messages وRead Message History للبوت.", 0xe67e22)],
    components: [row(button("✅ تأكيد إعداد السيرفر", "xpb_setup_confirm", 3), button("إلغاء", "xpb_setup_cancel", 4))],
    allowed_mentions: { parse: [] },
  };
}

async function getSupabase() {
  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!url || !anonKey) throw new Error("Supabase public configuration is missing");
  return createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
}
async function getSupabaseServiceRole() {
  const url = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceRoleKey) throw new Error("Supabase service-role configuration is missing");
  return createClient(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
}

const XPRO_ADMIN_SCOPES = [
  "dashboard", "orders", "users", "support",
  "broadcast", "analytics", "withdrawals", "catalog",
] as const;
type XproAdminScope = typeof XPRO_ADMIN_SCOPES[number];

async function getLinkedDiscordAdminUserId(interaction: any): Promise<string | null> {
  const discordId = String(interaction.member?.user?.id ?? interaction.user?.id ?? "");
  if (!isSnowflake(discordId)) return null;
  try {
    const supabase = await getSupabaseServiceRole();
    const { data, error } = await supabase.from("bot_users")
      .select("linked_auth_user_id,is_blocked")
      .eq("discord_id", discordId)
      .maybeSingle();
    if (error || !data || data.is_blocked || !data.linked_auth_user_id) return null;
    return String(data.linked_auth_user_id);
  } catch (error) {
    console.error("Discord admin identity lookup failed:", error instanceof Error ? error.name : "unknown");
    return null;
  }
}

async function hasXproAdminPermission(interaction: any, permission: XproAdminScope): Promise<boolean> {
  if (!XPRO_ADMIN_SCOPES.includes(permission)) return false;
  const userId = await getLinkedDiscordAdminUserId(interaction);
  if (!userId) return false;
  try {
    const supabase = await getSupabaseServiceRole();
    const { data, error } = await supabase.rpc("has_admin_permission", {
      p_permission: permission,
      p_user_id: userId,
    });
    return !error && data === true;
  } catch (error) {
    console.error("Discord central admin permission check failed:", error instanceof Error ? error.name : "unknown");
    return false;
  }
}

async function getXproAdminControlMessage(interaction: any): Promise<Record<string, unknown>> {
  const userId = await getLinkedDiscordAdminUserId(interaction);
  if (!userId) {
    return {
      embeds: [visualCard("🔗 ربط حساب الإدارة", "اربط حساب Discord بحساب Xpro BOOST من الموقع أولاً. لن تُمنح أي صلاحية إدارية اعتماداً على رتب Discord وحدها.", 0xe67e22)],
      components: [row(linkButton("🔗 ربط حسابي", SITE_URL + "/account/link-discord"))],
      allowed_mentions: { parse: [] },
    };
  }
  const supabase = await getSupabaseServiceRole();
  const results = await Promise.all(XPRO_ADMIN_SCOPES.map(async (permission) => {
    const { data, error } = await supabase.rpc("has_admin_permission", {
      p_permission: permission,
      p_user_id: userId,
    });
    return { permission, allowed: !error && data === true };
  }));
  const granted = results.filter((item) => item.allowed).map((item) => item.permission);
  if (!granted.length) {
    return {
      embeds: [visualCard("🔒 لا توجد صلاحيات إدارة", "الحساب المرتبط لا يملك صلاحيات Xpro BOOST الإدارية النشطة. تواصل مع Super Admin إذا كنت تحتاج صلاحية.", 0xe67e22)],
      allowed_mentions: { parse: [] },
    };
  }
  const labels: Record<string, string> = {
    dashboard: "لوحة التحكم", orders: "الطلبات", users: "المستخدمون", support: "الدعم",
    broadcast: "الإعلانات", analytics: "التحليلات", withdrawals: "السحوبات", catalog: "الكتالوج",
  };
  const fields = granted.map((scope) => ({
    name: "✅ " + labels[scope],
    value: "`" + scope + "`",
    inline: true,
  }));
  return {
    embeds: [visualCard("🛡️ XPRO BOOST • مركز الإدارة", "تم التحقق من حساب Discord المرتبط عبر صلاحيات Xpro BOOST المركزية. الصلاحيات المعروضة فقط هي المفعّلة لهذا الحساب.", 0x2980b9, fields)],
    components: [row(linkButton("فتح لوحة الإدارة بالموقع", SITE_URL + "/dashboard"))],
    allowed_mentions: { parse: [] },
  };
}
async function getCatalogMessage(locale: "ar" | "en" = "ar", requestedPage = 0) {
  const en = locale === "en";
  const supabase = await getSupabase();
  const pageSize = 25;
  const { data: games, error, count } = await supabase.from("games").select("id, name, description", { count: "exact" })
    .eq("is_active", true).order("name").range(requestedPage * pageSize, (requestedPage + 1) * pageSize - 1);
  if (error) throw error;
  const totalPages = Math.max(1, Math.ceil((count ?? 0) / pageSize));
  const page = Math.max(0, Math.min(Number.isInteger(requestedPage) ? requestedPage : 0, totalPages - 1));
  if (page !== requestedPage) return getCatalogMessage(locale, page);
  const options = (games ?? []).map((game: any) => ({
    label: cleanText(game.name, 100),
    value: String(game.id),
    description: cleanText(game.description || (en ? "Browse services for this game" : "عرض الخدمات المتاحة لهذه اللعبة"), 100),
  }));
  const components: ActionRow[] = [];
  if (options.length) components.push(row(selectMenu("xpb_game_select", en ? "Choose a game to browse services" : "اختر لعبة لعرض خدماتها", options)));
  const navigation: any[] = [];
  if (page > 0) navigation.push(button(en ? "⬅️ Previous" : "⬅️ السابق", "xpb_catalog_page:" + (page - 1)));
  if (page + 1 < totalPages) navigation.push(button(en ? "Next ➡️" : "التالي ➡️", "xpb_catalog_page:" + (page + 1)));
  if (navigation.length) components.push(row(...navigation));
  components.push(row(button(en ? "🔄 Refresh games" : "🔄 تحديث الألعاب", "xpb_catalog_refresh:" + page)));
  components.push(row(linkButton(en ? "🛍️ Open shop" : "🛍️ فتح المتجر", SITE_URL + "/shop"), button(en ? "❓ Help" : "❓ المساعدة", "xpb_help"), button(en ? "🏠 Home" : "🏠 الرئيسية", "xpb_home")));
  return {
    embeds: [visualCard("🛍️ GAME CATALOG", options.length
      ? (en ? "Choose a game to view active services, prices, and details." : "اختر لعبة من القائمة لعرض الخدمات النشطة والأسعار والتفاصيل.")
      : (en ? "There are no active games right now. Please check again later." : "لا توجد ألعاب نشطة حالياً."), 0x8e44ad,
      [{ name: en ? "PAGE" : "الصفحة", value: (page + 1) + " / " + totalPages, inline: true }, { name: en ? "ACTIVE GAMES" : "الألعاب النشطة", value: String(count ?? 0), inline: true }])],
    components,
    allowed_mentions: { parse: [] },
  };
}
async function getGameMessage(gameId: string, locale: "ar" | "en" = "ar", requestedPage = 0) {
  const en = locale === "en";
  const supabase = await getSupabase();
  const pageSize = 25;
  const [{ data: game, error: gameError }, { data: services, error: servicesError, count }] = await Promise.all([
    supabase.from("games").select("id, name, description, image_url, banner_url").eq("id", gameId).eq("is_active", true).maybeSingle(),
    supabase.from("services").select("id, name, description, pricing_type, base_price, min_price, max_price, unit_label", { count: "exact" })
      .eq("game_id", gameId).eq("is_active", true).order("sort_order").range(requestedPage * pageSize, (requestedPage + 1) * pageSize - 1),
  ]);
  if (gameError) throw gameError;
  if (servicesError) throw servicesError;
  if (!game) return {
    content: en ? "This game is currently unavailable or inactive." : "اللعبة غير متاحة حالياً أو تم إيقافها.",
    components: [row(button(en ? "↩️ Back to catalog" : "↩️ رجوع للكتالوج", "xpb_catalog", 1), button(en ? "🏠 Home" : "🏠 الرئيسية", "xpb_home"))],
    allowed_mentions: { parse: [] },
  };
  const totalPages = Math.max(1, Math.ceil((count ?? 0) / pageSize));
  const page = Math.max(0, Math.min(Number.isInteger(requestedPage) ? requestedPage : 0, totalPages - 1));
  if (page !== requestedPage) return getGameMessage(gameId, locale, page);
  const options = (services ?? []).map((service: any) => ({
    label: cleanText(service.name, 100),
    value: String(service.id),
    description: cleanText(usd(service.base_price) + " • " + (service.pricing_type === "fixed" ? (en ? "Fixed price" : "سعر ثابت") : service.unit_label || (en ? "By quantity" : "حسب الكمية")), 100),
  }));
  const components: ActionRow[] = [];
  if (options.length) components.push(row(selectMenu("xpb_service_select", en ? "Choose a service to view details" : "اختر الخدمة لعرض تفاصيلها", options)));
  const navigation: any[] = [];
  if (page > 0) navigation.push(button(en ? "⬅️ Previous services" : "⬅️ الخدمات السابقة", "xpb_game_services_page:" + gameId + ":" + (page - 1)));
  if (page + 1 < totalPages) navigation.push(button(en ? "Next services ➡️" : "الخدمات التالية ➡️", "xpb_game_services_page:" + gameId + ":" + (page + 1)));
  if (navigation.length) components.push(row(...navigation));
  components.push(row(button(en ? "🔄 Refresh services" : "🔄 تحديث الخدمات", "xpb_game_services_refresh:" + gameId + ":" + page)));
  components.push(row(button(en ? "↩️ All games" : "↩️ كل الألعاب", "xpb_catalog", 1), button(en ? "🏠 Home" : "🏠 الرئيسية", "xpb_home")));
  const gameEmbed = visualCard("🎮 " + cleanText(game.name, 100),
    (game.description ? cleanText(game.description, 700) + "\n\n" : "") +
    (options.length
      ? (en ? "Choose a service below to see details." : "اختر خدمة من القائمة لعرض تفاصيلها.")
      : (en ? "No active services are currently available for this game." : "لا توجد خدمات نشطة لهذه اللعبة حالياً.")),
    0x2980b9, [{ name: en ? "SERVICES PAGE" : "صفحة الخدمات", value: (page + 1) + " / " + totalPages, inline: true }, { name: en ? "ACTIVE SERVICES" : "الخدمات النشطة", value: String(count ?? 0), inline: true }]);
  const imageUrl = safeHttpsUrl(game.banner_url || game.image_url);
  if (imageUrl) gameEmbed.image = { url: imageUrl };
  return { embeds: [gameEmbed], components, allowed_mentions: { parse: [] } };
}
async function getServiceMessage(serviceId: string, locale: "ar" | "en" = "ar") {
  const en = locale === "en";
  const supabase = await getSupabase();
  const { data: service, error } = await supabase.from("services")
    .select("id, name, description, pricing_type, base_price, min_price, max_price, unit_label, games(name)")
    .eq("id", serviceId).eq("is_active", true).maybeSingle();
  if (error) throw error;
  if (!service) return {
    content: en ? "This service is currently unavailable or inactive." : "الخدمة غير متاحة حالياً أو تم إيقافها.",
    components: [row(button(en ? "↩️ Back to catalog" : "↩️ رجوع للكتالوج", "xpb_catalog", 1), button(en ? "🏠 Home" : "🏠 الرئيسية", "xpb_home"))],
    allowed_mentions: { parse: [] },
  };
  const pricingType = service.pricing_type === "fixed"
    ? (en ? "Fixed price" : "سعر ثابت")
    : service.pricing_type === "perUnit"
      ? (en ? "Price per " : "السعر لكل ") + cleanText(service.unit_label, 40)
      : (en ? "Price range" : "سعر حسب النطاق");
  const rangeText = service.pricing_type === "range" && service.min_price != null && service.max_price != null
    ? (en ? "\nRange: " : "\nالنطاق: ") + usd(service.min_price) + (en ? " to " : " إلى ") + usd(service.max_price)
    : "";
  const relatedGame = Array.isArray(service.games) ? service.games[0] : service.games;
  const content = "📦 **" + cleanText(service.name, 100) + "**\n" +
    (relatedGame?.name ? (en ? "Game: " : "اللعبة: ") + cleanText(relatedGame.name, 80) + "\n" : "") +
    (service.description ? cleanText(service.description, 700) + "\n" : "") +
    (en ? "\n**Base price:** " : "\n**السعر الأساسي:** ") + usd(service.base_price) +
    (en ? "\n**Pricing model:** " : "\n**نظام التسعير:** ") + pricingType + rangeText +
    (en ? "\n\nTo place an order, open the website and sign in." : "\n\nلإتمام الطلب، افتح الموقع وسجّل الدخول إلى حسابك.");
  return {
    embeds: [visualCard("📦 " + cleanText(service.name, 100), content.slice(0, 1850), 0x16a085)],
    components: [
      row(button(en ? "↩️ Back to games" : "↩️ العودة للألعاب", "xpb_catalog", 1), button(en ? "🏠 Home" : "🏠 الرئيسية", "xpb_home")),
      row(linkButton(en ? "🛒 Order on website" : "🛒 اطلب من الموقع", SITE_URL)),
    ],
    allowed_mentions: { parse: [] },
  };
}
function summarizeDiscordValidationErrors(errors: unknown): string {
  const issues: string[] = [];
  const visit = (value: unknown, path: string) => {
    if (!value || typeof value !== "object" || issues.length >= 8) return;
    if (Array.isArray(value)) {
      value.forEach((item, index) => visit(item, path + "." + index));
      return;
    }
    const record = value as Record<string, unknown>;
    if (Array.isArray(record._errors)) {
      for (const item of record._errors) {
        if (!item || typeof item !== "object") continue;
        const entry = item as Record<string, unknown>;
        const code = typeof entry.code === "string" ? entry.code.slice(0, 48) : "";
        const message = typeof entry.message === "string" ? entry.message.slice(0, 120) : "Invalid value";
        issues.push((path || "body") + (code ? " [" + code + "]" : "") + ": " + message);
        if (issues.length >= 8) break;
      }
    }
    for (const [key, child] of Object.entries(record)) {
      if (key !== "_errors") visit(child, path ? path + "." + key : key);
    }
  };
  visit(errors, "");
  return issues.join("; ").slice(0, 700);
}
class DiscordApiError extends Error {
  status: number;
  discordCode: string;
  method: string;
  path: string;
  validationDetails: string;
  constructor(status: number, discordCode: string, message: string, method: string, path: string, validationDetails = "") {
    super(message);
    this.name = "DiscordApiError";
    this.status = status;
    this.discordCode = discordCode;
    this.method = method;
    this.path = path;
    this.validationDetails = validationDetails;
  }
}
async function discordApi(path: string, method = "GET", body?: Record<string, unknown>): Promise<any> {
  const token = Deno.env.get("DISCORD_BOT_TOKEN");
  if (!token) throw new Error("Discord bot token is not configured");
  const maxRateLimitRetries = 2;
  for (let attempt = 0; ; attempt++) {
    const response = await fetch(DISCORD_API + path, {
      method,
      headers: { Authorization: "Bot " + token, "Content-Type": "application/json" },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(10000),
    });
    if (response.ok) {
      if (response.status === 204) return null;
      return await response.json();
    }

    const raw = await response.text().catch(() => "");
    let payload: any = null;
    let discordCode = "";
    let discordMessage = response.statusText || "Unknown Discord API error";
    let validationDetails = "";
    try {
      payload = JSON.parse(raw);
      if (payload && typeof payload === "object") {
        if (payload.code !== undefined) discordCode = String(payload.code).slice(0, 32);
        if (typeof payload.message === "string") discordMessage = payload.message.slice(0, 240);
        validationDetails = summarizeDiscordValidationErrors(payload.errors);
      }
    } catch { /* Keep the HTTP status text; never expose raw response bodies. */ }

    // Discord explicitly rejects rate-limited requests with HTTP 429. Retry only
    // those known rejections; never replay ambiguous network errors or 5xx writes.
    if (response.status === 429 && attempt < maxRateLimitRetries) {
      const retryAfter = Number(payload?.retry_after ?? response.headers.get("retry-after"));
      const delayMs = Number.isFinite(retryAfter) && retryAfter > 0 ? Math.ceil(retryAfter * 1000) : 0;
      if (delayMs > 0 && delayMs <= 5000) {
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        continue;
      }
    }
    throw new DiscordApiError(response.status, discordCode, discordMessage, method, path, validationDetails);
  }
}
async function ensureRole(guildId: string, roles: any[], baseName: string, color: number): Promise<{ id: string; name: string; created: boolean }> {
  const key = normalizeDiscordRoleName(baseName);
  const matches = roles.filter((role: any) => normalizeDiscordRoleName(role.name) === key);
  if (matches.length > 1) {
    throw new Error("Role conflict: multiple roles match " + baseName + " (IDs: " +
      matches.map((role: any) => String(role.id)).join(", ") + "). Review /audit; no extra role was created.");
  }
  const existing = matches[0];
  if (existing) {
    if (String(existing.permissions ?? "0") !== "0") {
      throw new Error("Role conflict: " + String(existing.name) + " (ID " + String(existing.id) +
        ") has permissions that require manual review. No Team duplicate was created.");
    }
    // Reuse the existing role exactly as-is; never rename server resources during setup.
    return { id: String(existing.id), name: String(existing.name), created: false };
  }
  const created = await discordApi("/guilds/" + guildId + "/roles", "POST", {
    name: baseName, color, hoist: true, mentionable: false, permissions: "0",
  });
  roles.push(created);
  return { id: String(created.id), name: String(created.name ?? baseName), created: true };
}

async function ensureCategory(guildId: string, channels: any[], spec: {
  name: string;
  permission_overwrites: unknown[];
  isSafe: (channel: any) => boolean;
}): Promise<{ channel: any; created: boolean }> {
  const matches = findLogicalDiscordResources(channels, spec.name, 4);
  if (matches.length > 1) {
    throw new Error("Category conflict: multiple categories match " + spec.name + " (IDs: " +
      matches.map((item: any) => String(item.id)).join(", ") + "). Review /audit; no extra category was created.");
  }
  const existing = matches[0];
  if (existing) {
    if (!spec.isSafe(existing)) {
      throw new Error("Category conflict: " + String(existing.name) + " (ID " + String(existing.id) +
        ") has incompatible visibility permissions. Review it manually; no duplicate category was created.");
    }
    // Reuse the existing category exactly as-is; never rename server resources during setup.
    return { channel: existing, created: false };
  }
  const channel = await discordApi("/guilds/" + guildId + "/channels", "POST", {
    name: spec.name, type: 4, permission_overwrites: spec.permission_overwrites,
  });
  channels.push(channel);
  return { channel, created: true };
}

function hasPermissionBit(value: unknown, bit: string): boolean {
  try { return (BigInt(String(value ?? "0")) & BigInt(bit)) !== 0n; } catch { return false; }
}
function everyoneCannotView(channel: any, guildId: string): boolean {
  const overwrites = Array.isArray(channel.permission_overwrites) ? channel.permission_overwrites : [];
  return overwrites.some((item: any) => String(item.id) === guildId && hasPermissionBit(item.deny, VIEW_CHANNEL));
}
function everyoneCanUsePublicCategory(channel: any, guildId: string, everyonePermissions: unknown): boolean {
  const overwrites = Array.isArray(channel.permission_overwrites) ? channel.permission_overwrites : [];
  const everyone = overwrites.find((item: any) => String(item.id) === guildId && Number(item.type) === 0);
  const baseView = hasPermissionBit(everyonePermissions, VIEW_CHANNEL);
  const baseSend = hasPermissionBit(everyonePermissions, SEND_MESSAGES);
  const canView = everyone
    ? (baseView && !hasPermissionBit(everyone.deny, VIEW_CHANNEL)) || hasPermissionBit(everyone.allow, VIEW_CHANNEL)
    : baseView;
  const canSend = everyone
    ? (baseSend && !hasPermissionBit(everyone.deny, SEND_MESSAGES)) || hasPermissionBit(everyone.allow, SEND_MESSAGES)
    : baseSend;
  return canView && canSend;
}
function everyoneCanViewChannel(channel: any, guildId: string, everyonePermissions: unknown): boolean {
  const overwrites = Array.isArray(channel.permission_overwrites) ? channel.permission_overwrites : [];
  const everyone = overwrites.find((item: any) => String(item.id) === guildId && Number(item.type) === 0);
  const baseView = hasPermissionBit(everyonePermissions, VIEW_CHANNEL);
  if (!everyone) return baseView;
  return (baseView && !hasPermissionBit(everyone.deny, VIEW_CHANNEL)) || hasPermissionBit(everyone.allow, VIEW_CHANNEL);
}
function roleCanView(channel: any, roleId: string): boolean {
  const overwrites = Array.isArray(channel.permission_overwrites) ? channel.permission_overwrites : [];
  return overwrites.some((item: any) => String(item.id) === roleId && hasPermissionBit(item.allow, VIEW_CHANNEL));
}
function staffCategoryIsSafe(channel: any, guildId: string, staffRoleId: string): boolean {
  const overwrites = Array.isArray(channel.permission_overwrites) ? channel.permission_overwrites : [];
  const onlyExpectedRoles = overwrites.every((item: any) => String(item.id) === guildId || String(item.id) === staffRoleId);
  return onlyExpectedRoles && everyoneCannotView(channel, guildId) && roleCanView(channel, staffRoleId);
}
// Reuse channels only when their existing visibility matches the requested public/private scope.
async function ensureChannel(guildId: string, channels: any[], spec: {
  name: string; type: number; parent_id?: string; topic?: string; permission_overwrites?: unknown[];
  privateForRoleId?: string; additionalPrivateRoleIds?: string[]; publicForEveryone?: boolean; everyonePermissions?: unknown;
}): Promise<{ created: boolean; name: string }> {
  const matches = findLogicalDiscordResources(channels, spec.name, spec.type);
  if (matches.length > 1) {
    throw new Error("Channel conflict: multiple channels match " + spec.name + " (IDs: " +
      matches.map((item: any) => String(item.id)).join(", ") + "). Review /audit; no extra channel was created.");
  }
  const existing = matches[0];
  if (existing) {
    const sameCategory = String(existing.parent_id ?? "") === String(spec.parent_id ?? "");
    let safe = false;
    if (spec.privateForRoleId) {
      const inheritsPrivateCategory = sameCategory &&
        (!Array.isArray(existing.permission_overwrites) || existing.permission_overwrites.length === 0) &&
        !(spec.additionalPrivateRoleIds?.length);
      const privateOverwrites = Array.isArray(existing.permission_overwrites) ? existing.permission_overwrites : [];
      const allowedRoleIds = new Set([guildId, String(spec.privateForRoleId), ...(spec.additionalPrivateRoleIds ?? []).map(String)]);
      const onlyExpectedRoles = privateOverwrites.every((item: any) => allowedRoleIds.has(String(item.id)));
      const explicitlyPrivate = onlyExpectedRoles && everyoneCannotView(existing, guildId) &&
        roleCanView(existing, String(spec.privateForRoleId));
      safe = inheritsPrivateCategory || explicitlyPrivate;
    } else {
      safe = !spec.publicForEveryone || everyoneCanUsePublicCategory(existing, guildId, spec.everyonePermissions);
    }
    if (!sameCategory) {
      throw new Error("Channel conflict: #" + String(existing.name) + " (ID " + String(existing.id) +
        ") already exists in a different category. Move or review that channel manually; no duplicate was created.");
    }
    if (!safe) {
      throw new Error("Channel conflict: #" + String(existing.name) + " (ID " + String(existing.id) +
        ") has incompatible permissions. Review /audit; no public/private duplicate was created.");
    }
    // Reuse the existing channel exactly as-is; never rename server resources during setup.
    return { created: false, name: String(existing.name) };
  }
  const { privateForRoleId: _privateForRoleId, additionalPrivateRoleIds: _additionalPrivateRoleIds,
    publicForEveryone: _publicForEveryone, everyonePermissions: _everyonePermissions, ...payload } = spec;
  const created = await discordApi("/guilds/" + guildId + "/channels", "POST", payload as unknown as Record<string, unknown>);
  channels.push(created);
  return { created: true, name: String(created.name ?? payload.name) };
}

async function provisionServer(guildId: string): Promise<{ created: string[]; existing: string[] }> {
  const [roles, channels] = await Promise.all([
    discordApi("/guilds/" + guildId + "/roles"),
    discordApi("/guilds/" + guildId + "/channels"),
  ]);
  const created: string[] = [];
  const existing: string[] = [];
  // Setup is additive and non-destructive: existing role/channel/category names are never changed.
  const staff = await ensureRole(guildId, roles, "Xpro Staff | الإدارة", 3447003);
  const support = await ensureRole(guildId, roles, "Xpro Support | الدعم", 3066993);
  (staff.created ? created : existing).push("رتبة " + staff.name);
  (support.created ? created : existing).push("رتبة " + support.name);

  const everyoneRole = roles.find((role: any) => String(role.id) === guildId);
  const publicCategoryResult = await ensureCategory(guildId, channels, {
    name: "Xpro BOOST | المجتمع",
    permission_overwrites: [{ id: guildId, type: 0, allow: STAFF_CHANNEL_PERMISSIONS, deny: "0" }],
    isSafe: (channel) => !everyoneCannotView(channel, guildId) &&
      everyoneCanUsePublicCategory(channel, guildId, everyoneRole?.permissions),
  });
  const publicCategory = publicCategoryResult.channel;
  (publicCategoryResult.created ? created : existing).push("فئة " + publicCategory.name);

  const staffCategoryResult = await ensureCategory(guildId, channels, {
    name: "Staff Area | الإدارة",
    permission_overwrites: [
      { id: guildId, type: 0, allow: "0", deny: VIEW_CHANNEL },
      { id: staff.id, type: 0, allow: STAFF_CHANNEL_PERMISSIONS, deny: "0" },
    ],
    isSafe: (channel) => staffCategoryIsSafe(channel, guildId, staff.id),
  });
  const staffCategory = staffCategoryResult.channel;
  (staffCategoryResult.created ? created : existing).push("فئة " + staffCategory.name + " الخاصة");

  const publicChannels = [
    { name: "announcements-الإعلانات", topic: "إعلانات وتحديثات Xpro BOOST الرسمية.", readOnly: true },
    { name: "rules-القوانين", topic: "قواعد مجتمع Xpro BOOST.", readOnly: true },
    { name: "catalog-الكتالوج", topic: "تصفح الألعاب والخدمات من لوحة الأزرار." },
    { name: "general-العام", topic: "الدردشة العامة لمجتمع Xpro BOOST." },
    { name: "support-الدعم", topic: "الدعم والاستفسارات العامة." },
    { name: "welcome-الترحيب", topic: "ابدأ رحلتك في مجتمع Xpro BOOST." },
    { name: "introductions-التعارف", topic: "عرّف المجتمع بنفسك." },
    { name: "community-chat-دردشة-المجتمع", topic: "تواصل مع أعضاء المجتمع." },
    { name: "media-الوسائط", topic: "شارك الصور والمقاطع والمحتوى." },
    { name: "off-topic-مواضيع-متنوعة", topic: "مساحة للنقاشات العامة." },
  ];
  for (const spec of publicChannels) {
    const result = await ensureChannel(guildId, channels, {
      name: spec.name, type: 0, parent_id: String(publicCategory.id), topic: spec.topic, publicForEveryone: true,
      everyonePermissions: everyoneRole?.permissions,
      permission_overwrites: spec.readOnly ? [
        { id: guildId, type: 0, allow: "66560", deny: SEND_MESSAGES },
        { id: staff.id, type: 0, allow: STAFF_CHANNEL_PERMISSIONS, deny: "0" },
      ] : [
        { id: guildId, type: 0, allow: STAFF_CHANNEL_PERMISSIONS, deny: "0" },
      ],
    });
    (result.created ? created : existing).push("#" + result.name);
  }

  for (const name of ["staff-chat-دردشة-الإدارة", "staff-updates-تحديثات-الإدارة"]) {
    const result = await ensureChannel(guildId, channels, {
      name, type: 0, parent_id: String(staffCategory.id),
      privateForRoleId: staff.id,
      permission_overwrites: [
        { id: guildId, type: 0, allow: "0", deny: VIEW_CHANNEL },
        { id: staff.id, type: 0, allow: STAFF_CHANNEL_PERMISSIONS, deny: "0" },
      ],
    });
    (result.created ? created : existing).push("#" + result.name);
  }
  return { created, existing };
}
type OnboardingOption = { title: string; description?: string; emoji_name?: string; role_ids: string[]; channel_ids: string[] };
function createOnboardingSnowflake(): string {
  const random = new Uint32Array(1);
  crypto.getRandomValues(random);
  const discordEpoch = 1420070400000n;
  const timestamp = BigInt(Date.now()) - discordEpoch;
  return ((timestamp << 22n) | BigInt(random[0] & 0x3fffff)).toString();
}
const GAME_ARABIC_NAMES: Record<string, string> = {
  "mobile legends: bang bang": "موبايل ليجندز",
  "call of duty: mobile": "كول اوف ديوتي",
  "fortnite mobile": "فورتنايت",
  "clash of clans": "كلاش اوف كلانس",
  "honor of kings": "هونر اوف كينجز",
  "genshin impact": "جينشن امباكت",
  "squad busters": "سكواد باسترز",
  "clash royale": "كلاش رويال",
  "pubg mobile": "ببجي موبايل",
  "brawl stars": "براول ستارز",
  "free fire": "فري فاير",
  "mo.co": "موكو",
};
function gameArabicName(name: string): string {
  return GAME_ARABIC_NAMES[name.trim().toLowerCase()] ?? "لعبة";
}
function gameChannelSlug(name: string, id: string): string {
  const slug = name.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 55);
  const arabic = gameArabicName(name).replace(/\s+/g, "-");
  const fallback = id.replace(/[^a-zA-Z0-9]/g, "").slice(-8) || "hub";
  return "game-" + (slug || fallback) + "-" + arabic;
}
async function provisionMemberOnboarding(guildId: string): Promise<{ created: string[]; existing: string[]; enabled: boolean; warning?: string }> {
  const guild = await discordApi("/guilds/" + guildId);
  if (!Array.isArray(guild.features) || !guild.features.includes("COMMUNITY")) {
    return {
      created: [],
      existing: [],
      enabled: false,
      warning: "فعّل Community في Discord Server Settings → Enable Community أولاً؛ بعدها أعد تشغيل /setup لتفعيل أسئلة الانضمام الأصلية من Discord.",
    };
  }

  const [roles, channels, onboarding, supabase] = await Promise.all([
    discordApi("/guilds/" + guildId + "/roles"),
    discordApi("/guilds/" + guildId + "/channels"),
    discordApi("/guilds/" + guildId + "/onboarding"),
    getSupabase(),
  ]);
  const created: string[] = [];
  const existing: string[] = [];
  const roleByName = new Map<string, { id: string; name: string }>();
  const roleSpecs = [
    { key: "Member", name: "Xpro • Member | عضو", color: 0x95a5a6 },
    { key: "Customer", name: "Xpro • Customer | عميل", color: 0x3498db },
    { key: "Booster", name: "Xpro • Booster | معزز", color: 0x9b59b6 },
    { key: "Seller", name: "Xpro • Seller | تاجر", color: 0xe67e22 },
    { key: "Marketer", name: "Xpro • Marketer | مسوق", color: 0x1abc9c },
    { key: "Partner", name: "Xpro • Partner | شريك", color: 0xf1c40f },
    { key: "Arabic", name: "Xpro • Arabic | العربية", color: 0x2ecc71 },
    { key: "English", name: "Xpro • English | الإنجليزية", color: 0x2980b9 },
  ];
  for (const spec of roleSpecs) {
    const role = await ensureRole(guildId, roles, spec.name, spec.color);
    roleByName.set(spec.name, role);
    roleByName.set(spec.key, role);
    (role.created ? created : existing).push("رتبة " + role.name);
  }

  const staffRole = roles.find((role: any) => role.name === "Xpro Staff | الإدارة" && String(role.permissions ?? "0") === "0");
  const staffRoleId = staffRole ? String(staffRole.id) : "";
  const languageCategoryName = "Language Hubs | أقسام اللغات";
  const languageCategoryResult = await ensureCategory(guildId, channels, {
    name: languageCategoryName,
    permission_overwrites: [
      { id: guildId, type: 0, allow: "0", deny: VIEW_CHANNEL },
      ...(staffRoleId ? [{ id: staffRoleId, type: 0, allow: STAFF_CHANNEL_PERMISSIONS, deny: "0" }] : []),
    ],
    isSafe: (channel) => Boolean(staffRoleId) && everyoneCannotView(channel, guildId) && roleCanView(channel, staffRoleId),
  });
  const languageCategory = languageCategoryResult.channel;
  (languageCategoryResult.created ? created : existing).push("فئة " + languageCategory.name);

    const languageOptions: OnboardingOption[] = [];
  for (const language of [
    { key: "Arabic", title: "🇪🇬 العربية / Arabic", description: "قنوات ومحتوى المجتمع العربي.", channel: "arabic-lounge-المجتمع-العربي" },
    { key: "English", title: "🇬🇧 English / الإنجليزية", description: "English community channels and updates.", channel: "english-lounge-المجتمع-الإنجليزي" },
  ]) {
    const role = roleByName.get(language.key);
    if (!role?.id) throw new Error("Missing onboarding role for language: " + language.key);
    const result = await ensureChannel(guildId, channels, {
      name: language.channel, type: 0, parent_id: String(languageCategory.id),
      privateForRoleId: role.id, additionalPrivateRoleIds: staffRoleId ? [staffRoleId] : [],
      permission_overwrites: [
        { id: guildId, type: 0, allow: "0", deny: VIEW_CHANNEL },
        { id: role.id, type: 0, allow: STAFF_CHANNEL_PERMISSIONS, deny: "0" },
        ...(staffRoleId ? [{ id: staffRoleId, type: 0, allow: STAFF_CHANNEL_PERMISSIONS, deny: "0" }] : []),
      ],
    });
    (result.created ? created : existing).push("#" + result.name);
    const channel = channels.find((item: any) => item.name === result.name && String(item.parent_id ?? "") === String(languageCategory.id));
    languageOptions.push({
      title: language.title,
      description: language.description,
      emoji_name: language.key === "Arabic" ? "🇪🇬" : "🇬🇧",
      role_ids: [role.id],
      channel_ids: channel ? [String(channel.id)] : [],
    });
  }

  const workspaceCategoryName = "Member Workspaces | مساحات الأعضاء";
  const workspaceCategoryResult = await ensureCategory(guildId, channels, {
    name: workspaceCategoryName,
    permission_overwrites: [
      { id: guildId, type: 0, allow: "0", deny: VIEW_CHANNEL },
      ...(staffRoleId ? [{ id: staffRoleId, type: 0, allow: STAFF_CHANNEL_PERMISSIONS, deny: "0" }] : []),
    ],
    isSafe: (channel) => Boolean(staffRoleId) && everyoneCannotView(channel, guildId) && roleCanView(channel, staffRoleId),
  });
  const workspaceCategory = workspaceCategoryResult.channel;
  (workspaceCategoryResult.created ? created : existing).push("فئة " + workspaceCategory.name);

    const accountWorkspaceSpecs = [
    { role: "Booster", channel: "booster-workbench-مساحة-المعززين", topic: "مساحة المعززين: الألعاب والخدمات والإرشادات" },
    { role: "Seller", channel: "seller-studio-استوديو-التجار", topic: "مساحة التجار: العروض والمنتجات والإرشادات" },
    { role: "Customer", channel: "customer-lounge-مجتمع-العملاء", topic: "مساحة العملاء: الأسئلة والمساعدة واكتشاف الخدمات" },
    { role: "Marketer", channel: "marketer-hub-مركز-المسوقين", topic: "مساحة المسوقين: الإحالات والحملات والإرشادات" },
    { role: "Partner", channel: "partner-lounge-مجتمع-الشركاء", topic: "مساحة الشركاء: التعاون والتواصل" },
  ];
  const accountWorkspaceChannelIds = new Map<string, string>();
  for (const spec of accountWorkspaceSpecs) {
    const role = roleByName.get(spec.role);
    if (!role?.id) throw new Error("Missing onboarding role for workspace: " + spec.role);
    const result = await ensureChannel(guildId, channels, {
      name: spec.channel,
      type: 0,
      parent_id: String(workspaceCategory.id),
      privateForRoleId: role.id,
      additionalPrivateRoleIds: staffRoleId ? [staffRoleId] : [],
      topic: spec.topic,
      permission_overwrites: [
        { id: guildId, type: 0, allow: "0", deny: VIEW_CHANNEL },
        { id: role.id, type: 0, allow: STAFF_CHANNEL_PERMISSIONS, deny: "0" },
        ...(staffRoleId ? [{ id: staffRoleId, type: 0, allow: STAFF_CHANNEL_PERMISSIONS, deny: "0" }] : []),
      ],
    });
    (result.created ? created : existing).push("#" + result.name);
    const channel = channels.find((item: any) => item.type === 0 && item.name === result.name && String(item.parent_id ?? "") === String(workspaceCategory.id));
    if (channel) accountWorkspaceChannelIds.set(spec.role, String(channel.id));
  }

  const { data: games, error: gamesError } = await supabase.from("games")
    .select("id, name, description").eq("is_active", true).order("name").limit(25);
  if (gamesError) throw gamesError;
  const gameOptions: OnboardingOption[] = [];
  if ((games ?? []).length) {
    const gameCategoryName = "Game Hubs | مجتمعات الألعاب";
    const gameCategoryResult = await ensureCategory(guildId, channels, {
      name: gameCategoryName,
      permission_overwrites: [
        { id: guildId, type: 0, allow: "0", deny: VIEW_CHANNEL },
        ...(staffRoleId ? [{ id: staffRoleId, type: 0, allow: STAFF_CHANNEL_PERMISSIONS, deny: "0" }] : []),
      ],
      isSafe: (channel) => Boolean(staffRoleId) && everyoneCannotView(channel, guildId) && roleCanView(channel, staffRoleId),
    });
    const gameCategory = gameCategoryResult.channel;
    (gameCategoryResult.created ? created : existing).push("فئة " + gameCategory.name);

    for (const game of games ?? []) {
      const gameId = String(game.id);
      const gameName = cleanText(game.name, 55);
      const arabicGameName = gameArabicName(gameName);
      const bilingualRoleName = "Game • " + gameName + " | " + arabicGameName;
      const role = await ensureRole(guildId, roles, bilingualRoleName, 0x5865f2);
      (role.created ? created : existing).push("رتبة " + role.name);
      const channelName = gameChannelSlug(String(game.name ?? ""), gameId);
      // ensureChannel matches legacy and bilingual resource identities; never rename existing channels.
      const result = await ensureChannel(guildId, channels, {
        name: channelName, type: 0, parent_id: String(gameCategory.id),
        privateForRoleId: role.id, additionalPrivateRoleIds: staffRoleId ? [staffRoleId] : [],
        topic: "مساحة اللعبة: " + cleanText(game.name, 80),
        permission_overwrites: [
          { id: guildId, type: 0, allow: "0", deny: VIEW_CHANNEL },
          { id: role.id, type: 0, allow: STAFF_CHANNEL_PERMISSIONS, deny: "0" },
          ...(staffRoleId ? [{ id: staffRoleId, type: 0, allow: STAFF_CHANNEL_PERMISSIONS, deny: "0" }] : []),
        ],
      });
      (result.created ? created : existing).push("#" + result.name);
      const channel = channels.find((item: any) => item.name === result.name && String(item.parent_id ?? "") === String(gameCategory.id));
      gameOptions.push({
        title: cleanText(game.name, 90),
        description: cleanText(game.description || "قنوات اللعبة وخدماتها", 90),
        emoji_name: "🎮",
        role_ids: [role.id],
        channel_ids: channel ? [String(channel.id)] : [],
      });
    }
  }

  const everyoneRole = roles.find((role: any) => String(role.id) === guildId);
  // Discord requires seven default channels, with at least five allowing @everyone to view and send.
  // Read-only announcement/rules channels may count toward the seven; they do not need send permission.
  const defaultNames = ["announcements-الإعلانات", "rules-القوانين", "welcome-الترحيب", "introductions-التعارف", "community-chat-دردشة-المجتمع", "media-الوسائط", "off-topic-مواضيع-متنوعة", "catalog-الكتالوج", "general-العام", "support-الدعم"];
  const defaultChannels = defaultNames.map((name) => channels.find((channel: any) =>
    channel.type === 0 && (channel.name === name || channel.name.startsWith(name + "-"))
  )).filter((channel: any, index: number, all: any[]) =>
    Boolean(channel) && all.findIndex((candidate: any) => String(candidate?.id) === String(channel.id)) === index &&
    everyoneCanViewChannel(channel, guildId, everyoneRole?.permissions)
  );
  const sendableDefaultCount = defaultChannels.filter((channel: any) =>
    everyoneCanUsePublicCategory(channel, guildId, everyoneRole?.permissions)
  ).length;
  const validDefaultIds = defaultChannels.map((channel: any) => String(channel.id));
  if (validDefaultIds.length < 7 || sendableDefaultCount < 5) {
    const foundNames = defaultChannels.map((channel: any) => String(channel.name)).join(", ") || "none";
    throw new Error("Community Onboarding defaults invalid: found " + validDefaultIds.length +
      "/7 viewable channels and " + sendableDefaultCount + "/5 sendable channels for @everyone. Found: " + foundNames +
      ". Check channel visibility and send permissions; no existing channels were changed.");
  }

  const retainedPrompts = Array.isArray(onboarding?.prompts)
    ? onboarding.prompts.filter((prompt: any) => !String(prompt.title ?? "").startsWith("XPRO •"))
    : [];
  const prompts: any[] = [
    ...retainedPrompts,
    {
      type: 0, title: "XPRO • ما نوع حسابك؟ / What brings you here?",
      single_select: true, required: true, in_onboarding: true,
      options: [
        { title: "🎮 معزز / Booster", description: "أقدم خدمات تعزيز الألعاب.", role_ids: [roleByName.get("Xpro • Member | عضو")!.id, roleByName.get("Xpro • Booster | معزز")!.id], channel_ids: accountWorkspaceChannelIds.has("Booster") ? [accountWorkspaceChannelIds.get("Booster")!] : [] },
        { title: "🛒 تاجر / Seller", description: "أبيع خدمات أو منتجات داخل المنصة.", role_ids: [roleByName.get("Xpro • Member | عضو")!.id, roleByName.get("Xpro • Seller | تاجر")!.id], channel_ids: accountWorkspaceChannelIds.has("Seller") ? [accountWorkspaceChannelIds.get("Seller")!] : [] },
        { title: "👤 عميل / Customer", description: "أبحث عن الألعاب والخدمات والشراء.", role_ids: [roleByName.get("Xpro • Member | عضو")!.id, roleByName.get("Xpro • Customer | عميل")!.id], channel_ids: accountWorkspaceChannelIds.has("Customer") ? [accountWorkspaceChannelIds.get("Customer")!] : [] },
        { title: "📢 مسوق / Marketer", description: "أرغب في التسويق والإحالات.", role_ids: [roleByName.get("Xpro • Member | عضو")!.id, roleByName.get("Xpro • Marketer | مسوق")!.id], channel_ids: accountWorkspaceChannelIds.has("Marketer") ? [accountWorkspaceChannelIds.get("Marketer")!] : [] },
        { title: "🤝 شريك / Partner", description: "أرغب في التعاون والشراكة.", role_ids: [roleByName.get("Xpro • Member | عضو")!.id, roleByName.get("Xpro • Partner | شريك")!.id], channel_ids: accountWorkspaceChannelIds.has("Partner") ? [accountWorkspaceChannelIds.get("Partner")!] : [] },
      ],
    },
    {
      type: 0, title: "XPRO • اختر لغتك / Choose your language",
      single_select: true, required: true, in_onboarding: true,
      options: languageOptions,
    },
  ];
  if (gameOptions.length) {
    prompts.push({
      type: 0, title: "XPRO • ما الألعاب التي تهمك؟ / Choose your games",
      single_select: false, required: false, in_onboarding: true,
      options: gameOptions,
    });
  }
  if (prompts.length > 4) {
    throw new Error("Discord onboarding supports a limited number of prompts. Remove or consolidate older custom onboarding questions before enabling the XPRO questions.");
  }
  const preservedDefaultIds = Array.isArray(onboarding?.default_channel_ids)
    ? onboarding.default_channel_ids.map(String)
    : [];
  const mergedDefaultIds = [...new Set([...preservedDefaultIds, ...validDefaultIds])];
  // Discord's onboarding update API requires snowflake IDs for newly-created prompts and options.
  // Existing IDs are preserved so current community selections are not needlessly reset.
  const promptsWithIds = prompts.map((prompt: any) => ({
    ...prompt,
    id: prompt.id ? String(prompt.id) : createOnboardingSnowflake(),
    options: (Array.isArray(prompt.options) ? prompt.options : []).map((option: any) => ({
      ...option,
      id: option.id ? String(option.id) : createOnboardingSnowflake(),
    })),
  }));
  await discordApi("/guilds/" + guildId + "/onboarding", "PUT", {
    prompts: promptsWithIds,
    default_channel_ids: mergedDefaultIds,
    enabled: true,
    mode: Number.isInteger(onboarding?.mode) ? onboarding.mode : 0,
  });
  return { created, existing, enabled: true };
}

async function editOriginalInteraction(interaction: any, payload: Record<string, unknown>) {
  const applicationId = String(interaction.application_id ?? "");
  const token = String(interaction.token ?? "");
  if (!applicationId || !token) return;
  const response = await fetch(DISCORD_API + "/webhooks/" + applicationId + "/" + token + "/messages/@original", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) console.warn("Discord original interaction update failed (" + response.status + ").");
}
async function runServerAudit(interaction: any) {
  try {
    const guildId = String(interaction.guild_id ?? "");
    if (!isSnowflake(guildId)) throw new Error("Guild context is missing");
    const [channels, roles] = await Promise.all([
      discordApi("/guilds/" + guildId + "/channels"),
      discordApi("/guilds/" + guildId + "/roles"),
    ]);
    const categoryById = new Map<string, string>(
      channels.filter((channel: any) => Number(channel.type) === 4)
        .map((channel: any) => [String(channel.id), String(channel.name)])
    );
    const channelTypes: number[] = [...new Set<number>(channels.map((channel: any) => Number(channel.type)))];
    const duplicates = channelTypes.flatMap((type) => groupLogicalDiscordResources(channels, type))
      .sort((a, b) => b.length - a.length).slice(0, 10);
    const categories = channels.filter((channel: any) => Number(channel.type) === 4);
    const duplicateCategories = groupLogicalDiscordResources(categories, 4).slice(0, 8);
    const emptyCategories = categories.filter((category: any) =>
      !channels.some((channel: any) => String(channel.parent_id ?? "") === String(category.id))
    );
    const roleGroups = new Map<string, any[]>();
    for (const role of roles) {
      if (String(role.id) === guildId) continue;
      const key = normalizeDiscordRoleName(role.name);
      if (!key) continue;
      const list = roleGroups.get(key) ?? [];
      list.push(role);
      roleGroups.set(key, list);
    }
    const duplicateRoles = [...roleGroups.values()].filter((items) => items.length > 1).slice(0, 8);
    const elevatedRoles = roles.filter((role: any) => {
      if (String(role.id) === guildId) return false;
      const p = BigInt(String(role.permissions ?? "0"));
      return (p & (8n | 16n | 32n | 268435456n | 536870912n)) !== 0n;
    }).slice(0, 10);
    const describeChannel = (item: any) => "#" + String(item.name) + " [ID " + String(item.id) +
      (item.parent_id ? ", الفئة: " + String(categoryById.get(String(item.parent_id)) ?? item.parent_id) : ", بلا فئة") + "]";
    const lines = [
      "📊 **نتيجة مراجعة سيرفر Xpro BOOST**",
      "",
      "• القنوات والفئات: **" + channels.length + "** | الرتب: **" + roles.length + "**",
      "",
      "**القنوات المتشابهة (مع مراعاة الاسم العربي/الإنجليزي):**",
      ...(duplicates.length ? duplicates.map((items) => "• " + items.map(describeChannel).join(" ↔ ")) : ["• لا توجد أسماء متشابهة وفق الفحص."]),
      "",
      "**الفئات المكررة:**",
      ...(duplicateCategories.length ? duplicateCategories.map((items) => "• " + items.map((item: any) => String(item.name) + " [ID " + String(item.id) + "]").join(" ↔ ")) : ["• لا توجد فئات مكررة."]),
      "",
      "**الرتب المكررة:**",
      ...(duplicateRoles.length ? duplicateRoles.map((items) => "• " + items.map((item: any) => String(item.name) + " [ID " + String(item.id) + "]").join(" ↔ ")) : ["• لا توجد رتب مكررة."]),
      "",
      "**الفئات الفارغة:**",
      ...(emptyCategories.length ? emptyCategories.slice(0, 8).map((item: any) => "• " + String(item.name) + " [ID " + String(item.id) + "]") : ["• لا توجد."]),
      "",
      "**رتب بصلاحيات إدارية/إشرافية:**",
      ...(elevatedRoles.length ? elevatedRoles.map((role: any) => "• " + String(role.name)) : ["• لا توجد رتب ظاهرة بهذه الصلاحيات."]),
      "",
      "الفحص لا يحذف أو ينقل أو يعدّل أي عنصر. وجود قناة فارغة لا يعني أنها غير مستخدمة."
    ];
    await editOriginalInteraction(interaction, {
      content: lines.join("\n").slice(0, 1950),
      components: [row(button("🛠️ لوحة الإدارة", "xpb_admin"), button("🏠 الرئيسية", "xpb_home"))],
      allowed_mentions: { parse: [] },
    });
  } catch (error) {
    console.error("Discord server audit failed:", error instanceof Error ? error.message : "unknown error");
    await editOriginalInteraction(interaction, {
      content: "⚠️ تعذرت مراجعة السيرفر. تأكد من صلاحيات View Channels وManage Server للبوت ثم أعد /audit.",
      components: [row(button("🏠 الرئيسية", "xpb_home"))],
      allowed_mentions: { parse: [] },
    });
  }
}

async function runServerOrganize(interaction: any, confirm = false) {
  try {
    const guildId = String(interaction.guild_id ?? "");
    const [channels, roles] = await Promise.all([
      discordApi("/guilds/" + guildId + "/channels"),
      discordApi("/guilds/" + guildId + "/roles"),
    ]);
    const everyoneRole = roles.find((role: any) => String(role.id) === guildId);
    const staffRole = roles.find((role: any) => normalizeDiscordResourceName(role.name) === normalizeDiscordResourceName("Xpro Staff"));
    const publicCategories = findLogicalDiscordResources(channels, "Xpro BOOST | المجتمع", 4);
    const staffCategories = findLogicalDiscordResources(channels, "Staff Area | الإدارة", 4);
    if (publicCategories.length !== 1 || staffCategories.length !== 1 || !staffRole) {
      throw new Error("لا يمكن ترتيب السيرفر بأمان: تأكد من وجود فئة عامة واحدة وفئة إدارة خاصة واحدة ورتبة Xpro Staff واحدة. شغّل /audit أولاً.");
    }
    const publicCategory = publicCategories[0];
    const staffCategory = staffCategories[0];
    if (everyoneCannotView(publicCategory, guildId) ||
      !everyoneCanUsePublicCategory(publicCategory, guildId, everyoneRole?.permissions)) {
      throw new Error("الفئة العامة لا تسمح بعرض القنوات العامة. راجع صلاحياتها قبل الترتيب.");
    }
    if (!staffCategoryIsSafe(staffCategory, guildId, String(staffRole.id))) {
      throw new Error("فئة الإدارة ليست خاصة بشكل آمن. لن يتم نقل أي قناة إليها.");
    }
    const publicNames = [
      "announcements-الإعلانات", "rules-القوانين", "catalog-الكتالوج", "general-العام",
      "support-الدعم", "welcome-الترحيب", "introductions-التعارف",
      "community-chat-دردشة-المجتمع", "media-الوسائط", "off-topic-مواضيع-متنوعة",
    ];
    const staffNames = ["staff-chat-دردشة-الإدارة", "staff-updates-تحديثات-الإدارة", "staff-room"];
    const plan: Array<{ channel: any; target: any; label: string }> = [];
    const conflicts: string[] = [];
    const already: string[] = [];
    const skipped: string[] = [];
    const inspect = (names: string[], target: any, scope: "public" | "staff") => {
      for (const name of names) {
        const matches = findLogicalDiscordResources(channels, name, 0);
        if (matches.length > 1) {
          conflicts.push(name + " — IDs: " + matches.map((item: any) => String(item.id)).join(", "));
          continue;
        }
        const channel = matches[0];
        if (!channel) continue;
        const safe = scope === "public"
          ? !everyoneCannotView(channel, guildId) && everyoneCanUsePublicCategory(channel, guildId, everyoneRole?.permissions)
          : everyoneCannotView(channel, guildId) && roleCanView(channel, String(staffRole.id));
        if (!safe) {
          skipped.push("#" + String(channel.name) + " — صلاحياته لا تطابق نوع الفئة.");
          continue;
        }
        if (String(channel.parent_id ?? "") === String(target.id)) {
          already.push("#" + String(channel.name));
          continue;
        }
        plan.push({ channel, target, label: "#" + String(channel.name) });
      }
    };
    inspect(publicNames, publicCategory, "public");
    inspect(staffNames, staffCategory, "staff");

    const privateCategorySpecs = [
      {
        names: ["arabic-lounge-المجتمع-العربي", "english-lounge-المجتمع-الإنجليزي"],
        category: "Language Hubs | أقسام اللغات",
      },
      {
        names: ["booster-workbench-مساحة-المعززين", "seller-studio-استوديو-التجار",
          "customer-lounge-مجتمع-العملاء", "marketer-hub-مركز-المسوقين", "partner-lounge-مجتمع-الشركاء"],
        category: "Member Workspaces | مساحات الأعضاء",
      },
    ];
    for (const spec of privateCategorySpecs) {
      const targets = findLogicalDiscordResources(channels, spec.category, 4);
      if (targets.length !== 1) {
        skipped.push(spec.category + " — الفئة غير موجودة أو مكررة.");
        continue;
      }
      const target = targets[0];
      if (!everyoneCannotView(target, guildId) || !roleCanView(target, String(staffRole.id))) {
        skipped.push(spec.category + " — صلاحيات الفئة لا تثبت أنها خاصة.");
        continue;
      }
      for (const name of spec.names) {
        const matches = findLogicalDiscordResources(channels, name, 0);
        if (matches.length > 1) {
          conflicts.push(name + " — IDs: " + matches.map((item: any) => String(item.id)).join(", "));
          continue;
        }
        const channel = matches[0];
        if (!channel) continue;
        const privateForRole = everyoneCannotView(channel, guildId) &&
          Array.isArray(channel.permission_overwrites) && channel.permission_overwrites.some((item: any) =>
            String(item.id) !== guildId && hasPermissionBit(item.allow, VIEW_CHANNEL)
          );
        if (!privateForRole) {
          skipped.push("#" + String(channel.name) + " — لم تثبت خصوصيته.");
          continue;
        }
        if (String(channel.parent_id ?? "") === String(target.id)) {
          already.push("#" + String(channel.name));
          continue;
        }
        plan.push({ channel, target, label: "#" + String(channel.name) });
      }
    }

    // Game hubs are grouped only when they are already private and unambiguous.
    const gameChannels = channels.filter((channel: any) =>
      Number(channel.type) === 0 && String(channel.name ?? "").startsWith("game-")
    );
    const gameCategories = findLogicalDiscordResources(channels, "Game Hubs | مجتمعات الألعاب", 4);
    if (gameChannels.length && gameCategories.length === 1 &&
      everyoneCannotView(gameCategories[0], guildId) && roleCanView(gameCategories[0], String(staffRole.id))) {
      for (const channel of gameChannels) {
        const matches = findLogicalDiscordResources(channels, String(channel.name), 0);
        if (matches.length > 1) {
          conflicts.push(String(channel.name) + " — IDs: " + matches.map((item: any) => String(item.id)).join(", "));
          continue;
        }
        if (matches.length !== 1) continue;
        const explicitPrivate = everyoneCannotView(channel, guildId) &&
          Array.isArray(channel.permission_overwrites) && channel.permission_overwrites.some((item: any) =>
            String(item.id) !== guildId && hasPermissionBit(item.allow, VIEW_CHANNEL)
          );
        if (!explicitPrivate) {
          skipped.push("#" + String(channel.name) + " — لم تثبت خصوصيته.");
          continue;
        }
        if (String(channel.parent_id ?? "") === String(gameCategories[0].id)) {
          already.push("#" + String(channel.name));
        } else {
          plan.push({ channel, target: gameCategories[0], label: "#" + String(channel.name) });
        }
      }
    } else if (gameChannels.length) {
      skipped.push("قنوات الألعاب — الفئة غير موجودة أو مكررة أو ليست خاصة.");
    }
    if (!confirm) {
      const preview = plan.slice(0, 20).map((item) => "• " + item.label + " ← " + String(item.target.name));
      const content = [
        "🧭 **معاينة ترتيب سيرفر Xpro BOOST**",
        "القنوات التي يمكن نقلها بأمان: **" + plan.length + "**",
        ...(preview.length ? preview : ["• لا توجد قنوات مؤهلة للنقل."]),
        "",
        "موجودة بالفعل في مكانها: " + already.length,
        "تعارضات أسماء تحتاج مراجعة يدوية: " + conflicts.length,
        "قنوات تم تخطيها لحماية الصلاحيات: " + skipped.length,
        "",
        "لن يتم حذف أو إعادة تسمية أي قناة أو رتبة. سيتم فقط نقل القنوات التي اجتازت فحص الاسم والخصوصية.",
        ...(conflicts.length ? "\n**تعارضات:**\n" + conflicts.slice(0, 5).map((x) => "• " + x).join("\n") : ""),
        ...(skipped.length ? "\n**تم تخطي:**\n" + skipped.slice(0, 5).map((x) => "• " + x).join("\n") : ""),
      ].join("\n");
      await editOriginalInteraction(interaction, {
        content,
        components: plan.length
          ? [row(button("✅ تأكيد نقل القنوات المؤهلة", "xpb_organize_confirm", 3), button("إلغاء", "xpb_organize_cancel", 2))]
          : [row(button("↩️ لوحة الإدارة", "xpb_admin"))],
        allowed_mentions: { parse: [] },
      });
      return;
    }
    let moved = 0;
    const failures: string[] = [];
    for (const item of plan) {
      try {
        await discordApi("/channels/" + item.channel.id, "PATCH", { parent_id: String(item.target.id) });
        moved++;
      } catch (error) {
        failures.push(item.label + ": " + (error instanceof Error ? error.message.slice(0, 100) : "Unknown error"));
      }
    }
    await editOriginalInteraction(interaction, {
      content: "✅ **اكتمل الترتيب الآمن**\nتم نقل: **" + moved + "** قناة.\nتعذر نقل: **" + failures.length +
        "**.\nلم يتم حذف أو إعادة تسمية أي عنصر أو تغيير صلاحياته." +
        (failures.length ? "\n\n**تعذر نقل:**\n" + failures.slice(0, 5).map((x) => "• " + x).join("\n") : ""),
      components: [row(button("🔎 فحص النتيجة", "xpb_admin_audit"), button("↩️ لوحة الإدارة", "xpb_admin"))],
      allowed_mentions: { parse: [] },
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message.slice(0, 500) : "Unknown error";
    await editOriginalInteraction(interaction, {
      content: "⚠️ تعذر ترتيب السيرفر: " + detail,
      components: [row(button("🔎 فحص السيرفر", "xpb_admin_audit"), button("↩️ لوحة الإدارة", "xpb_admin"))],
      allowed_mentions: { parse: [] },
    });
  }
}

async function ensureWelcomeSystemChannel(guildId: string): Promise<string> {
  try {
    const guild = await discordApi("/guilds/" + guildId);
    if (isSnowflake(String(guild.system_channel_id ?? ""))) {
      return "ℹ️ تم الحفاظ على قناة النظام الحالية دون تغيير.";
    }
    const channels = await discordApi("/guilds/" + guildId + "/channels");
    const matches = channels.filter((channel: any) =>
      Number(channel.type) === 0 && normalizeDiscordResourceName(channel.name) === "welcome"
    );
    if (matches.length !== 1) {
      return matches.length
        ? "⚠️ توجد أكثر من قناة ترحيب؛ لم يتم تغيير قناة النظام."
        : "⚠️ لم يتم العثور على قناة ترحيب واحدة؛ لم يتم تغيير قناة النظام.";
    }
    await discordApi("/guilds/" + guildId, "PATCH", { system_channel_id: String(matches[0].id) });
    return "✅ تم تعيين #" + String(matches[0].name) + " كقناة رسائل الانضمام الافتراضية في Discord.";
  } catch (error) {
    console.warn("Welcome system channel was not changed:", error instanceof Error ? error.name : "unknown");
    return "⚠️ لم تتغير قناة النظام؛ راجع صلاحية Manage Server للبوت.";
  }
}

async function ensureWelcomePanel(guildId: string): Promise<string> {
  try {
    const channels = await discordApi("/guilds/" + guildId + "/channels");
    const matches = channels.filter((channel: any) =>
      Number(channel.type) === 0 && normalizeDiscordResourceName(channel.name) === "welcome"
    );
    if (matches.length !== 1) {
      return matches.length
        ? "⚠️ توجد أكثر من قناة ترحيب؛ لم يتم نشر لوحة مكررة."
        : "⚠️ لم يتم العثور على قناة الترحيب؛ لم يتم نشر اللوحة.";
    }
    const channelId = String(matches[0].id);
    const messages = await discordApi("/channels/" + channelId + "/messages?limit=100");
    const exists = messages.some((message: any) =>
      message.author?.bot === true &&
      Array.isArray(message.embeds) &&
      message.embeds.some((embed: any) => embed.footer?.text === "XPRO BOOST • WELCOME PANEL • V1")
    );
    if (exists) return "ℹ️ لوحة الترحيب الاحترافية موجودة بالفعل وتم الحفاظ عليها.";
    const welcomeEmbed = visualCard(
        "✨ WELCOME TO XPRO BOOST",
        "أهلاً بك في مجتمع Xpro BOOST!\n\nابدأ باختيار نوع عضويتك وألعابك من Community Onboarding، ثم استخدم الأزرار للوصول إلى الخدمات والدعم والموقع الرسمي.\n\nاحرص على قراءة القواعد ولا تشارك بيانات الدخول أو رموز التحقق مع أي شخص.",
        0x6d5dfc,
        [
          { name: "🎮 GAME CATALOG", value: "استعرض الألعاب والخدمات والأسعار.", inline: true },
          { name: "🛟 SUPPORT", value: "افتح تذكرة خاصة عند الحاجة للمساعدة.", inline: true },
          { name: "⚙️ MEMBERSHIP", value: "خصص اللغة والألعاب ونوع العضوية.", inline: true },
        ],
      );
    welcomeEmbed.footer = { text: "XPRO BOOST • WELCOME PANEL • V1" };
    await discordApi("/channels/" + channelId + "/messages", "POST", {
      embeds: [welcomeEmbed],
      components: [
        row(button("🎮 الكتالوج", "xpb_catalog", 1), button("❓ المساعدة", "xpb_help")),
        row(button("⚙️ تخصيص العضوية", "xpb_preferences"), linkButton("🌐 الموقع الرسمي", SITE_URL)),
      ],
      allowed_mentions: { parse: [] },
    });
    return "✅ تم نشر لوحة الترحيب الاحترافية في <#" + channelId + ">.";
  } catch (error) {
    console.warn("Welcome panel was not published:", error instanceof Error ? error.name : "unknown");
    return "⚠️ تعذر نشر لوحة الترحيب؛ تحقق من صلاحيات View Channel وSend Messages وRead Message History.";
  }
}

async function runServerSetup(interaction: any) {
  let phase = "إنشاء القنوات والرتب الأساسية";
  try {
    const result = await provisionServer(String(interaction.guild_id));
    phase = "إعداد أسئلة الانضمام وقنوات الأعضاء";
    const onboarding = await provisionMemberOnboarding(String(interaction.guild_id));
    const welcomeStatus = await ensureWelcomeSystemChannel(String(interaction.guild_id));
    const welcomePanelStatus = await ensureWelcomePanel(String(interaction.guild_id));
    const createdItems = [...result.created, ...onboarding.created];
    const existingItems = [...result.existing, ...onboarding.existing];
    const created = createdItems.length ? createdItems.map((item) => "• " + item).join("\n") : "لا توجد عناصر جديدة.";
    const existing = existingItems.length ? existingItems.map((item) => "• " + item).join("\n") : "—";
    const onboardingStatus = onboarding.enabled
      ? "\n\n✅ **تجربة الانضمام الذكية:** تم تفعيل أسئلة نوع العضوية واللغة والألعاب، مع ربط الرتب والقنوات المختارة."
      : "\n\n⚠️ **تجربة الانضمام:** " + String(onboarding.warning ?? "لم يتم تفعيلها.");
    const welcomeChannelStatus = "\n\n**قناة الترحيب:** " + welcomeStatus + "\n" + welcomePanelStatus;
    await editOriginalInteraction(interaction, {
      content: "✅ **اكتمل إعداد سيرفر Xpro BOOST**\n\n**تم إنشاؤه:**\n" + created +
        "\n\n**كان موجوداً بالفعل:**\n" + existing +
        onboardingStatus +
        welcomeChannelStatus +
        "\n\nتم الحفاظ على العناصر الموجودة دون حذفها أو إعادة تسميتها أو تعديل صلاحياتها.",
      components: [],
      allowed_mentions: { parse: [] },
    });
  } catch (error) {
    const apiError = error instanceof DiscordApiError ? error : null;
    const detail = apiError
      ? "Discord HTTP " + apiError.status + (apiError.discordCode ? " / code " + apiError.discordCode : "") +
        " — " + apiError.message + " (" + apiError.method + " " + apiError.path + ")" +
        (apiError.validationDetails ? " — الحقول المرفوضة: " + apiError.validationDetails : "")
      : (error instanceof Error ? error.message.slice(0, 360) : "Unknown error");
    console.error("Discord server setup failed", {
      phase,
      status: apiError?.status ?? null,
      discordCode: apiError?.discordCode ?? null,
      method: apiError?.method ?? null,
      path: apiError?.path ?? null,
      errorName: error instanceof Error ? error.name : "unknown",
      message: detail,
    });
    await editOriginalInteraction(interaction, {
      content: "⚠️ **تعذر إكمال إعداد السيرفر**\n\n**المرحلة:** " + phase +
        "\n**التفاصيل:** " + detail +
        "\n\nالعناصر التي أُنشئت قبل الخطأ لم تُحذف. لم يتم حذف أو إعادة تسمية أي قناة أو رتبة، ولم تُعدّل أسماء أو صلاحيات العناصر الموجودة. أرسل هذه الرسالة لي لتحديد الإصلاح الدقيق.",
      components: [row(button("🔄 إعادة المحاولة", "xpb_setup_confirm", 3), button("🏠 الرئيسية", "xpb_home"))],
      allowed_mentions: { parse: [] },
    });
  }
}

async function runPublishMenu(interaction: any) {
  try {
    const guildId = String(interaction.guild_id ?? "");
    const channelId = String(interaction.channel_id ?? "");
    if (!guildId || !channelId) throw new Error("Guild channel context is missing");
    const [botUser, messages] = await Promise.all([
      discordApi("/users/@me"),
      discordApi("/channels/" + channelId + "/messages?limit=50"),
    ]);
    const existingPanel = messages.find((message: any) =>
      String(message.author?.id ?? "") === String(botUser.id) &&
      (message.components ?? []).some((actionRow: any) =>
        (actionRow.components ?? []).some((component: any) =>
          component.custom_id === "xpb_catalog" || component.custom_id === "xpb_help"
        )
      )
    );
    const message = existingPanel
      ? await discordApi("/channels/" + channelId + "/messages/" + existingPanel.id, "PATCH", await mainMenu())
      : await discordApi("/channels/" + channelId + "/messages", "POST", await mainMenu());
    const messageUrl = "https://discord.com/channels/" + guildId + "/" + channelId + "/" + String(message.id ?? existingPanel.id);
    await editOriginalInteraction(interaction, {
      content: existingPanel ? "♻️ تم تحديث لوحة Xpro BOOST الموجودة بدلاً من نشر نسخة مكررة." : "✅ تم نشر لوحة Xpro BOOST في القناة الحالية.",
      components: [row(linkButton("فتح اللوحة المنشورة", messageUrl))],
      allowed_mentions: { parse: [] },
    });
  } catch (error) {
    const detail = error instanceof DiscordApiError
      ? "Discord HTTP " + error.status + (error.discordCode ? " / code " + error.discordCode : "") + " — " + error.message
      : error instanceof Error ? error.message.slice(0, 240) : "Unknown error";
    console.error("Discord panel publish failed:", detail);
    await editOriginalInteraction(interaction, {
      content: "⚠️ تعذر نشر أو تحديث اللوحة: " + detail,
      components: [row(button("↩️ لوحة الإدارة", "xpb_admin"))],
      allowed_mentions: { parse: [] },
    });
  }
}

function adminMenu() {
  return {
    embeds: [visualCard("🛡️ XPRO BOOST • ADMIN CONTROL", "لوحة تحكم السيرفر. كل إجراء حساس متاح للمشرفين فقط، وتظل التغييرات الحالية محفوظة ما لم تختَر إجراءً جديداً.", 0x202a44, [
      { name: "📊 المراقبة", value: "ملخص السيرفر والقنوات والرتب والتذاكر.", inline: true },
      { name: "🧰 الإعداد", value: "إضافة الهيكل الأساسي دون حذف الموجود.", inline: true },
      { name: "🔐 التحكم", value: "قفل وفتح الكتابة في القناة الحالية.", inline: true },
    ])],
    components: [
      row(button("📊 نظرة عامة", "xpb_admin_overview", 1), button("🔎 فحص السيرفر", "xpb_admin_audit")),
      row(button("🩺 تشخيص البوت", "xpb_admin_health", 1), button("🧭 ترتيب القنوات", "xpb_admin_organize", 3)),
      row(button("🧰 إعداد السيرفر", "xpb_admin_setup"), button("📌 نشر اللوحة", "xpb_admin_publish", 1)),
      row(button("🔒 قفل كتابة @everyone", "xpb_admin_lock", 4), button("🔓 فتح كتابة @everyone", "xpb_admin_unlock", 3)),
      row(button("💬 إدارة القنوات", "xpb_admin_channels"), button("🎭 إدارة الرتب", "xpb_admin_roles")),
      row(button("👥 إدارة الأعضاء", "xpb_admin_moderation", 4), button("🏠 الرئيسية", "xpb_home")),
    ],
    allowed_mentions: { parse: [] },
  };
}
function hasPermission(interaction: any, bit: bigint): boolean {
  const raw = interaction.member?.permissions;
  if (typeof raw !== "string" || !/^\d+$/.test(raw)) return false;
  try {
    const permissions = BigInt(raw);
    return (permissions & 8n) === 8n || (permissions & bit) === bit;
  } catch { return false; }
}
function isSnowflake(value: string): boolean {
  return /^\d{17,20}$/.test(value);
}

function getCommandOption(interaction: any, name: string): any {
  const options = Array.isArray(interaction.data?.options) ? interaction.data.options : [];
  return options.find((option: any) => option?.name === name)?.value;
}
function getCommandUserId(interaction: any, name: string): string {
  const value = getCommandOption(interaction, name);
  if (typeof value === "string" && isSnowflake(value)) return value;
  if (typeof value === "number" && Number.isSafeInteger(value) && isSnowflake(String(value))) return String(value);
  return "";
}

function moderationMenu() {
  return {
    embeds: [visualCard("👥 MEMBER CONTROL", "اختر العضو من القائمة، ثم اختر الإجراء. كل إجراء يحتاج تأكيدًا منفصلًا قبل التنفيذ.", 0xc0392b)],
    components: [
      row(userSelectMenu("xpb_mod_user", "اختر العضو المراد إدارة حالته")),
      row(button("↩️ لوحة الإدارة", "xpb_admin")),
    ],
    allowed_mentions: { parse: [] },
  };
}
function moderationActionsMenu(userId: string) {
  return {
    embeds: [visualCard("⚖️ MEMBER ACTIONS", "تم اختيار العضو. اختر إجراءً للمراجعة، ولن يتم تنفيذه إلا بعد تأكيد إضافي.", 0x8e44ad)],
    components: [
      row(button("⏳ مهلة 10 دقائق", "xpb_mod_timeout10:" + userId, 2), button("🚪 طرد", "xpb_mod_kick:" + userId, 4)),
      row(button("⛔ حظر", "xpb_mod_ban:" + userId, 4), button("إلغاء", "xpb_mod_cancel", 2)),
    ],
    allowed_mentions: { parse: [] },
  };
}
function moderationConfirmMenu(action: string, userId: string) {
  const labels: Record<string, string> = {
    timeout10: "إعطاء مهلة 10 دقائق",
    kick: "طرد العضو من السيرفر",
    ban: "حظر العضو من السيرفر",
  };
  return {
    embeds: [visualCard("⚠️ CONFIRM MODERATION ACTION", "الإجراء المطلوب: **" + labels[action] + "**\nمعرّف العضو: " + userId + "\n\nراجع اختيارك. لن يتم التنفيذ إلا عند الضغط على تأكيد.", 0xc0392b)],
    components: [
      row(button("تأكيد الإجراء", "xpb_mod_execute:" + action + ":" + userId, 4), button("إلغاء", "xpb_mod_cancel", 2)),
    ],
    allowed_mentions: { parse: [] },
  };
}
function channelToolsMenu() {
  return {
    embeds: [visualCard("💬 CHANNEL CONTROL", "إدارة القنوات العامة والخاصة. لن يتم تعديل أو حذف أي قناة موجودة.", 0x34495e)],
    components: [
      row(button("➕ إنشاء قناة عامة", "xpb_admin_channel_create", 1), button("🔐 قناة خاصة للطاقم", "xpb_admin_staff_channel")),
      row(button("🔒 قفل كتابة @everyone", "xpb_admin_lock", 4), button("🔓 فتح كتابة @everyone", "xpb_admin_unlock", 3)),
      row(button("↩️ لوحة الإدارة", "xpb_admin")),
    ],
    allowed_mentions: { parse: [] },
  };
}
function roleToolsMenu() {
  return {
    embeds: [visualCard("🎭 ROLE CONTROL", "إنشاء رتب منظمة بصلاحيات محدودة. تعيين الرتب للأعضاء يظل يدويًا من مدير السيرفر.", 0x9b59b6)],
    components: [
      row(button("➕ إنشاء رتبة Xpro Community", "xpb_admin_role_create", 1)),
      row(button("👤 تعيين رتبة Xpro Community", "xpb_admin_assign_community", 2)),
      row(button("↩️ لوحة الإدارة", "xpb_admin")),
    ],
    allowed_mentions: { parse: [] },
  };
}
async function runCreatePublicChannel(interaction: any) {
  try {
    const guildId = String(interaction.guild_id ?? "");
    const [channels, roles] = await Promise.all([
      discordApi("/guilds/" + guildId + "/channels"),
      discordApi("/guilds/" + guildId + "/roles"),
    ]);
    const everyoneRole = roles.find((role: any) => String(role.id) === guildId);
    const result = await ensureChannel(guildId, channels, {
      name: "community-chat-دردشة-المجتمع", type: 0, topic: "قناة المجتمع الرسمية في Xpro BOOST.",
      publicForEveryone: true, everyonePermissions: everyoneRole?.permissions,
      permission_overwrites: [{ id: guildId, type: 0, allow: STAFF_CHANNEL_PERMISSIONS, deny: "0" }],
    });
    await editOriginalInteraction(interaction, {
      content: result.created ? "✅ تم إنشاء قناة #" + result.name : "ℹ️ القناة #" + result.name + " موجودة بالفعل.",
      components: [row(button("↩️ إدارة القنوات", "xpb_admin_channels"), button("🏠 الرئيسية", "xpb_home"))],
      allowed_mentions: { parse: [] },
    });
  } catch (error) {
    const detail = error instanceof DiscordApiError
      ? "Discord HTTP " + error.status + (error.discordCode ? " / code " + error.discordCode : "") + " — " + error.message
      : error instanceof Error ? error.message.slice(0, 240) : "Unknown error";
    await editOriginalInteraction(interaction, {
      content: "⚠️ تعذر إنشاء القناة أو إعادة استخدامها: " + detail,
      components: [row(button("↩️ إدارة القنوات", "xpb_admin_channels"))],
      allowed_mentions: { parse: [] },
    });
  }
}

async function runCreatePrivateStaffChannel(interaction: any) {
  try {
    const guildId = String(interaction.guild_id ?? "");
    const [roles, channels] = await Promise.all([
      discordApi("/guilds/" + guildId + "/roles"),
      discordApi("/guilds/" + guildId + "/channels"),
    ]);
    const staff = await ensureRole(guildId, roles, "Xpro Staff | الإدارة", 3447003);
    const categoryResult = await ensureCategory(guildId, channels, {
      name: "Staff Area | الإدارة",
      permission_overwrites: [
        { id: guildId, type: 0, allow: "0", deny: VIEW_CHANNEL },
        { id: staff.id, type: 0, allow: STAFF_CHANNEL_PERMISSIONS, deny: "0" },
      ],
      isSafe: (channel) => staffCategoryIsSafe(channel, guildId, staff.id),
    });
    const category = categoryResult.channel;
    const result = await ensureChannel(guildId, channels, {
      name: "staff-room", type: 0, parent_id: String(category.id), privateForRoleId: staff.id,
      permission_overwrites: [
        { id: guildId, type: 0, allow: "0", deny: VIEW_CHANNEL },
        { id: staff.id, type: 0, allow: STAFF_CHANNEL_PERMISSIONS, deny: "0" },
      ],
    });
    await editOriginalInteraction(interaction, {
      content: result.created ? "🔐 تم إنشاء القناة الخاصة #" + result.name + ". امنح رتبة Xpro Staff | الإدارة للأشخاص المصرح لهم فقط." : "ℹ️ القناة الخاصة #" + result.name + " موجودة بالفعل.",
      components: [row(button("↩️ إدارة القنوات", "xpb_admin_channels"), button("🏠 الرئيسية", "xpb_home"))],
      allowed_mentions: { parse: [] },
    });
  } catch (error) {
    const detail = error instanceof DiscordApiError
      ? "Discord HTTP " + error.status + (error.discordCode ? " / code " + error.discordCode : "") + " — " + error.message
      : error instanceof Error ? error.message.slice(0, 240) : "Unknown error";
    await editOriginalInteraction(interaction, {
      content: "⚠️ تعذر إنشاء/إعادة استخدام القناة الخاصة: " + detail,
      components: [row(button("↩️ إدارة القنوات", "xpb_admin_channels"))],
      allowed_mentions: { parse: [] },
    });
  }
}

async function runRoleMembershipAction(interaction: any, action: "assign" | "remove", roleId: string, userId: string) {
  try {
    const guildId = String(interaction.guild_id ?? "");
    if (!guildId || !isSnowflake(roleId) || !isSnowflake(userId)) throw new Error("Invalid role or user");
    if (!hasPermission(interaction, 268435456n)) throw new Error("Missing Manage Roles");
    const member = await discordApi("/guilds/" + guildId + "/members/" + userId);
    const roles = Array.isArray(member.roles) ? member.roles.map(String) : [];
    const hasRole = roles.includes(roleId);
    if (action === "assign" && !hasRole) roles.push(roleId);
    if (action === "remove" && hasRole) {
      const index = roles.indexOf(roleId);
      if (index >= 0) roles.splice(index, 1);
    }
    if ((action === "assign" && hasRole) || (action === "remove" && !hasRole)) {
      await editOriginalInteraction(interaction, {
        content: action === "assign" ? "ℹ️ العضو لديه هذه الرتبة بالفعل." : "ℹ️ العضو لا يحمل هذه الرتبة.",
        components: [row(button("↩️ إدارة الرتب", "xpb_admin_roles"), button("🏠 الرئيسية", "xpb_home"))],
        allowed_mentions: { parse: [] },
      });
      return;
    }
    await discordApi("/guilds/" + guildId + "/members/" + userId, "PATCH", { roles });
    await editOriginalInteraction(interaction, {
      embeds: [visualCard("✅ ROLE UPDATED", action === "assign" ? "تم تعيين الرتبة للعضو." : "تمت إزالة الرتبة من العضو.", 0x27ae60)],
      components: [row(button("↩️ إدارة الرتب", "xpb_admin_roles"), button("🏠 الرئيسية", "xpb_home"))],
      allowed_mentions: { parse: [] },
    });
  } catch {
    await editOriginalInteraction(interaction, {
      content: "⚠️ تعذر تعديل رتبة العضو. تأكد من صلاحية Manage Roles وأن رتبة البوت أعلى من الرتبة المستهدفة.",
      components: [row(button("↩️ إدارة الرتب", "xpb_admin_roles"))],
      allowed_mentions: { parse: [] },
    });
  }
}
async function runVipRoleAction(interaction: any, action: "assign" | "remove", userId: string) {
  try {
    const guildId = String(interaction.guild_id ?? "");
    if (!isSnowflake(guildId) || !isSnowflake(userId)) throw new Error("Invalid guild or member ID");
    if (!hasPermission(interaction, 268435456n)) throw new Error("Missing Manage Roles");
    const roles = await discordApi("/guilds/" + guildId + "/roles");
    const matches = roles.filter((role: any) => {
      const normalized = normalizeDiscordRoleName(role.name);
      return normalized === "vip" || normalized === "xprovip";
    });
    if (matches.length !== 1) {
      throw new Error(matches.length ? "Multiple VIP roles found; resolve the role conflict first." : "No VIP role found. Create one named VIP or Xpro VIP first.");
    }
    const role = matches[0];
    const permissions = BigInt(String(role.permissions ?? "0"));
    if (role.managed || (permissions & (8n | 16n | 32n | 4n | 268435456n | 536870912n)) !== 0n) {
      throw new Error("The VIP role is managed or has elevated permissions; refusing to change membership.");
    }
    await runRoleMembershipAction(interaction, action, String(role.id), userId);
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Unknown error";
    await editOriginalInteraction(interaction, {
      content: "⚠️ تعذر تنفيذ أمر VIP بأمان: " + detail,
      components: [row(button("↩️ لوحة الإدارة", "xpb_admin"))],
      allowed_mentions: { parse: [] },
    });
  }
}

async function runUnbanMember(interaction: any, userId: string) {
  try {
    const guildId = String(interaction.guild_id ?? "");
    if (!isSnowflake(guildId) || !isSnowflake(userId)) throw new Error("Invalid guild or user ID");
    if (!hasPermission(interaction, 4n)) throw new Error("Missing Ban Members");
    await discordApi("/guilds/" + guildId + "/bans/" + userId, "DELETE");
    await editOriginalInteraction(interaction, {
      embeds: [visualCard("✅ UNBAN COMPLETE", "تم رفع الحظر عن المستخدم بنجاح. يمكنه الآن محاولة الانضمام إلى السيرفر مجدداً.", 0x27ae60, [
        { name: "Discord User ID", value: userId },
      ])],
      allowed_mentions: { parse: [] },
    });
  } catch (error) {
    const detail = error instanceof DiscordApiError
      ? "Discord HTTP " + error.status + " — " + error.message
      : error instanceof Error ? error.message : "Unknown error";
    await editOriginalInteraction(interaction, {
      content: "⚠️ تعذر رفع الحظر: " + detail,
      allowed_mentions: { parse: [] },
    });
  }
}

async function runAnnouncement(interaction: any, messageText: string) {
  try {
    const guildId = String(interaction.guild_id ?? "");
    if (!isSnowflake(guildId) || !(await hasXproAdminPermission(interaction, "broadcast"))) {
      throw new Error("Missing central broadcast permission");
    }
    const message = String(messageText ?? "").replace(/\r/g, "").trim().slice(0, 1800);
    if (message.length < 3) throw new Error("Announcement text is too short");
    const channels = await discordApi("/guilds/" + guildId + "/channels");
    const candidates = channels.filter((channel: any) =>
      Number(channel.type) === 0 && normalizeDiscordResourceName(channel.name) === "staffupdates"
    );
    const target = candidates.length === 1 ? candidates[0] : null;
    if (!target) throw new Error(candidates.length ? "More than one staff updates channel found; resolve the channel choice." : "No private staff-updates channel found. Run /setup first.");
    const posted = await discordApi("/channels/" + String(target.id) + "/messages", "POST", {
      embeds: [visualCard("📢 XPRO BOOST • إعلان رسمي", message, 0x6d5dfc)],
      allowed_mentions: { parse: [] },
    });
    await editOriginalInteraction(interaction, {
      content: "✅ تم نشر الإعلان في <#" + String(target.id) + ">.",
      components: [row(linkButton("فتح الإعلان", "https://discord.com/channels/" + guildId + "/" + String(target.id) + "/" + String(posted.id)))],
      allowed_mentions: { parse: [] },
    });
  } catch (error) {
    const detail = error instanceof DiscordApiError
      ? "Discord HTTP " + error.status + " — " + error.message
      : error instanceof Error ? error.message : "Unknown error";
    await editOriginalInteraction(interaction, {
      content: "⚠️ تعذر نشر الإعلان: " + detail,
      allowed_mentions: { parse: [] },
    });
  }
}

async function runCreateCommunityRole(interaction: any) {
  try {
    const guildId = String(interaction.guild_id ?? "");
    const roles = await discordApi("/guilds/" + guildId + "/roles");
    const result = await ensureRole(guildId, roles, "Xpro Community", 5793266);
    await editOriginalInteraction(interaction, {
      content: result.created ? "✅ تم إنشاء رتبة " + result.name + " بصلاحيات إدارية صفرية. عيّنها يدويًا للأعضاء المناسبين." : "ℹ️ الرتبة " + result.name + " موجودة بالفعل بصلاحيات آمنة.",
      components: [row(button("↩️ إدارة الرتب", "xpb_admin_roles"), button("🏠 الرئيسية", "xpb_home"))],
      allowed_mentions: { parse: [] },
    });
  } catch (error) {
    const detail = error instanceof DiscordApiError
      ? "Discord HTTP " + error.status + (error.discordCode ? " / code " + error.discordCode : "") + " — " + error.message
      : error instanceof Error ? error.message.slice(0, 240) : "Unknown error";
    await editOriginalInteraction(interaction, {
      content: "⚠️ تعذر إنشاء/إعادة استخدام الرتبة: " + detail,
      components: [row(button("↩️ إدارة الرتب", "xpb_admin_roles"))],
      allowed_mentions: { parse: [] },
    });
  }
}

async function runBotHealthCheck(interaction: any) {
  try {
    const guildId = String(interaction.guild_id ?? "");
    if (!isSnowflake(guildId)) throw new Error("Guild context is missing");
    const [guild, botUser, roles, channels] = await Promise.all([
      discordApi("/guilds/" + guildId),
      discordApi("/users/@me"),
      discordApi("/guilds/" + guildId + "/roles"),
      discordApi("/guilds/" + guildId + "/channels"),
    ]);
    const member = await discordApi("/guilds/" + guildId + "/members/" + String(botUser.id));
    const memberRoleIds = new Set((Array.isArray(member.roles) ? member.roles : []).map(String));
    const botRoles = roles.filter((role: any) => memberRoleIds.has(String(role.id)));
    // Discord excludes @everyone from member.roles; its permissions are inherited by every member.
    const everyoneRole = roles.find((role: any) => String(role.id) === guildId);
    const effectiveRoles = everyoneRole && !botRoles.some((role: any) => String(role.id) === guildId)
      ? [...botRoles, everyoneRole]
      : botRoles;
    const rawPermissionBits = effectiveRoles.reduce(
      (value: bigint, role: any) => value | BigInt(String(role.permissions ?? "0")),
      0n,
    );
    // Administrator (and guild ownership) bypasses the individual permission checks.
    const hasAdministrator = (rawPermissionBits & 8n) !== 0n;
    const permissionBits = String(guild.owner_id ?? "") === String(botUser.id) || hasAdministrator
      ? (1n << 53n) - 1n
      : rawPermissionBits;
    const checks = [
      { bit: 1024n, label: "View Channels" },
      { bit: 2048n, label: "Send Messages" },
      { bit: 16n, label: "Manage Channels" },
      { bit: 268435456n, label: "Manage Roles" },
      { bit: 32n, label: "Manage Server / Onboarding" },
      { bit: 1099511627776n, label: "Moderate Members" },
    ];
    const present = checks.filter((item) => (permissionBits & item.bit) !== 0n).map((item) => item.label);
    const missing = checks.filter((item) => (permissionBits & item.bit) === 0n).map((item) => item.label);
    const topRole = botRoles.sort((a: any, b: any) => Number(b.position ?? 0) - Number(a.position ?? 0))[0];
    const targetRoles = roles.filter((role: any) =>
      ["Xpro Staff | الإدارة", "Xpro Support | الدعم", "Xpro Community"].includes(String(role.name))
    );
    const hierarchyWarnings = targetRoles.filter((role: any) =>
      topRole && Number(role.position ?? 0) >= Number(topRole.position ?? 0)
    ).map((role: any) => role.name);
    const duplicateGroups = [...new Set<number>(channels.map((channel: any) => Number(channel.type)))]
      .flatMap((type) => groupLogicalDiscordResources(channels, type));
    const duplicateRoleGroups = new Map<string, any[]>();
    for (const role of roles) {
      if (String(role.id) === guildId) continue;
      const key = normalizeDiscordRoleName(role.name);
      if (!key) continue;
      const group = duplicateRoleGroups.get(key) ?? [];
      group.push(role);
      duplicateRoleGroups.set(key, group);
    }
    const roleDuplicates = [...duplicateRoleGroups.values()].filter((group) => group.length > 1);

    let commandStatus = "تعذر قراءة قائمة الأوامر";
    const applicationId = Deno.env.get("DISCORD_APPLICATION_ID") ?? "";
    const botToken = Deno.env.get("DISCORD_BOT_TOKEN") ?? "";
    if (applicationId && botToken) {
      const headers = { Authorization: "Bot " + botToken };
      const [globalResponse, guildResponse] = await Promise.all([
        fetch(DISCORD_API + "/applications/" + applicationId + "/commands", { headers }),
        fetch(DISCORD_API + "/applications/" + applicationId + "/guilds/" + guildId + "/commands", { headers }),
      ]);
      if (globalResponse.ok && guildResponse.ok) {
        const [globalCommands, guildCommands] = await Promise.all([
          globalResponse.json() as Promise<Record<string, unknown>[]>,
          guildResponse.json() as Promise<Record<string, unknown>[]>,
        ]);
        const commandNames = [...new Set([...globalCommands, ...guildCommands]
          .filter((command) => Number(command.type ?? 1) === 1)
          .map((command) => String(command.name ?? "").trim().toLowerCase())
          .filter(Boolean))].sort();
        // Keep this inventory aligned with the slash-command switch below.
        // Moderator commands were previously reported as "without handler" even
        // though each one has a live dispatch case.
        const handled = new Set([
          "help", "catalog", "catalog-الكتالوج", "menu", "preferences", "workspace",
          "setup", "audit", "publish", "support", "ticket", "health", "organize",
          "admin", "stats", "vip", "unban", "announce", "search", "referral", "link", "orders",
        ]);
        const unhandled = commandNames.filter((name) => !handled.has(name));
        const expected = [
          "help", "catalog", "menu", "preferences", "workspace", "setup", "audit",
          "publish", "support", "health", "organize", "admin", "stats", "vip",
          "unban", "announce", "search", "referral", "link", "orders",
        ];
        const absent = expected.filter((name) => !commandNames.includes(name));
        commandStatus = [
          "مسجلة: " + commandNames.length,
          unhandled.length ? "بلا handler: " + unhandled.map((name) => "/" + name).join(", ") : "كل الأوامر المسجلة لها مسار معروف",
          absent.length ? "ناقصة: " + absent.map((name) => "/" + name).join(", ") : "الأوامر الأساسية موجودة",
        ].join("\n");
      } else {
        commandStatus = "تعذر قراءة الأوامر من Discord (HTTP " + globalResponse.status + "/" + guildResponse.status + ")";
      }
    } else {
      commandStatus = "يلزم ضبط Application ID وBot Token لمراجعة التسجيل";
    }
    const fields = [
      { name: "🤖 Bot", value: cleanText(botUser.username ?? botUser.global_name ?? botUser.id, 80), inline: true },
      { name: "🛡️ Server", value: cleanText(guild.name, 80), inline: true },
      { name: "📊 Resources", value: channels.length + " channels • " + roles.length + " roles", inline: true },
      { name: "✅ Available permissions", value: present.length ? present.join(", ") : "None", inline: false },
      { name: "⚠️ Missing permissions", value: missing.length ? missing.join(", ") : "None", inline: false },
      { name: "↕️ Role hierarchy", value: hierarchyWarnings.length ? "Move bot role above: " + hierarchyWarnings.join(", ") : "No hierarchy conflict detected.", inline: false },
      { name: "♻️ Duplicate candidates", value: duplicateGroups.length + " channel groups • " + roleDuplicates.length + " role groups", inline: false },
      { name: "⌨️ Slash commands", value: commandStatus.slice(0, 1000), inline: false },
      { name: "🔐 Configuration", value: [
        "Application ID: " + (Boolean(applicationId) ? "set" : "missing"),
        "Public Key: " + (Boolean(Deno.env.get("DISCORD_PUBLIC_KEY")) ? "set" : "missing"),
        "Bot Token: " + (Boolean(botToken) ? "set" : "missing"),
      ].join(" • "), inline: false },
    ];
    await editOriginalInteraction(interaction, {
      embeds: [visualCard("🩺 XPRO BOOST • BOT HEALTH", "تشخيص مباشر من Discord API. لا يعرض أي أسرار ولا يغيّر صلاحيات أو قنوات.", missing.length || hierarchyWarnings.length || duplicateGroups.length || roleDuplicates.length ? 0xe67e22 : 0x27ae60, fields)],
      components: [row(button("🔄 إعادة الفحص", "xpb_admin_health", 1), button("🔎 مراجعة التكرارات", "xpb_admin_audit")), row(button("↩️ لوحة الإدارة", "xpb_admin"), button("🏠 الرئيسية", "xpb_home"))],
      allowed_mentions: { parse: [] },
    });
  } catch (error) {
    const detail = error instanceof DiscordApiError
      ? "Discord HTTP " + error.status + (error.discordCode ? " / code " + error.discordCode : "") + " — " + error.message
      : error instanceof Error ? error.message.slice(0, 240) : "Unknown error";
    await editOriginalInteraction(interaction, {
      content: "⚠️ فشل فحص حالة البوت: " + detail,
      components: [row(button("↩️ لوحة الإدارة", "xpb_admin"))],
      allowed_mentions: { parse: [] },
    });
  }
}

async function runAdminOverview(interaction: any) {
  try {
    const guildId = String(interaction.guild_id ?? "");
    if (!isSnowflake(guildId)) throw new Error("Guild context is missing");
    const [guild, channels, roles] = await Promise.all([
      discordApi("/guilds/" + guildId + "?with_counts=true"),
      discordApi("/guilds/" + guildId + "/channels"),
      discordApi("/guilds/" + guildId + "/roles"),
    ]);
    const openTickets = channels.filter((channel: any) => String(channel.topic ?? "").startsWith("xproboost-ticket:")).length;
    const closedTickets = channels.filter((channel: any) => String(channel.topic ?? "").startsWith("xproboost-ticket-closed:")).length;
    const priorityTickets = channels.filter((channel: any) => /^xproboost-ticket:[0-9]{17,20}(?::[0-9]+)?:priority$/.test(String(channel.topic ?? ""))).length;
    const countType = (type: number) => channels.filter((channel: any) => Number(channel.type) === type).length;
    const textChannels = countType(0);
    const voiceChannels = countType(2) + countType(13);
    const categories = countType(4);
    const announcementChannels = countType(5);
    const forumChannels = countType(15);
    const activeChannels = textChannels + voiceChannels + announcementChannels + forumChannels;
    await editOriginalInteraction(interaction, {
      embeds: [visualCard("📊 SERVER OVERVIEW", "ملخص مباشر للسيرفر من Discord API • يتم تحديث الأرقام عند الضغط على تحديث.", 0x2980b9, [
        { name: "👥 الأعضاء التقريبي", value: String(guild.approximate_member_count ?? "غير متاح"), inline: true },
        { name: "🧩 القنوات النشطة", value: String(activeChannels), inline: true },
        { name: "🎭 الرتب", value: String(Math.max(0, roles.length - 1)), inline: true },
        { name: "💬 نصية", value: String(textChannels), inline: true },
        { name: "🔊 صوتية / Stage", value: String(voiceChannels), inline: true },
        { name: "📁 الفئات", value: String(categories), inline: true },
        { name: "📢 إعلانات", value: String(announcementChannels), inline: true },
        { name: "💡 منتديات", value: String(forumChannels), inline: true },
        { name: "🎫 التذاكر المفتوحة", value: String(openTickets), inline: true },
        { name: "⭐ تذاكر الأولوية", value: String(priorityTickets), inline: true },
        { name: "🔒 التذاكر المغلقة", value: String(closedTickets), inline: true },
        { name: "🛡️ السيرفر", value: cleanText(guild.name, 100), inline: true },
      ])],
      components: [
        row(button("🔄 تحديث", "xpb_admin_overview", 1), button("🔎 فحص السيرفر", "xpb_admin_audit")),
        row(button("🩺 تشخيص البوت", "xpb_admin_health"), button("💬 أدوات القنوات", "xpb_admin_channels")),
        row(button("🎭 الرتب", "xpb_admin_roles"), button("👥 إدارة الأعضاء", "xpb_admin_moderation")),
        row(button("↩️ لوحة الإدارة", "xpb_admin"), button("🏠 الرئيسية", "xpb_home")),
      ],
      allowed_mentions: { parse: [] },
    });
  } catch (error) {
    const detail = error instanceof DiscordApiError
      ? "Discord HTTP " + error.status + (error.discordCode ? " / code " + error.discordCode : "")
      : "تعذر الوصول إلى بيانات السيرفر";
    await editOriginalInteraction(interaction, {
      content: "⚠️ " + detail + ". تحقق من صلاحية View Channels للبوت.",
      components: [row(button("🔄 إعادة المحاولة", "xpb_admin_overview", 1), button("↩️ لوحة الإدارة", "xpb_admin"))],
      allowed_mentions: { parse: [] },
    });
  }
}
async function runChannelPermissionAction(interaction: any, lock: boolean) {
  try {
    const guildId = String(interaction.guild_id ?? "");
    const channelId = String(interaction.channel_id ?? "");
    if (!guildId || !channelId) throw new Error("Guild/channel context missing");
    const channel = await discordApi("/channels/" + channelId);
    if (String(channel.guild_id ?? "") !== guildId) throw new Error("Channel does not belong to the interaction server");
    const current = (Array.isArray(channel.permission_overwrites) ? channel.permission_overwrites : [])
      .find((overwrite: any) => String(overwrite.id) === guildId && Number(overwrite.type) === 0);
    const allow = BigInt(String(current?.allow ?? "0"));
    const deny = BigInt(String(current?.deny ?? "0"));
    const bit = BigInt(SEND_MESSAGES);
    if (lock && (deny & bit) !== bit) {
      await discordApi("/channels/" + channelId + "/permissions/" + guildId, "PUT", {
        type: 0, allow: String(allow), deny: String(deny | bit),
      });
    } else if (!lock && (deny & bit) === bit) {
      await discordApi("/channels/" + channelId + "/permissions/" + guildId, "PUT", {
        type: 0, allow: String(allow), deny: String(deny & ~bit),
      });
    }
    await editOriginalInteraction(interaction, {
      embeds: [visualCard(lock ? "🔒 CHANNEL LOCKED" : "🔓 CHANNEL UNLOCKED",
        lock ? "تم منع @everyone من إرسال الرسائل في هذه القناة. الرتب التي لديها سماح صريح قد تظل قادرة على الكتابة." : "تم رفع منع الإرسال عن @everyone في هذه القناة مع الحفاظ على بقية صلاحيات الرتب.",
        lock ? 0xe74c3c : 0x27ae60)],
      components: [row(button("↩️ لوحة الإدارة", "xpb_admin", 1), button("🏠 الرئيسية", "xpb_home"))],
      allowed_mentions: { parse: [] },
    });
  } catch {
    await editOriginalInteraction(interaction, {
      content: "⚠️ تعذر تعديل صلاحيات القناة. يلزم Manage Channels للبوت، وأن تكون رتبة البوت قادرة على إدارة القناة.",
      components: [row(button("↩️ لوحة الإدارة", "xpb_admin", 1))],
      allowed_mentions: { parse: [] },
    });
  }
}
async function runModerationAction(interaction: any, action: string, userId: string) {
  try {
    const guildId = String(interaction.guild_id ?? "");
    const actorId = String(interaction.member?.user?.id ?? interaction.user?.id ?? "");
    if (!guildId || !isSnowflake(userId) || userId === actorId) throw new Error("Invalid moderation target");
    const requiredPermission = action === "timeout10" ? 1099511627776n : action === "kick" ? 2n : 4n;
    if (!hasPermission(interaction, requiredPermission)) throw new Error("Missing moderation permission");
    const guild = await discordApi("/guilds/" + guildId);
    if (String(guild.owner_id) === userId) throw new Error("Cannot moderate server owner");
    if (action === "timeout10") {
      const until = new Date(Date.now() + 10 * 60 * 1000).toISOString();
      await discordApi("/guilds/" + guildId + "/members/" + userId, "PATCH", { communication_disabled_until: until });
    } else if (action === "kick") {
      await discordApi("/guilds/" + guildId + "/members/" + userId, "DELETE");
    } else if (action === "ban") {
      await discordApi("/guilds/" + guildId + "/bans/" + userId, "PUT", { delete_message_seconds: 0 });
    } else throw new Error("Unsupported moderation action");
    const labels: Record<string, string> = { timeout10: "تم إعطاء العضو مهلة 10 دقائق.", kick: "تم طرد العضو من السيرفر.", ban: "تم حظر العضو من السيرفر." };
    await editOriginalInteraction(interaction, {
      embeds: [visualCard("✅ MODERATION COMPLETE", labels[action], 0x27ae60)],
      components: [row(button("↩️ لوحة إدارة الأعضاء", "xpb_admin_moderation"), button("🏠 الرئيسية", "xpb_home"))],
      allowed_mentions: { parse: [] },
    });
  } catch {
    await editOriginalInteraction(interaction, {
      content: "⚠️ تعذر تنفيذ الإجراء. تحقق من صلاحيات Moderate Members أو Kick Members أو Ban Members، ومن ترتيب رتب البوت، وأن العضو ليس مالك السيرفر.",
      components: [row(button("↩️ إدارة الأعضاء", "xpb_admin_moderation"), button("🏠 الرئيسية", "xpb_home"))],
      allowed_mentions: { parse: [] },
    });
  }
}
async function runCreateSupportTicket(interaction: any) {
  try {
    const guildId = String(interaction.guild_id ?? "");
    const userId = String(interaction.member?.user?.id ?? interaction.user?.id ?? "");
    if (!guildId || !userId) throw new Error("Ticket must be opened inside a server");
    const [channels, roles, botUser] = await Promise.all([
      discordApi("/guilds/" + guildId + "/channels"),
      discordApi("/guilds/" + guildId + "/roles"),
      discordApi("/users/@me"),
    ]);
    const ownedOpenTickets = channels.filter((channel: any) => channel.type === 0 &&
      String(channel.topic ?? "").match(/^xproboost-ticket:([0-9]{17,20})(?::[0-9]+)?(?::priority)?$/)?.[1] === userId);
    if (ownedOpenTickets.length > 1) {
      await editOriginalInteraction(interaction, {
        content: "⚠️ يوجد أكثر من تذكرة مفتوحة مرتبطة بحسابك. لن أنشئ تذكرة أخرى؛ تواصل مع فريق الدعم لمراجعة IDs: " +
          ownedOpenTickets.map((item: any) => String(item.id)).join(", "),
        components: [row(button("🏠 القائمة الرئيسية", "xpb_home"))],
        allowed_mentions: { parse: [] },
      });
      return;
    }
    const existing = ownedOpenTickets[0];
    if (existing) {
      const recentMessages = await discordApi("/channels/" + existing.id + "/messages?limit=25");
      const hasCloseControl = recentMessages.some((message: any) =>
        (message.components ?? []).some((actionRow: any) =>
          (actionRow.components ?? []).some((component: any) => component.custom_id === "xpb_ticket_close")
        )
      );
      const hasPriorityControl = recentMessages.some((message: any) =>
        (message.components ?? []).some((actionRow: any) =>
          (actionRow.components ?? []).some((component: any) => component.custom_id === "xpb_ticket_priority")
        )
      );
      if (!hasCloseControl) {
        await discordApi("/channels/" + existing.id + "/messages", "POST", {
          embeds: [visualCard("🎫 SUPPORT TICKET CONTROLS", "يمكنك متابعة المحادثة هنا، وعند الانتهاء أغلق التذكرة من الزر. سيظل سجل المحادثة محفوظاً.", 0x16a085)],
          components: [row(button("🔒 إغلاق التذكرة", "xpb_ticket_close", 4))],
          allowed_mentions: { parse: [] },
        });
      }
      if (!hasPriorityControl) {
        try {
          await discordApi("/channels/" + existing.id + "/messages", "POST", {
            embeds: [visualCard("🛠️ STAFF CONTROLS", "أدوات فريق الدعم فقط: تمييز التذكرة ذات الأولوية. لا يتم تغيير حالة الطلب أو الدفع من هنا.", 0x5865f2)],
            components: [row(button("⭐ تبديل الأولوية (للدعم)", "xpb_ticket_priority", 2))],
            allowed_mentions: { parse: [] },
          });
        } catch {
          // Ticket access and the existing close control remain available if this optional staff panel cannot be posted.
        }
      }
      const url = "https://discord.com/channels/" + guildId + "/" + existing.id;
      await editOriginalInteraction(interaction, {
        content: "🎫 لديك تذكرة مفتوحة بالفعل: <#" + existing.id + ">",
        components: [row(linkButton("فتح التذكرة", url))],
        allowed_mentions: { parse: [] },
      });
      return;
    }
    // These exact staff roles are trusted ticket responders. Grant access through
    // channel overwrites even when they already have unrelated server permissions.
    const supportRoles = roles.filter((role: any) =>
      role.name === "Xpro Support | الدعم" || role.name === "Xpro Staff | الإدارة"
    );
    const overwrites: Array<Record<string, unknown>> = [
      { id: guildId, type: 0, allow: "0", deny: VIEW_CHANNEL },
      { id: userId, type: 1, allow: STAFF_CHANNEL_PERMISSIONS, deny: "0" },
      { id: String(botUser.id), type: 1, allow: STAFF_CHANNEL_PERMISSIONS, deny: "0" },
      ...supportRoles.map((role: any) => ({
        id: String(role.id),
        type: 0,
        allow: STAFF_CHANNEL_PERMISSIONS,
        deny: "0",
      })),
    ];
    const username = cleanText(interaction.member?.user?.username ?? "member", 24).toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "") || "member";
    const ticket = await discordApi("/guilds/" + guildId + "/channels", "POST", {
      name: "ticket-" + username,
      type: 0,
      topic: "xproboost-ticket:" + userId,
      permission_overwrites: overwrites,
    });
    await discordApi("/channels/" + ticket.id + "/messages", "POST", {
      embeds: [visualCard("🎫 SUPPORT TICKET", "أهلاً بك! اكتب تفاصيل المشكلة هنا، وسيقوم فريق الدعم بالرد عليك. لا تشارك كلمات المرور أو رموز التحقق.\n\nعند انتهاء طلبك، استخدم زر إغلاق التذكرة. سيظل سجل المحادثة محفوظاً.", 0x16a085)],
      components: [row(button("🔒 إغلاق التذكرة", "xpb_ticket_close", 4))],
      allowed_mentions: { parse: [] },
    });
    try {
      await discordApi("/channels/" + ticket.id + "/messages", "POST", {
        embeds: [visualCard("🛠️ STAFF CONTROLS", "أدوات فريق الدعم فقط: تمييز التذكرة ذات الأولوية. لا يتم تغيير حالة الطلب أو الدفع من هنا.", 0x5865f2)],
        components: [row(button("⭐ تبديل الأولوية (للدعم)", "xpb_ticket_priority", 2))],
        allowed_mentions: { parse: [] },
      });
    } catch {
      // The member's ticket is already created; staff can still use the channel's existing controls.
    }
    const url = "https://discord.com/channels/" + guildId + "/" + ticket.id;
    await editOriginalInteraction(interaction, {
      content: "✅ تم فتح تذكرة دعم خاصة بك.",
      components: [row(linkButton("فتح تذكرة الدعم", url))],
      allowed_mentions: { parse: [] },
    });
  } catch {
    await editOriginalInteraction(interaction, {
      content: "⚠️ لم أتمكن من فتح التذكرة. تأكد من صلاحيات Manage Channels وView Channels وSend Messages وRead Message History للبوت.",
      components: [],
      allowed_mentions: { parse: [] },
    });
  }
}

async function getTicketAccess(interaction: any) {
  const guildId = String(interaction.guild_id ?? "");
  const channelId = String(interaction.channel_id ?? "");
  const userId = String(interaction.member?.user?.id ?? interaction.user?.id ?? "");
  if (!isSnowflake(guildId) || !isSnowflake(channelId) || !isSnowflake(userId)) throw new Error("Ticket context is invalid");
  const [channel, roles] = await Promise.all([
    discordApi("/channels/" + channelId),
    discordApi("/guilds/" + guildId + "/roles"),
  ]);
  if (String(channel.guild_id ?? "") !== guildId) throw new Error("Ticket channel does not belong to the interaction server");
  const topic = String(channel.topic ?? "");
  const match = topic.match(/^xproboost-ticket(-closed)?:([0-9]{17,20})(?::([0-9]+))?(?::(priority))?$/);
  if (!match) throw new Error("This channel is not an Xpro BOOST support ticket");
  const ownerId = match[2];
  const memberRoleIds = Array.isArray(interaction.member?.roles) ? interaction.member.roles.map(String) : [];
  const isSupport = hasPermission(interaction, 16n) || hasPermission(interaction, 8192n) ||
    roles.some((role: any) => memberRoleIds.includes(String(role.id)) &&
      (role.name === "Xpro Support | الدعم" || role.name === "Xpro Staff | الإدارة"));
  return { guildId, channelId, userId, channel, ownerId, isSupport, isOwner: userId === ownerId, isClosed: match[1] === "-closed", isPriority: match[4] === "priority" };
}
async function runToggleTicketPriority(interaction: any) {
  try {
    const access = await getTicketAccess(interaction);
    if (!access.isSupport) throw new Error("Support staff only");
    if (access.isClosed) throw new Error("Closed tickets cannot be reprioritized");
    const topic = "xproboost-ticket:" + access.ownerId + ":0" + (access.isPriority ? "" : ":priority");
    await discordApi("/channels/" + access.channelId, "PATCH", { topic });
    await editOriginalInteraction(interaction, {
      embeds: [visualCard(access.isPriority ? "☆ PRIORITY REMOVED" : "⭐ HIGH PRIORITY",
        access.isPriority ? "تم إلغاء تمييز الأولوية. لم يتم تعديل الطلب أو الدفع." : "تم تمييز التذكرة كأولوية لفريق الدعم. لم يتم تعديل الطلب أو الدفع.",
        access.isPriority ? 0x95a5a6 : 0xf1c40f)],
      components: [row(button("⭐ تبديل الأولوية", "xpb_ticket_priority", 2), button("🔒 إغلاق التذكرة", "xpb_ticket_close", 4))],
      allowed_mentions: { parse: [] },
    });
  } catch {
    await editOriginalInteraction(interaction, {
      content: "⚠️ تعذر تغيير أولوية التذكرة. هذا الإجراء متاح لفريق الدعم فقط وداخل تذكرة مفتوحة.",
      components: [row(button("↩️ رجوع", "xpb_home"))],
      allowed_mentions: { parse: [] },
    });
  }
}

async function runReopenSupportTicket(interaction: any) {
  try {
    const access = await getTicketAccess(interaction);
    if (!access.isSupport) throw new Error("Support staff only");
    if (!access.isClosed) {
      await editOriginalInteraction(interaction, { content: "ℹ️ التذكرة مفتوحة بالفعل.", components: [], allowed_mentions: { parse: [] } });
      return;
    }
    const overwrites: Array<Record<string, unknown>> = Array.isArray(access.channel.permission_overwrites)
      ? access.channel.permission_overwrites.map((item: any) => ({ ...item }))
      : [];
    const ownerOverwrite = overwrites.find((item: any) => String(item.id) === access.ownerId && Number(item.type) === 1);
    const allow = BigInt(String(ownerOverwrite?.allow ?? "0")) | 2048n;
    const deny = BigInt(String(ownerOverwrite?.deny ?? "0")) & ~2048n;
    const nextOverwrite = { id: access.ownerId, type: 1, allow: allow.toString(), deny: deny.toString() };
    const existingIndex = overwrites.findIndex((item: any) => String(item.id) === access.ownerId && Number(item.type) === 1);
    if (existingIndex >= 0) overwrites[existingIndex] = nextOverwrite;
    else overwrites.push(nextOverwrite);
    const currentName = String(access.channel.name ?? "ticket").replace(/^closed-/, "");
    await discordApi("/channels/" + access.channelId, "PATCH", {
      name: currentName,
      topic: "xproboost-ticket:" + access.ownerId + ":0" + (access.isPriority ? ":priority" : ""),
      permission_overwrites: overwrites,
    });
    try {
      await discordApi("/channels/" + access.channelId + "/messages", "POST", {
        embeds: [visualCard("🔓 TICKET REOPENED", "أعاد فريق الدعم فتح هذه التذكرة. يمكن لصاحبها متابعة المحادثة هنا.", 0x27ae60)],
        components: [row(button("⭐ تبديل الأولوية (للدعم)", "xpb_ticket_priority", 2), button("🔒 إغلاق التذكرة", "xpb_ticket_close", 4))],
        allowed_mentions: { parse: [] },
      });
    } catch {
      // Reopening and the owner's send permission have already succeeded.
    }
    await editOriginalInteraction(interaction, {
      content: "✅ تم إعادة فتح التذكرة بنجاح مع الاحتفاظ بسجل المحادثة.",
      components: [row(button("⭐ تبديل الأولوية", "xpb_ticket_priority", 2))],
      allowed_mentions: { parse: [] },
    });
  } catch {
    await editOriginalInteraction(interaction, {
      content: "⚠️ تعذر إعادة فتح التذكرة. هذا الإجراء متاح لفريق الدعم فقط.",
      components: [row(button("↩️ رجوع", "xpb_home"))],
      allowed_mentions: { parse: [] },
    });
  }
}

async function runCloseSupportTicket(interaction: any) {
  try {
    const access = await getTicketAccess(interaction);
    if (!access.isOwner && !access.isSupport) throw new Error("Not authorized to close this ticket");
    if (access.isClosed) {
      await editOriginalInteraction(interaction, { content: "ℹ️ هذه التذكرة مغلقة بالفعل، وسجل المحادثة ما زال محفوظاً.", components: [], allowed_mentions: { parse: [] } });
      return;
    }
    const overwrites: Array<Record<string, unknown>> = Array.isArray(access.channel.permission_overwrites)
      ? access.channel.permission_overwrites.map((item: any) => ({ ...item }))
      : [];
    const ownerOverwrite = overwrites.find((item: any) => String(item.id) === access.ownerId && Number(item.type) === 1);
    const allow = (BigInt(String(ownerOverwrite?.allow ?? "0")) & ~2048n) | 66560n;
    const deny = (BigInt(String(ownerOverwrite?.deny ?? "0")) | 2048n) & ~(1024n | 65536n);
    const nextOverwrite = { id: access.ownerId, type: 1, allow: allow.toString(), deny: deny.toString() };
    const existingIndex = overwrites.findIndex((item: any) => String(item.id) === access.ownerId && Number(item.type) === 1);
    if (existingIndex >= 0) overwrites[existingIndex] = nextOverwrite;
    else overwrites.push(nextOverwrite);
    const currentName = String(access.channel.name ?? "ticket").replace(/^closed-/, "");
    await discordApi("/channels/" + access.channelId, "PATCH", {
      name: ("closed-" + currentName).slice(0, 100),
      topic: "xproboost-ticket-closed:" + access.ownerId + ":" + Date.now() + (access.isPriority ? ":priority" : ""),
      permission_overwrites: overwrites,
    });
    try {
      await discordApi("/channels/" + access.channelId + "/messages", "POST", {
        embeds: [visualCard("🔒 TICKET CLOSED", "أُغلقت التذكرة مع الاحتفاظ بسجلها. يمكن لفريق الدعم إعادة فتحها عند الحاجة.", 0x95a5a6)],
        components: [row(button("🔓 إعادة فتح التذكرة (للدعم)", "xpb_ticket_reopen", 3))],
        allowed_mentions: { parse: [] },
      });
    } catch {
      // Closing is complete; the support team can still reopen through a fresh interaction in the channel.
    }
    await editOriginalInteraction(interaction, {
      embeds: [visualCard("🔒 TICKET CLOSED", "تم إغلاق التذكرة ومنع إرسال رسائل جديدة من صاحبها. سجل المحادثة لم يُحذف، ويظل متاحاً لفريق الدعم.", 0x27ae60)],
      components: [row(button("🏠 القائمة الرئيسية", "xpb_home"))],
      allowed_mentions: { parse: [] },
    });
  } catch {
    await editOriginalInteraction(interaction, {
      content: "⚠️ تعذر إغلاق التذكرة. تأكد أنك صاحب التذكرة أو من فريق الدعم، وأن البوت يملك Manage Channels.",
      components: [row(button("↩️ رجوع", "xpb_home"))],
      allowed_mentions: { parse: [] },
    });
  }
}

const DISCORD_ORDER_PAGE_SIZE = 5;

const DISCORD_ORDER_STATUS_LABELS: Record<string, string> = {
  pending_payment: "بانتظار الدفع",
  new: "جديد",
  in_progress: "قيد التنفيذ",
  delivered: "تم التسليم",
  completed: "مكتمل",
  cancelled: "ملغي",
};

function formatDiscordOrderDate(value: unknown): string {
  if (!value) return "—";
  const date = new Date(String(value));
  return Number.isNaN(date.getTime())
    ? "—"
    : new Intl.DateTimeFormat("ar-EG", { dateStyle: "medium" }).format(date);
}

function discordOrderRelationName(value: unknown): string | undefined {
  if (Array.isArray(value)) {
    const first = value[0];
    return first && typeof first === "object" ? String((first as Record<string, unknown>).name ?? "") || undefined : undefined;
  }
  return value && typeof value === "object"
    ? String((value as Record<string, unknown>).name ?? "") || undefined
    : undefined;
}


async function getDiscordOrderList(interaction: any, page: number): Promise<Record<string, unknown>> {
  if (interaction.guild_id) return { content: "🔒 مركز الطلبات يعمل في الرسائل الخاصة فقط." };
  const discordId = String(interaction.user?.id ?? interaction.member?.user?.id ?? "");
  if (!isSnowflake(discordId)) return { content: "تعذر التحقق من حساب Discord. حاول مرة أخرى." };

  const requestedPage = Number.isInteger(page) ? Math.max(0, page) : 0;
  const supabase = await getSupabaseServiceRole();
  const { data: botUser, error: userError } = await supabase
    .from("bot_users").select("id").eq("discord_id", discordId).maybeSingle();
  if (userError) {
    console.error("Discord order lookup profile failed:", userError.code ?? "unknown");
    return { content: "تعذر تحميل طلباتك الآن. حاول مرة أخرى لاحقاً." };
  }
  if (!botUser?.id) {
    return {
      content: "حساب Discord غير مربوط بحساب Xpro BOOST. اربط حسابك أولاً من صفحة الحساب بالموقع، ثم استخدم /orders.",
      components: [row(linkButton("🔗 ربط حسابي بالموقع", SITE_URL + "/account/link-discord"))],
      allowed_mentions: { parse: [] },
    };
  }

  const query = () => supabase.from("orders")
    .select("id,status,created_at,final_price,quantity,packages(name),services(name)", { count: "exact" })
    .eq("bot_user_id", botUser.id)
    .order("created_at", { ascending: false });
  let { data: orders, error: ordersError, count } = await query()
    .range(requestedPage * DISCORD_ORDER_PAGE_SIZE, (requestedPage + 1) * DISCORD_ORDER_PAGE_SIZE - 1);
  if (ordersError) {
    console.error("Discord order lookup failed:", ordersError.code ?? "unknown");
    return { content: "تعذر تحميل طلباتك الآن. حاول مرة أخرى لاحقاً." };
  }

  const totalOrders = count ?? orders?.length ?? 0;
  const lastPage = Math.max(0, Math.ceil(totalOrders / DISCORD_ORDER_PAGE_SIZE) - 1);
  const safePage = Math.min(requestedPage, lastPage);
  if (safePage !== requestedPage) {
    const retry = await query().range(
      safePage * DISCORD_ORDER_PAGE_SIZE,
      (safePage + 1) * DISCORD_ORDER_PAGE_SIZE - 1,
    );
    if (retry.error) {
      console.error("Discord order page refresh failed:", retry.error.code ?? "unknown");
      return { content: "تعذر تحديث صفحة الطلبات الآن. حاول مرة أخرى لاحقاً." };
    }
    orders = retry.data;
  }

  if (!orders?.length) {
    return {
      embeds: [visualCard("📦 مركز طلباتي", "لا توجد طلبات مرتبطة بحسابك حتى الآن. يمكنك تصفح الخدمات من المتجر.", 0x2980b9)],
      components: [row(linkButton("🛍️ فتح المتجر", SITE_URL + "/shop"))],
      allowed_mentions: { parse: [] },
    };
  }

  const lines = orders.map((order: any) => {
    const packageName = discordOrderRelationName(order.packages);
    const serviceName = discordOrderRelationName(order.services);
    const itemName = cleanText(packageName || serviceName || "خدمة Xpro BOOST", 65);
    const orderId = String(order.id ?? "").slice(0, 8).toUpperCase();
    const status = DISCORD_ORDER_STATUS_LABELS[String(order.status)] || "قيد المراجعة";
    return "• **#" + orderId + "** — " + itemName + "\n  الكمية: " + cleanText(order.quantity, 12) + " | " + status + " | " + usd(order.final_price) + " | " + formatDiscordOrderDate(order.created_at);
  });
  const options = orders.map((order: any) => {
    const packageName = discordOrderRelationName(order.packages);
    const serviceName = discordOrderRelationName(order.services);
    const orderId = String(order.id ?? "");
    return {
      label: ("#" + orderId.slice(0, 8).toUpperCase() + " • " + cleanText(packageName || serviceName || "طلب Xpro BOOST", 70)).slice(0, 100),
      value: orderId,
      description: (DISCORD_ORDER_STATUS_LABELS[String(order.status)] || "قيد المراجعة").slice(0, 100),
    };
  }).filter((option: { value: string }) => /^[A-Za-z0-9_-]{1,64}$/.test(option.value));

  const components: ActionRow[] = [];
  if (options.length) components.push(row(selectMenu(
    "xpb_orders_select:" + discordId + ":" + safePage,
    "اختر طلباً لعرض تفاصيله",
    options,
  )));
  const navigation: Button[] = [];
  if (safePage > 0) navigation.push(button("⬅️ السابق", "xpb_orders_page:" + discordId + ":" + (safePage - 1)));
  if (safePage < lastPage) navigation.push(button("التالي ➡️", "xpb_orders_page:" + discordId + ":" + (safePage + 1)));
  if (navigation.length) components.push(row(...navigation));
  components.push(row(linkButton("🌐 فتح حسابي على الموقع", SITE_URL + "/account")));
  return {
    embeds: [visualCard(
      "📦 مركز طلباتي",
      lines.join("\n\n") + "\n\nالصفحة " + (safePage + 1) + " من " + (lastPage + 1) + " • إجمالي الطلبات: " + totalOrders,
      0x2980b9,
    )],
    components,
    allowed_mentions: { parse: [] },
  };
}

async function getDiscordOrderDetail(interaction: any, orderId: string, page: number): Promise<Record<string, unknown>> {
  if (interaction.guild_id) return { content: "🔒 مركز الطلبات يعمل في الرسائل الخاصة فقط." };
  const discordId = String(interaction.user?.id ?? interaction.member?.user?.id ?? "");
  if (!isSnowflake(discordId)) return { content: "تعذر التحقق من حساب Discord. حاول مرة أخرى." };
  const supabase = await getSupabaseServiceRole();
  const { data: botUser, error: userError } = await supabase
    .from("bot_users").select("id").eq("discord_id", discordId).maybeSingle();
  if (userError || !botUser?.id) {
    return { content: "تعذر التحقق من الحساب المرتبط. افتح /orders وحاول مرة أخرى." };
  }
  const { data: order, error: orderError } = await supabase
    .from("orders")
    .select("id,status,created_at,final_price,quantity,packages(name),services(name)")
    .eq("id", orderId)
    .eq("bot_user_id", botUser.id)
    .maybeSingle();
  if (orderError) {
    console.error("Discord order detail lookup failed:", orderError.code ?? "unknown");
    return { content: "تعذر تحميل تفاصيل الطلب الآن. حاول مرة أخرى لاحقاً." };
  }
  if (!order) {
    return {
      content: "لم يعد هذا الطلب متاحاً أو لا يخص حسابك. حدّث قائمة الطلبات وحاول مرة أخرى.",
      components: [row(button("↩️ الرجوع إلى طلباتي", "xpb_orders_back:" + discordId + ":" + Math.max(0, page)))],
      allowed_mentions: { parse: [] },
    };
  }
  const packageName = discordOrderRelationName(order.packages);
  const serviceName = discordOrderRelationName(order.services);
  const status = DISCORD_ORDER_STATUS_LABELS[String(order.status)] || "قيد المراجعة";
  const reference = String(order.id ?? "").slice(0, 8).toUpperCase();
  return {
    embeds: [visualCard("📦 تفاصيل الطلب #" + reference, "راجع حالة طلبك وتفاصيل الخدمة. هذه الصفحة للعرض فقط.", 0x2980b9, [
      { name: "الخدمة / الباقة", value: cleanText(packageName || serviceName || "خدمة Xpro BOOST", 100), inline: true },
      { name: "الحالة", value: status, inline: true },
      { name: "الكمية", value: cleanText(order.quantity, 12), inline: true },
      { name: "السعر النهائي", value: usd(order.final_price), inline: true },
      { name: "تاريخ الطلب", value: formatDiscordOrderDate(order.created_at), inline: true },
    ])],
    components: [
      row(button("↩️ الرجوع إلى طلباتي", "xpb_orders_back:" + discordId + ":" + Math.max(0, page))),
      row(linkButton("🌐 فتح حسابي على الموقع", SITE_URL + "/account")),
    ],
    allowed_mentions: { parse: [] },
  };
}


const DISCORD_CHECKOUT_PAGE_SIZE = 25;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function getDiscordCheckoutCatalog(discordId: string, requestedPage = 0): Promise<Record<string, unknown>> {
  if (!isSnowflake(discordId)) return { content: "تعذر التحقق من حساب Discord." };
  const admin = await getSupabaseServiceRole();
  const { data: linkedUser, error: linkError } = await admin
    .from("bot_users").select("linked_auth_user_id").eq("discord_id", discordId).maybeSingle();
  if (linkError) throw linkError;
  if (!linkedUser?.linked_auth_user_id) {
    return {
      embeds: [visualCard("🔗 اربط حسابك أولاً", "لإنشاء طلبات مرتبطة بحسابك وحمايتها، اربط Discord بحساب Xpro BOOST أولاً. رمز الربط صالح لفترة قصيرة ويُستخدم مرة واحدة.", 0xe67e22)],
      components: [row(linkButton("ربط حسابي على الموقع", SITE_URL + "/account/link-discord"))],
      allowed_mentions: { parse: [] },
    };
  }

  const pageSize = DISCORD_CHECKOUT_PAGE_SIZE;
  const supabase = await getSupabase();
  const { data: services, error, count } = await supabase.from("services")
    .select("id,name,description,base_price,pricing_type,unit_label,games!inner(name)", { count: "exact" })
    .eq("is_active", true).eq("games.is_active", true).order("name")
    .range(requestedPage * pageSize, (requestedPage + 1) * pageSize - 1);
  if (error) throw error;
  const totalPages = Math.max(1, Math.ceil((count ?? 0) / pageSize));
  const page = Math.max(0, Math.min(Number.isInteger(requestedPage) ? requestedPage : 0, totalPages - 1));
  if (page !== requestedPage) return getDiscordCheckoutCatalog(discordId, page);

  const options = (services ?? []).map((service: any) => {
    const game = Array.isArray(service.games) ? service.games[0] : service.games;
    return {
      label: cleanText(service.name, 95),
      value: String(service.id),
      description: cleanText((game?.name ? game.name + " • " : "") + usd(service.base_price), 100),
    };
  });
  const components: ActionRow[] = [];
  if (options.length) components.push(row(selectMenu("xpo_select:" + discordId + ":" + page, "اختر الخدمة التي تريد طلبها", options)));
  const navigation: Button[] = [];
  if (page > 0) navigation.push(button("⬅️ السابق", "xpo_page:" + discordId + ":" + (page - 1)));
  if (page + 1 < totalPages) navigation.push(button("التالي ➡️", "xpo_page:" + discordId + ":" + (page + 1)));
  if (navigation.length) components.push(row(...navigation));
  components.push(row(button("🔄 تحديث الخدمات", "xpo_page:" + discordId + ":" + page)));
  return {
    embeds: [visualCard("🛒 إنشاء طلب جديد", options.length
      ? "اختر خدمة نشطة. سيتم التحقق من توفرها وإعادة احتساب السعر داخل قاعدة البيانات قبل إنشاء الطلب."
      : "لا توجد خدمات نشطة متاحة للطلب حالياً.", 0x16a085, [
        { name: "صفحة الخدمات", value: (page + 1) + " / " + totalPages, inline: true },
        { name: "الخدمات المتاحة", value: String(count ?? 0), inline: true },
      ])],
    components,
    allowed_mentions: { parse: [] },
  };
}

async function getDiscordCheckoutConfirmation(discordId: string, serviceId: string): Promise<Record<string, unknown>> {
  if (!isSnowflake(discordId) || !UUID_PATTERN.test(serviceId)) return { content: "اختيار الخدمة غير صالح. افتح /order من جديد." };
  const admin = await getSupabaseServiceRole();
  const { data: linkedUser, error: linkError } = await admin
    .from("bot_users").select("linked_auth_user_id").eq("discord_id", discordId).maybeSingle();
  if (linkError) throw linkError;
  if (!linkedUser?.linked_auth_user_id) {
    return {
      content: "حساب Discord غير مربوط بحساب Xpro BOOST. اربط حسابك أولاً ثم أعد المحاولة.",
      components: [row(linkButton("🔗 ربط حسابي", SITE_URL + "/account/link-discord"))],
      allowed_mentions: { parse: [] },
    };
  }

  const supabase = await getSupabase();
  const { data: service, error } = await supabase.from("services")
    .select("id,name,description,base_price,pricing_type,unit_label,games!inner(name)")
    .eq("id", serviceId).eq("is_active", true).eq("games.is_active", true).maybeSingle();
  if (error) throw error;
  if (!service) return { content: "هذه الخدمة لم تعد متاحة. افتح /order واختر خدمة نشطة." };

  // A fresh UUID is generated once per confirmation view and carried through the
  // confirmation button so Discord retries replay the same database request.
  const requestId = crypto.randomUUID();
  const game = Array.isArray(service.games) ? service.games[0] : service.games;
  const customId = "xpo:" + discordId + ":" + serviceId + ":" + requestId;
  return {
    embeds: [visualCard("تأكيد الطلب", "راجع تفاصيل الخدمة ثم أكد الإنشاء. الكمية الافتراضية في الإصدار الأول هي 1، والسعر النهائي يعاد احتسابه من قاعدة البيانات عند التأكيد.", 0x16a085, [
      { name: "اللعبة", value: cleanText(game?.name || "—", 100), inline: true },
      { name: "الخدمة", value: cleanText(service.name, 100), inline: true },
      { name: "الكمية", value: "1", inline: true },
      { name: "السعر الأساسي", value: usd(service.base_price), inline: true },
      { name: "التسعير", value: cleanText(service.pricing_type, 40), inline: true },
    ])],
    components: [
      row(button("✅ تأكيد وإنشاء الطلب", customId, 3), button("↩️ اختيار خدمة أخرى", "xpo_page:" + discordId + ":0")),
    ],
    allowed_mentions: { parse: [] },
  };
}

async function createDiscordCheckoutOrder(interaction: any, customId: string): Promise<Record<string, unknown>> {
  const parts = customId.split(":");
  const ownerId = parts[1] ?? "";
  const serviceId = parts[2] ?? "";
  const requestId = parts[3] ?? "";
  const currentUserId = String(interaction.user?.id ?? interaction.member?.user?.id ?? "");
  if (!isSnowflake(ownerId) || currentUserId !== ownerId) {
    return { content: "🔒 هذا التأكيد خاص بصاحب الطلب الذي بدأ العملية." };
  }
  if (interaction.guild_id) return { content: "لأمان الطلبات، افتح البوت في رسالة خاصة واستخدم /order." };
  if (!UUID_PATTERN.test(serviceId) || !UUID_PATTERN.test(requestId)) {
    return { content: "بيانات تأكيد الطلب غير صالحة. ابدأ طلباً جديداً باستخدام /order." };
  }

  const admin = await getSupabaseServiceRole();
  const { data, error } = await admin.rpc("create_order_from_discord", {
    p_discord_id: ownerId,
    p_service_id: serviceId,
    p_quantity: 1,
    p_selected_modifiers: [],
    p_coupon_code: null,
    p_payment_method_id: null,
    p_notes: null,
    p_request_id: requestId,
  });
  if (error) {
    if (String(error.message ?? "").includes("discord_account_not_linked")) {
      return {
        content: "حساب Discord غير مربوط أو لم يعد مرتبطاً بحسابك. اربط حسابك ثم أعد المحاولة.",
        components: [row(linkButton("🔗 ربط حسابي", SITE_URL + "/account/link-discord"))],
        allowed_mentions: { parse: [] },
      };
    }
    if (String(error.message ?? "").includes("service_unavailable")) {
      return { content: "الخدمة لم تعد متاحة. افتح /order واختر خدمة نشطة." };
    }
    console.error("Discord checkout RPC failed:", error.code ?? "unknown");
    return { content: "تعذر إنشاء الطلب الآن. لم يتم تأكيد إنشاء طلب جديد؛ حاول مرة أخرى من /order." };
  }
  const result = data as { order_id?: string; final_price?: number; replayed?: boolean } | null;
  if (!result?.order_id) return { content: "لم نتلق تأكيداً من نظام الطلبات. افتح /orders للتحقق قبل إعادة المحاولة." };
  return {
    embeds: [visualCard(result.replayed ? "📦 طلبك موجود بالفعل" : "✅ تم إنشاء طلبك", "تم تسجيل طلبك بنجاح في نظام Xpro BOOST الموحد.", 0x16a085, [
      { name: "رقم الطلب", value: String(result.order_id).slice(0, 8).toUpperCase(), inline: true },
      { name: "السعر النهائي", value: usd(result.final_price), inline: true },
      { name: "الحالة", value: "بانتظار الدفع", inline: true },
    ])],
    components: [row(linkButton("💳 متابعة الدفع وتفاصيل الطلب", SITE_URL + "/account"))],
    allowed_mentions: { parse: [] },
  };
}

function interactionMessage(payload: Record<string, unknown>) {
  return json({ type: 4, data: { ...payload, flags: EPHEMERAL } });
}
function updateMessage(payload: Record<string, unknown>) {
  return json({ type: 7, data: payload });
}
function componentResponse(interaction: any, payload: Record<string, unknown>) {
  const messageFlags = Number(interaction.message?.flags ?? 0);
  return (messageFlags & EPHEMERAL) !== 0 ? updateMessage(payload) : interactionMessage(payload);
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
  try {
    interaction = JSON.parse(rawBody);
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }
  if (interaction.type === 1) return json({ type: 1 });

  try {
    if (interaction.type === 3) {
      const customId = String(interaction.data?.custom_id ?? "");
      const selectedValue = Array.isArray(interaction.data?.values) ? String(interaction.data.values[0] ?? "") : "";
      if (customId.startsWith("xpo_select:")) {
        const [, ownerId] = customId.split(":");
        const currentUserId = String(interaction.user?.id ?? interaction.member?.user?.id ?? "");
        if (!isSnowflake(ownerId ?? "") || currentUserId !== ownerId) {
          return interactionMessage({ content: "🔒 هذه القائمة خاصة بصاحب الحساب الذي بدأ الطلب." });
        }
        if (interaction.guild_id) return interactionMessage({ content: "لأمان الطلبات، استخدم /order في الرسائل الخاصة." });
        if (!UUID_PATTERN.test(selectedValue)) return interactionMessage({ content: "اختيار الخدمة غير صالح. افتح /order من جديد." });
        return componentResponse(interaction, await getDiscordCheckoutConfirmation(ownerId, selectedValue));
      }
      if (customId.startsWith("xpo_page:")) {
        const [, ownerId, pageText] = customId.split(":");
        const currentUserId = String(interaction.user?.id ?? interaction.member?.user?.id ?? "");
        const page = Number(pageText);
        if (!isSnowflake(ownerId ?? "") || currentUserId !== ownerId) {
          return interactionMessage({ content: "🔒 هذه القائمة خاصة بصاحب الحساب الذي بدأ الطلب." });
        }
        if (interaction.guild_id || !Number.isInteger(page) || page < 0 || page > 10000) {
          return interactionMessage({ content: "افتح /order في الرسائل الخاصة لبدء طلب جديد." });
        }
        return componentResponse(interaction, await getDiscordCheckoutCatalog(ownerId, page));
      }
      if (customId.startsWith("xpo:")) {
        return componentResponse(interaction, await createDiscordCheckoutOrder(interaction, customId));
      }
      if (customId.startsWith("xpb_orders_page:") || customId.startsWith("xpb_orders_select:") || customId.startsWith("xpb_orders_back:")) {
        const [action, ownerId, pageText] = customId.split(":");
        const currentUserId = String(interaction.user?.id ?? interaction.member?.user?.id ?? "");
        const page = Number(pageText);
        if (!isSnowflake(ownerId ?? "") || currentUserId !== ownerId) {
          return interactionMessage({ content: "🔒 هذا التفاعل خاص بصاحب الحساب الذي فتح مركز الطلبات." });
        }
        if (interaction.guild_id) {
          return interactionMessage({ content: "🔒 مركز الطلبات يعمل في الرسائل الخاصة فقط." });
        }
        if (!Number.isInteger(page) || page < 0 || page > 10000) {
          return interactionMessage({ content: "رقم صفحة الطلبات غير صالح. افتح /orders من جديد." });
        }
        if (action === "xpb_orders_select") {
          if (!selectedValue || selectedValue.length > 64 || !/^[A-Za-z0-9_-]+$/.test(selectedValue)) {
            return interactionMessage({ content: "اختيار الطلب غير صالح. افتح /orders من جديد." });
          }
          return componentResponse(interaction, await getDiscordOrderDetail(interaction, selectedValue, page));
        }
        return componentResponse(interaction, await getDiscordOrderList(interaction, page));
      }
      if (customId.startsWith("xpb_unban_confirm:")) {
        const [, targetUserId, requesterId] = customId.split(":");
        const currentUserId = String(interaction.member?.user?.id ?? interaction.user?.id ?? "");
        if (!isSnowflake(targetUserId ?? "") || !isSnowflake(requesterId ?? "") || currentUserId !== requesterId) {
          return interactionMessage({ content: "زر التأكيد غير صالح أو لا يخص حسابك." });
        }
        if (!interaction.guild_id || !hasPermission(interaction, 4n)) {
          return interactionMessage({ content: "يلزم امتلاك صلاحية Ban Members لرفع الحظر." });
        }
        EdgeRuntime.waitUntil(runUnbanMember(interaction, targetUserId));
        return json({ type: 5, data: { flags: EPHEMERAL } });
      }
      if (customId === "xpb_preferences") return componentResponse(interaction, await getPreferencesMessage(interaction));
      if (customId === "xpb_workspace") return componentResponse(interaction, await getWorkspaceMessage(interaction));
      if (customId === "xpb_home") return componentResponse(interaction, await mainMenu(await getMemberLocale(interaction)));
      if (customId === "xpb_help") return componentResponse(interaction, helpMenu(await getMemberLocale(interaction)));
      if (customId === "xpb_help_orders" || customId === "xpb_help_account" || customId === "xpb_help_safety") {
        return componentResponse(interaction, helpTopicMessage(customId.replace("xpb_help_", ""), await getMemberLocale(interaction)));
      }
      if (customId === "xpb_catalog") return componentResponse(interaction, await getCatalogMessage(await getMemberLocale(interaction)));
      if (customId.startsWith("xpb_catalog_refresh:")) {
        const page = Number(customId.slice("xpb_catalog_refresh:".length));
        if (!Number.isInteger(page) || page < 0 || page > 1000) return interactionMessage({ content: "رقم صفحة الكتالوج غير صالح." });
        return componentResponse(interaction, await getCatalogMessage(await getMemberLocale(interaction), page));
      }
      if (customId.startsWith("xpb_game_services_refresh:")) {
        const [, gameId, pageText] = customId.split(":");
        const page = Number(pageText);
        if (!gameId || !Number.isInteger(page) || page < 0 || page > 1000) return interactionMessage({ content: "رقم صفحة الخدمات غير صالح." });
        return componentResponse(interaction, await getGameMessage(gameId, await getMemberLocale(interaction), page));
      }
      if (customId.startsWith("xpb_catalog_page:")) {
        const page = Number(customId.slice("xpb_catalog_page:".length));
        if (!Number.isInteger(page) || page < 0 || page > 1000) return interactionMessage({ content: "رقم صفحة الكتالوج غير صالح." });
        return componentResponse(interaction, await getCatalogMessage(await getMemberLocale(interaction), page));
      }
      if (customId.startsWith("xpb_game_services_page:")) {
        const [, gameId, pageText] = customId.split(":");
        const page = Number(pageText);
        if (!gameId || !Number.isInteger(page) || page < 0 || page > 1000) return interactionMessage({ content: "رقم صفحة الخدمات غير صالح." });
        return componentResponse(interaction, await getGameMessage(gameId, await getMemberLocale(interaction), page));
      }
      if (customId === "xpb_game_select" && selectedValue) return componentResponse(interaction, await getGameMessage(selectedValue, await getMemberLocale(interaction)));
      if (customId === "xpb_service_select" && selectedValue) return componentResponse(interaction, await getServiceMessage(selectedValue, await getMemberLocale(interaction)));
      if (customId === "xpb_ticket") {
        if (!interaction.guild_id) return interactionMessage({ content: "افتح تذكرة الدعم من داخل سيرفر Xpro BOOST." });
        EdgeRuntime.waitUntil(runCreateSupportTicket(interaction));
        return json({ type: 5, data: { flags: EPHEMERAL } });
      }
      if (customId === "xpb_admin") {
        if (!hasServerManagementPermission(interaction)) return interactionMessage({ content: "لوحة الإدارة متاحة للمشرفين فقط." });
        return componentResponse(interaction, adminMenu());
      }
      if (customId === "xpb_admin_overview") {
        if (!hasServerManagementPermission(interaction)) return interactionMessage({ content: "غير مصرح لك بعرض لوحة الإدارة." });
        EdgeRuntime.waitUntil(runAdminOverview(interaction));
        return json({ type: 5, data: { flags: EPHEMERAL } });
      }
      if (customId === "xpb_admin_audit") {
        if (!hasServerManagementPermission(interaction)) return interactionMessage({ content: "غير مصرح لك بفحص السيرفر." });
        EdgeRuntime.waitUntil(runServerAudit(interaction));
        return json({ type: 5, data: { flags: EPHEMERAL } });
      }
      if (customId === "xpb_admin_health") {
        if (!hasServerManagementPermission(interaction)) return interactionMessage({ content: "تشخيص البوت متاح لمديري السيرفر فقط." });
        EdgeRuntime.waitUntil(runBotHealthCheck(interaction));
        return json({ type: 5, data: { flags: EPHEMERAL } });
      }
      if (customId === "xpb_admin_organize") {
        if (!hasServerManagementPermission(interaction)) return interactionMessage({ content: "ترتيب السيرفر متاح للمديرين فقط." });
        EdgeRuntime.waitUntil(runServerOrganize(interaction, false));
        return json({ type: 5, data: { flags: EPHEMERAL } });
      }
      if (customId === "xpb_organize_confirm") {
        if (!hasServerManagementPermission(interaction)) return interactionMessage({ content: "تأكيد ترتيب السيرفر متاح للمديرين فقط." });
        EdgeRuntime.waitUntil(runServerOrganize(interaction, true));
        return json({ type: 5, data: { flags: EPHEMERAL } });
      }
      if (customId === "xpb_organize_cancel") {
        if (!hasServerManagementPermission(interaction)) return interactionMessage({ content: "غير مصرح لك." });
        return componentResponse(interaction, adminMenu());
      }
      if (customId === "xpb_ticket_priority") {
        try {
          const access = await getTicketAccess(interaction);
          if (!access.isSupport) return interactionMessage({ content: "تمييز الأولوية متاح لفريق الدعم فقط." });
          if (access.isClosed) return interactionMessage({ content: "لا يمكن تغيير أولوية تذكرة مغلقة." });
        } catch {
          return interactionMessage({ content: "هذا الزر يعمل داخل تذكرة دعم Xpro BOOST فقط." });
        }
        EdgeRuntime.waitUntil(runToggleTicketPriority(interaction));
        return json({ type: 5, data: { flags: EPHEMERAL } });
      }
      if (customId === "xpb_ticket_reopen") {
        try {
          const access = await getTicketAccess(interaction);
          if (!access.isSupport) return interactionMessage({ content: "إعادة فتح التذكرة متاحة لفريق الدعم فقط." });
          if (!access.isClosed) return interactionMessage({ content: "التذكرة مفتوحة بالفعل." });
        } catch {
          return interactionMessage({ content: "هذا الزر يعمل داخل تذكرة دعم Xpro BOOST فقط." });
        }
        EdgeRuntime.waitUntil(runReopenSupportTicket(interaction));
        return json({ type: 5, data: { flags: EPHEMERAL } });
      }
      if (customId === "xpb_ticket_close") {
        try {
          const access = await getTicketAccess(interaction);
          if (!access.isOwner && !access.isSupport) return interactionMessage({ content: "إغلاق التذكرة متاح لصاحبها أو فريق الدعم فقط." });
          if (access.isClosed) return interactionMessage({ content: "هذه التذكرة مغلقة بالفعل." });
          return interactionMessage({
            embeds: [visualCard("⚠️ تأكيد إغلاق التذكرة", "سيتم منع إرسال رسائل جديدة من صاحب التذكرة، مع الاحتفاظ بسجل المحادثة. هل تريد المتابعة؟", 0xc0392b)],
            components: [row(button("نعم، أغلق التذكرة", "xpb_ticket_close_confirm", 4), button("إلغاء", "xpb_ticket_close_cancel"))],
            allowed_mentions: { parse: [] },
          });
        } catch {
          return interactionMessage({ content: "هذا الزر يعمل داخل تذكرة دعم Xpro BOOST فقط." });
        }
      }
      if (customId === "xpb_ticket_close_cancel") {
        return componentResponse(interaction, { content: "تم إلغاء إغلاق التذكرة. لم يتم تغيير أي شيء.", components: [row(button("🏠 الرئيسية", "xpb_home"))], allowed_mentions: { parse: [] } });
      }
      if (customId === "xpb_ticket_close_confirm") {
        try {
          const access = await getTicketAccess(interaction);
          if (!access.isOwner && !access.isSupport) return interactionMessage({ content: "غير مصرح لك بإغلاق هذه التذكرة." });
          if (access.isClosed) return interactionMessage({ content: "هذه التذكرة مغلقة بالفعل." });
        } catch {
          return interactionMessage({ content: "تعذر التحقق من التذكرة. لم يتم إجراء أي تغيير." });
        }
        EdgeRuntime.waitUntil(runCloseSupportTicket(interaction));
        return json({ type: 5, data: { flags: EPHEMERAL } });
      }
      if (customId === "xpb_admin_setup") {
        if (!hasServerManagementPermission(interaction)) return interactionMessage({ content: "غير مصرح لك بإعداد السيرفر." });
        return componentResponse(interaction, setupPreview());
      }
      if (customId === "xpb_admin_channels") {
        if (!hasServerManagementPermission(interaction)) return interactionMessage({ content: "غير مصرح لك بإدارة القنوات." });
        return componentResponse(interaction, channelToolsMenu());
      }
      if (customId === "xpb_admin_roles") {
        if (!hasServerManagementPermission(interaction)) return interactionMessage({ content: "غير مصرح لك بإدارة الرتب." });
        return componentResponse(interaction, roleToolsMenu());
      }
      if (customId === "xpb_admin_moderation") {
        if (!hasServerManagementPermission(interaction)) return interactionMessage({ content: "لوحة إدارة الأعضاء متاحة لمديري السيرفر فقط." });
        return componentResponse(interaction, moderationMenu());
      }
      if (customId === "xpb_mod_user" && selectedValue) {
        if (!hasServerManagementPermission(interaction)) return interactionMessage({ content: "غير مصرح لك بإدارة الأعضاء." });
        if (!/^\d{17,20}$/.test(selectedValue)) return interactionMessage({ content: "اختيار العضو غير صالح." });
        return componentResponse(interaction, moderationActionsMenu(selectedValue));
      }
      if (customId === "xpb_mod_cancel") {
        if (!hasServerManagementPermission(interaction)) return interactionMessage({ content: "غير مصرح لك بالوصول إلى أدوات إدارة الأعضاء." });
        return componentResponse(interaction, moderationMenu());
      }
      if (customId.startsWith("xpb_mod_timeout10:") || customId.startsWith("xpb_mod_kick:") || customId.startsWith("xpb_mod_ban:")) {
        const [prefix, userId] = customId.split(":");
        const action = prefix.replace("xpb_mod_", "");
        const permission = action === "timeout10" ? 1099511627776n : action === "kick" ? 2n : 4n;
        if (!hasPermission(interaction, permission)) return interactionMessage({ content: "ليس لديك صلاحية تنفيذ هذا الإجراء." });
        if (!/^\d{17,20}$/.test(userId ?? "")) return interactionMessage({ content: "معرّف العضو غير صالح." });
        return componentResponse(interaction, moderationConfirmMenu(action, userId));
      }
      if (customId.startsWith("xpb_mod_execute:")) {
        const [, action, userId] = customId.split(":");
        const permission = action === "timeout10" ? 1099511627776n : action === "kick" ? 2n : action === "ban" ? 4n : 0n;
        if (!permission || !hasPermission(interaction, permission)) return interactionMessage({ content: "ليس لديك صلاحية تنفيذ هذا الإجراء." });
        if (!/^\d{17,20}$/.test(userId ?? "")) return interactionMessage({ content: "معرّف العضو غير صالح." });
        EdgeRuntime.waitUntil(runModerationAction(interaction, action, userId));
        return json({ type: 5, data: { flags: EPHEMERAL } });
      }
      if (customId === "xpb_admin_channel_create" || customId === "xpb_admin_staff_channel") {
        if (!hasPermission(interaction, 16n)) return interactionMessage({ content: "يلزم امتلاك صلاحية Manage Channels." });
        if (customId === "xpb_admin_staff_channel" && !hasPermission(interaction, 268435456n)) return interactionMessage({ content: "إنشاء قناة طاقم يتطلب Manage Roles أيضاً." });
        EdgeRuntime.waitUntil(customId === "xpb_admin_staff_channel" ? runCreatePrivateStaffChannel(interaction) : runCreatePublicChannel(interaction));
        return json({ type: 5, data: { flags: EPHEMERAL } });
      }
      if (customId === "xpb_admin_role_create") {
        if (!hasPermission(interaction, 268435456n)) return interactionMessage({ content: "يلزم امتلاك صلاحية Manage Roles." });
        EdgeRuntime.waitUntil(runCreateCommunityRole(interaction));
        return json({ type: 5, data: { flags: EPHEMERAL } });
      }
      if (customId === "xpb_admin_assign_community") {
        if (!hasPermission(interaction, 268435456n)) return interactionMessage({ content: "يلزم امتلاك صلاحية Manage Roles." });
        const roles = await discordApi("/guilds/" + String(interaction.guild_id) + "/roles");
        const communityRole = roles.find((role: any) => role.name === "Xpro Community" && String(role.permissions ?? "0") === "0");
        if (!communityRole) return interactionMessage({ content: "أنشئ رتبة Xpro Community أولاً من قائمة إدارة الرتب." });
        return componentResponse(interaction, {
          embeds: [visualCard("👤 ASSIGN COMMUNITY ROLE", "اختر العضو الذي تريد تعيين رتبة Xpro Community له.", 0x9b59b6)],
          components: [row(userSelectMenu("xpb_role_assign_user:" + String(communityRole.id), "اختر العضو")), row(button("↩️ إدارة الرتب", "xpb_admin_roles"))],
          allowed_mentions: { parse: [] },
        });
      }
      if (customId.startsWith("xpb_role_assign_user:") && selectedValue) {
        if (!hasPermission(interaction, 268435456n)) return interactionMessage({ content: "يلزم امتلاك صلاحية Manage Roles." });
        const roleId = customId.split(":")[1] ?? "";
        if (!isSnowflake(roleId) || !isSnowflake(selectedValue)) return interactionMessage({ content: "اختيار الرتبة أو العضو غير صالح." });
        return componentResponse(interaction, {
          embeds: [visualCard("⚖️ CONFIRM ROLE CHANGE", "اختر تعيين الرتبة أو إزالتها. سيتم الحفاظ على بقية رتب العضو.", 0x9b59b6)],
          components: [
            row(button("➕ تعيين الرتبة", "xpb_role_action:assign:" + roleId + ":" + selectedValue, 3), button("➖ إزالة الرتبة", "xpb_role_action:remove:" + roleId + ":" + selectedValue, 4)),
            row(button("إلغاء", "xpb_admin_roles")),
          ],
          allowed_mentions: { parse: [] },
        });
      }
      if (customId.startsWith("xpb_role_action:")) {
        if (!hasPermission(interaction, 268435456n)) return interactionMessage({ content: "يلزم امتلاك صلاحية Manage Roles." });
        const [, action, roleId, userId] = customId.split(":");
        if ((action !== "assign" && action !== "remove") || !isSnowflake(roleId ?? "") || !isSnowflake(userId ?? "")) return interactionMessage({ content: "طلب تعديل الرتبة غير صالح." });
        EdgeRuntime.waitUntil(runRoleMembershipAction(interaction, action, roleId, userId));
        return json({ type: 5, data: { flags: EPHEMERAL } });
      }
      if (customId === "xpb_admin_publish") {
        if (!hasServerManagementPermission(interaction)) return interactionMessage({ content: "غير مصرح لك بنشر لوحة البوت." });
        EdgeRuntime.waitUntil(runPublishMenu(interaction));
        return json({ type: 5, data: { flags: EPHEMERAL } });
      }
      if (customId === "xpb_admin_lock" || customId === "xpb_admin_unlock") {
        if (!hasPermission(interaction, 16n)) return interactionMessage({ content: "يلزم امتلاك صلاحية Manage Channels لقفل القناة أو فتحها." });
        EdgeRuntime.waitUntil(runChannelPermissionAction(interaction, customId === "xpb_admin_lock"));
        return json({ type: 5, data: { flags: EPHEMERAL } });
      }
      if (customId === "xpb_setup_cancel") {
        if (!interaction.guild_id || !hasServerManagementPermission(interaction)) {
          return interactionMessage({ content: "إلغاء إعداد السيرفر متاح لمديري السيرفر فقط." });
        }
        return updateMessage({ content: "تم إلغاء إعداد السيرفر. لم يتم إجراء أي تغييرات.", components: [], allowed_mentions: { parse: [] } });
      }
      if (customId === "xpb_setup_confirm") {
        if (!interaction.guild_id || !hasServerManagementPermission(interaction)) {
          return interactionMessage({ content: "يجب أن تنفذ هذا الإجراء من داخل السيرفر وبصلاحية Manage Server أو Administrator." });
        }
        EdgeRuntime.waitUntil(runServerSetup(interaction));
        return updateMessage({
          content: "⏳ بدأ إعداد السيرفر. انتظر رسالة التأكيد عند الانتهاء.",
          components: [],
          allowed_mentions: { parse: [] },
        });
      }
      return componentResponse(interaction, { content: "الاختيار غير معروف أو انتهت صلاحيته. افتح القائمة من /menu.", allowed_mentions: { parse: [] } });
    }

    if (interaction.type !== 2 || !interaction.data?.name) return interactionMessage({ content: "نوع التفاعل غير مدعوم." });
    switch (interaction.data.name) {
      case "menu": return interactionMessage(await mainMenu(await getMemberLocale(interaction)));
      case "preferences": return interactionMessage(await getPreferencesMessage(interaction));
      case "workspace": return interactionMessage(await getWorkspaceMessage(interaction));
      case "help": return interactionMessage(helpMenu(await getMemberLocale(interaction)));
      case "catalog":
      case "catalog-الكتالوج": return interactionMessage(await getCatalogMessage(await getMemberLocale(interaction)));
      case "support":
      case "ticket":
        if (!interaction.guild_id) return interactionMessage({ content: "افتح تذكرة الدعم من داخل سيرفر Xpro BOOST." });
        EdgeRuntime.waitUntil(runCreateSupportTicket(interaction));
        return json({ type: 5, data: { flags: EPHEMERAL } });
      case "health":
        if (!interaction.guild_id || !hasServerManagementPermission(interaction)) {
          return interactionMessage({ content: "أمر /health متاح لمديري سيرفر Xpro BOOST فقط." });
        }
        EdgeRuntime.waitUntil(runBotHealthCheck(interaction));
        return json({ type: 5, data: { flags: EPHEMERAL } });
      case "organize":
        if (!interaction.guild_id || !hasServerManagementPermission(interaction)) {
          return interactionMessage({ content: "أمر /organize متاح لمديري سيرفر Xpro BOOST فقط." });
        }
        EdgeRuntime.waitUntil(runServerOrganize(interaction, false));
        return json({ type: 5, data: { flags: EPHEMERAL } });
      case "setup":
        if (!interaction.guild_id) return interactionMessage({ content: "أمر /setup يعمل داخل سيرفر Discord فقط." });
        if (!hasServerManagementPermission(interaction)) return interactionMessage({ content: "هذا الأمر مخصص لمن لديه صلاحية Manage Server أو Administrator." });
        return interactionMessage(setupPreview());
      case "audit":
        if (!interaction.guild_id) return interactionMessage({ content: "أمر /audit يعمل داخل سيرفر Discord فقط." });
        if (!hasServerManagementPermission(interaction)) return interactionMessage({ content: "هذا الأمر مخصص لمن لديه صلاحية Manage Server أو Administrator." });
        EdgeRuntime.waitUntil(runServerAudit(interaction));
        return json({ type: 5, data: { flags: EPHEMERAL } });
      case "publish":
        if (!interaction.guild_id) return interactionMessage({ content: "أمر /publish يعمل داخل سيرفر Discord فقط." });
        if (!hasServerManagementPermission(interaction)) return interactionMessage({ content: "هذا الأمر مخصص لمن لديه صلاحية Manage Server أو Administrator." });
        EdgeRuntime.waitUntil(runPublishMenu(interaction));
        return json({ type: 5, data: { flags: EPHEMERAL } });
      case "admin":
        if (!interaction.guild_id || !hasServerManagementPermission(interaction)) return interactionMessage({ content: "أمر /admin متاح لمشرفي السيرفر فقط." });
        return interactionMessage(adminMenu());
      case "control":
        return interactionMessage(await getXproAdminControlMessage(interaction));
      case "stats":
        if (!interaction.guild_id || !hasServerManagementPermission(interaction)) return interactionMessage({ content: "أمر /stats متاح لمشرفي السيرفر فقط." });
        EdgeRuntime.waitUntil(runAdminOverview(interaction));
        return json({ type: 5, data: { flags: EPHEMERAL } });
      case "vip": {
        if (!interaction.guild_id || !hasPermission(interaction, 268435456n)) return interactionMessage({ content: "أمر /vip يتطلب صلاحية Manage Roles." });
        const userId = getCommandUserId(interaction, "member");
        const action = getCommandOption(interaction, "action");
        if (!userId || (action !== "grant" && action !== "revoke")) return interactionMessage({ content: "بيانات أمر /vip غير صالحة." });
        EdgeRuntime.waitUntil(runVipRoleAction(interaction, action === "grant" ? "assign" : "remove", userId));
        return json({ type: 5, data: { flags: EPHEMERAL } });
      }
      case "unban": {
        if (!interaction.guild_id || !hasPermission(interaction, 4n)) return interactionMessage({ content: "أمر /unban يتطلب صلاحية Ban Members." });
        const userId = String(getCommandOption(interaction, "user_id") ?? "").trim();
        if (!isSnowflake(userId)) return interactionMessage({ content: "أدخل Discord User ID صحيحاً (17–20 رقمًا)." });
        const requesterId = String(interaction.member?.user?.id ?? interaction.user?.id ?? "");
        if (!isSnowflake(requesterId)) return interactionMessage({ content: "تعذر التحقق من حساب المشرف." });
        return interactionMessage({
          embeds: [visualCard("⚠️ CONFIRM UNBAN", "هل تريد فعلاً رفع الحظر عن المستخدم؟\n\nDiscord User ID: " + userId, 0xc0392b)],
          components: [row(button("تأكيد رفع الحظر", "xpb_unban_confirm:" + userId + ":" + requesterId, 4), button("إلغاء", "xpb_home"))],
          allowed_mentions: { parse: [] },
        });
      }
      case "announce": {
        if (!interaction.guild_id) return interactionMessage({ content: "أمر /announce يعمل داخل سيرفر Xpro BOOST فقط." });
        if (!(await hasXproAdminPermission(interaction, "broadcast"))) return interactionMessage({ content: "غير مصرح لك بالإعلانات. اربط حسابك بالموقع وتأكد من تفعيل صلاحية broadcast." });
        const messageText = String(getCommandOption(interaction, "message") ?? "");
        if (messageText.trim().length < 3) return interactionMessage({ content: "اكتب نص إعلان لا يقل عن 3 أحرف." });
        EdgeRuntime.waitUntil(runAnnouncement(interaction, messageText));
        return json({ type: 5, data: { flags: EPHEMERAL } });
      }
      case "search": {
        const scope = String(getCommandOption(interaction, "scope") ?? "");
        const permission: XproAdminScope | null = scope === "orders" ? "orders" : scope === "users" ? "users" : null;
        if (!permission) return interactionMessage({ content: "نطاق البحث غير صالح." });
        if (!(await hasXproAdminPermission(interaction, permission))) return interactionMessage({ content: "غير مصرح لك بهذا البحث. اربط حسابك بالموقع وتأكد من تفعيل صلاحية " + permission + "." });
        const query = String(getCommandOption(interaction, "query") ?? "").trim();
        if ((scope !== "orders" && scope !== "users") || query.length < 2 || query.length > 80) {
          return interactionMessage({ content: "بيانات البحث غير صالحة. اختر الطلبات أو العملاء وأدخل كلمتين على الأقل." });
        }
        const destination = scope === "orders" ? "/dashboard/orders" : "/dashboard/users";
        const searchUrl = SITE_URL + destination + "?search=" + encodeURIComponent(query);
        return interactionMessage({
          embeds: [visualCard("🔎 XPRO BOOST • بحث إداري", "تم تجهيز بحث خاص في لوحة الإدارة. افتح الرابط وسجّل الدخول بحساب الإدارة لعرض النتائج.\n\nنوع البحث: " + (scope === "orders" ? "الطلبات" : "العملاء") + "\nعبارة البحث: " + cleanText(query, 80), 0x2980b9)],
          components: [row(linkButton("فتح نتائج البحث الآمنة", searchUrl))],
          allowed_mentions: { parse: [] },
        });
      }
      case "link": {
        if (interaction.guild_id) return interactionMessage({ content: "لأمان رمز الربط، استخدم /link في رسالة خاصة مع بوت Xpro BOOST فقط.", flags: EPHEMERAL });
        const token = String(getCommandOption(interaction, "token") ?? "").trim().toLowerCase();
        const discordId = String(interaction.member?.user?.id ?? interaction.user?.id ?? "");
        if (!/^[0-9a-f]{56}$/.test(token) || !isSnowflake(discordId)) {
          return interactionMessage({ content: "رمز الربط أو حساب Discord غير صالح. أنشئ رمزًا جديدًا من صفحة الربط بالموقع.", flags: EPHEMERAL });
        }
        const supabase = await getSupabaseServiceRole();
        const { data, error } = await supabase.rpc("consume_discord_link_challenge", {
          p_token: token,
          p_discord_id: discordId,
        });
        if (error) {
          console.error("Discord account linking RPC failed:", error.code ?? "unknown");
          return interactionMessage({ content: "تعذر إكمال الربط الآن. أنشئ رمزًا جديدًا وحاول مرة أخرى.", flags: EPHEMERAL });
        }
        if (!data) {
          return interactionMessage({ content: "الرمز منتهي أو مستخدم أو مرتبط بحساب آخر. أنشئ رمزًا جديدًا من الموقع.", flags: EPHEMERAL });
        }
        return interactionMessage({
          content: "✅ تم ربط حساب Discord بحساب Xpro BOOST بنجاح. استخدم نفس حساب الموقع لمتابعة خدماتك وطلباتك.",
          flags: EPHEMERAL,
        });
      }
      case "order": {
        if (interaction.guild_id) return interactionMessage({ content: "لأمان الطلبات، افتح البوت في رسالة خاصة واستخدم /order." });
        const discordId = String(interaction.user?.id ?? interaction.member?.user?.id ?? "");
        return interactionMessage(await getDiscordCheckoutCatalog(discordId, 0));
      }
      case "orders": {
        if (interaction.guild_id) return interactionMessage({ content: "🔒 لحماية خصوصية طلباتك، استخدم /orders في رسالة خاصة مع بوت Xpro BOOST.", flags: EPHEMERAL });
        return interactionMessage(await getDiscordOrderList(interaction, 0));
      }
      case "referral":
        return interactionMessage({
          embeds: [visualCard("📢 YOUR REFERRAL CODE", "كود الإحالة مرتبط بحساب Telegram الخاص بك. افتح بوت Xpro BOOST بنفس حسابك واكتب /referral لعرض الكود ونسبة العمولة ورابط الدعوة والإحالات المسجلة.", 0x16a085)],
          components: [row(linkButton("فتح بوت Xpro BOOST على Telegram", "https://t.me/XproBOOST_Bot"))],
          allowed_mentions: { parse: [] },
        });

      default: return interactionMessage({ content: "الأمر غير معروف. استخدم /menu لفتح القائمة." });
    }
  } catch (error) {
    console.error("Discord interaction failed:", error instanceof Error ? error.name : "unknown error");
    if (interaction.type === 3) return componentResponse(interaction, {
      content: "⚠️ تعذر تحميل هذا القسم حالياً. حاول مرة أخرى بعد قليل.",
      components: [row(button("🔄 إعادة المحاولة", "xpb_catalog", 1), button("🏠 الرئيسية", "xpb_home"))],
      allowed_mentions: { parse: [] },
    });
    return interactionMessage({ content: "حصل خطأ مؤقت أثناء تنفيذ الطلب. حاول مرة أخرى لاحقاً." });
  }
});
