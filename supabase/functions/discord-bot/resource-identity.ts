export type DiscordNamedResource = {
  id?: string | number;
  name?: string;
  type?: number;
  parent_id?: string | number | null;
  permission_overwrites?: unknown[];
};

export function normalizeDiscordResourceName(value: unknown): string {
  let name = String(value ?? "").normalize("NFKC").toLowerCase().trim();
  name = name.replace(/[\u064B-\u065F\u0670]/g, "");
  const pipe = name.indexOf("|");
  if (pipe > 0 && /[a-z0-9]/i.test(name.slice(0, pipe))) {
    name = name.slice(0, pipe).trim();
  }
  name = name.replace(/(?:[-_\s]+(?:public|private))(?:[-_\s]*\d+)?$/i, "");
  if (/[a-z0-9]/i.test(name)) {
    name = name.replace(/[\u0600-\u06FF]/g, "");
  }
  name = name.replace(/[^a-z0-9\u0600-\u06FF]/g, "");
  if (/^xproboostcommunity\d*$/.test(name)) name = "xproboost";
  if (/^staffareaprivate\d*$/.test(name)) name = "staffarea";
  return name;
}

export function normalizeDiscordRoleName(value: unknown): string {
  const name = normalizeDiscordResourceName(value);
  if (/^xpro(staff|support|community|member)team\d+$/.test(name)) {
    return name.replace(/team\d+$/, "");
  }
  return name;
}

export function findLogicalDiscordResources<T extends DiscordNamedResource>(
  resources: T[],
  name: string,
  type: number,
): T[] {
  const key = normalizeDiscordResourceName(name);
  if (!key) return [];
  return resources.filter((resource) =>
    Number(resource.type) === Number(type) &&
    normalizeDiscordResourceName(resource.name) === key
  );
}

export function groupLogicalDiscordResources<T extends DiscordNamedResource>(
  resources: T[],
  type: number,
): T[][] {
  const groups = new Map<string, T[]>();
  for (const resource of resources) {
    if (Number(resource.type) !== Number(type)) continue;
    const key = normalizeDiscordResourceName(resource.name);
    if (!key) continue;
    const group = groups.get(key) ?? [];
    group.push(resource);
    groups.set(key, group);
  }
  return [...groups.values()].filter((group) => group.length > 1);
}

export function dedupeDiscordCommandDefinitions<T extends { name?: unknown; type?: unknown }>(
  commands: T[],
): T[] {
  const seen = new Set<string>();
  const result: T[] = [];
  for (const command of commands) {
    const name = String(command.name ?? "").trim().toLowerCase();
    if (!name) continue;
    const type = Number(command.type ?? 1);
    const key = type + ":" + name;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(command);
  }
  return result;
}
