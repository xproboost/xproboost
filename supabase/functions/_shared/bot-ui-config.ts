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


export type TelegramButtonLike = { callback_data?: string; text?: string };
export type DiscordButtonLike = { custom_id?: string; label?: string };
export type DiscordActionRowLike<T extends DiscordButtonLike> = { components: T[] };

export function applyTelegramButtonOverridesToKeyboard<T extends TelegramButtonLike>(
  keyboard: { inline_keyboard: T[][] },
  overrides: ReadonlyMap<string, PublishedButtonOverride>,
): { inline_keyboard: T[][] } {
  const originalRows = keyboard.inline_keyboard;
  const entries = originalRows.flatMap((items, rowIndex) => items.map((item, columnIndex) => ({
    item, rowIndex, columnIndex, override: overrides.get(String(item.callback_data ?? "")),
  })));
  const canReorder = entries.length > 1 && entries.every((entry) => Number.isInteger(entry.override?.order));
  const ordered = canReorder
    ? [...entries].sort((a, b) => (a.override!.order! - b.override!.order!) || (a.rowIndex - b.rowIndex) || (a.columnIndex - b.columnIndex))
    : entries;
  const active = ordered.flatMap(({ item, override }) => {
    if (override && !override.enabled) return [];
    return [override ? { ...item, text: override.label } : item];
  });
  if (!canReorder) {
    const rows = originalRows.map((items) => items.flatMap((item) => {
      const override = overrides.get(String(item.callback_data ?? ""));
      if (override && !override.enabled) return [];
      return [override ? { ...item, text: override.label } : item];
    })).filter((items) => items.length > 0);
    return { inline_keyboard: rows };
  }
  const rows: T[][] = [];
  let offset = 0;
  for (const originalRow of originalRows) {
    if (offset >= active.length) break;
    const width = Math.max(1, originalRow.length);
    rows.push(active.slice(offset, offset + width));
    offset += width;
  }
  while (offset < active.length) {
    rows.push(active.slice(offset, offset + 2));
    offset += 2;
  }
  return { inline_keyboard: rows.filter((items) => items.length > 0) };
}

export function applyDiscordButtonOverridesToRows<T extends DiscordButtonLike, R extends DiscordActionRowLike<T>>(
  rows: R[],
  overrides: ReadonlyMap<string, PublishedButtonOverride>,
): R[] {
  const configuredRows = rows.map((actionRow, index) => {
    const components = actionRow.components.flatMap((component) => {
      const override = overrides.get(String(component.custom_id ?? ""));
      if (override && !override.enabled) return [];
      return [override ? { ...component, label: override.label } : component];
    });
    const orders = components
      .map((component) => overrides.get(String(component.custom_id ?? ""))?.order)
      .filter((order): order is number => Number.isInteger(order));
    return { actionRow: { ...actionRow, components } as R, index, order: orders.length ? Math.min(...orders) : null };
  }).filter((entry) => entry.actionRow.components.length > 0);
  const sortableRows = configuredRows.filter((entry) => entry.order !== null);
  if (sortableRows.length > 1) {
    const sortedRows = [...sortableRows].sort((a, b) => a.order! - b.order! || a.index - b.index);
    let cursor = 0;
    for (let index = 0; index < configuredRows.length; index++) {
      if (configuredRows[index].order !== null) configuredRows[index] = sortedRows[cursor++];
    }
  }
  return configuredRows.map((entry) => entry.actionRow);
}
