export type PublishedButtonOverride = { id: string; label: string; enabled: boolean; order?: number };

const ALLOWED_ACTIONS: Record<"telegram" | "discord", ReadonlySet<string>> = {
  telegram: new Set([
    "menu_new_order","menu_my_orders","menu_client_wallet","menu_chat","menu_services",
    "menu_marketplace","menu_settings","menu_help","menu_my_games","menu_achievements",
    "menu_wallet","menu_auctions","menu_kyc_status","menu_my_referrals",
    "menu_referral_earnings","menu_sell_account","admin_panel",
  ]),
  discord: new Set(["xpb_catalog","xpb_help","xpb_ticket","xpb_admin","xpb_preferences","xpb_workspace"]),
};

export async function getPublishedButtonOverrides(
  client: any,
  platform: "telegram" | "discord",
): Promise<Map<string, PublishedButtonOverride>> {
  try {
    const { data, error } = await client.from("bot_ui_configurations")
      .select("published_config").eq("platform", platform).maybeSingle();
    if (error || !data?.published_config || typeof data.published_config !== "object") return new Map();
    const buttons = Array.isArray(data.published_config.buttons) ? data.published_config.buttons : [];
    const result = new Map<string, PublishedButtonOverride>();
    for (const item of buttons.slice(0, 40)) {
      if (!item || typeof item !== "object") continue;
      const id = String(item.id ?? "");
      const label = String(item.label ?? "").trim();
      if (!ALLOWED_ACTIONS[platform].has(id) || !label || label.length > 64 || typeof item.enabled !== "boolean") continue;
      const order = Number.isInteger(item.order) ? Number(item.order) : undefined;
      result.set(id, { id, label, enabled: item.enabled, ...(order === undefined ? {} : { order }) });
    }
    return result;
  } catch {
    // Published customization is optional; preserve the canonical hard-coded menu on any read failure.
    return new Map();
  }
}

export type PublishedCommandOverride = { id: string; description: string; enabled: boolean };

const ALLOWED_COMMANDS: Record<"telegram" | "discord", ReadonlySet<string>> = {
  telegram: new Set(["menu","help","referral","status"]),
  discord: new Set(["help","catalog","menu","preferences","workspace","support","control","stats"]),
};

export async function getPublishedCommandOverrides(
  client: any,
  platform: "telegram" | "discord",
): Promise<Map<string, PublishedCommandOverride>> {
  try {
    const { data, error } = await client.from("bot_ui_configurations")
      .select("published_config").eq("platform", platform).maybeSingle();
    if (error || !data?.published_config || typeof data.published_config !== "object") return new Map();
    const commands = Array.isArray(data.published_config.commands) ? data.published_config.commands : [];
    const result = new Map<string, PublishedCommandOverride>();
    for (const item of commands.slice(0, 40)) {
      if (!item || typeof item !== "object") continue;
      const id = String(item.id ?? "");
      const description = String(item.description ?? "").trim();
      if (!ALLOWED_COMMANDS[platform].has(id) || !description || description.length > 100 || typeof item.enabled !== "boolean") continue;
      result.set(id, { id, description, enabled: item.enabled });
    }
    return result;
  } catch {
    return new Map();
  }
}
