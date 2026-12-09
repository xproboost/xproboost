import {
  dedupeDiscordCommandDefinitions,
  findLogicalDiscordResources,
  groupLogicalDiscordResources,
  normalizeDiscordResourceName,
  normalizeDiscordRoleName,
} from "./resource-identity.ts";

Deno.test("English and bilingual Arabic channel names share one identity", () => {
  if (normalizeDiscordResourceName("announcements-الإعلانات") !== normalizeDiscordResourceName("announcements-public-3")) {
    throw new Error("Legacy public suffix and bilingual labels should normalize to the same channel identity");
  }
});

Deno.test("bilingual category aliases normalize without erasing Arabic-only names", () => {
  if (normalizeDiscordResourceName("Xpro BOOST | المجتمع") !== normalizeDiscordResourceName("Xpro BOOST Community")) {
    throw new Error("Xpro BOOST category aliases should match");
  }
  if (normalizeDiscordResourceName("القوانين") === normalizeDiscordResourceName("الإعلانات")) {
    throw new Error("Distinct Arabic-only names must remain distinct");
  }
});

Deno.test("numeric game identifiers are preserved", () => {
  if (normalizeDiscordResourceName("game-arena-2025") === normalizeDiscordResourceName("game-arena-2026")) {
    throw new Error("Numbers in resource names must not be stripped");
  }
});

Deno.test("logical channel matching ignores parent category so it can stop duplicate creation", () => {
  const resources = [
    { id: "1", name: "support-الدعم", type: 0, parent_id: "10" },
    { id: "2", name: "general", type: 0, parent_id: "20" },
  ];
  const matches = findLogicalDiscordResources(resources, "support-public", 0);
  if (matches.length !== 1 || String(matches[0].id) !== "1") {
    throw new Error("The same logical channel in another category must be found");
  }
});

Deno.test("duplicate groups include Arabic and English aliases", () => {
  const resources = [
    { id: "1", name: "announcements", type: 0 },
    { id: "2", name: "announcements-الإعلانات", type: 0 },
    { id: "3", name: "القوانين", type: 0 },
  ];
  const groups = groupLogicalDiscordResources(resources, 0);
  if (groups.length !== 1 || groups[0].length !== 2) throw new Error("Expected one duplicate group");
});

Deno.test("command deduplication preserves distinct names and command types", () => {
  const commands = [
    { name: "help", type: 1, description: "old" },
    { name: "help", type: 1, description: "duplicate" },
    { name: "help", type: 2, description: "different type" },
    { name: "catalog", type: 1 },
  ];
  const result = dedupeDiscordCommandDefinitions(commands);
  if (result.length !== 3 || result[0].description !== "old") throw new Error("Unexpected command deduplication result");
});

Deno.test("legacy duplicate category and role suffixes map to their canonical resources", () => {
  if (normalizeDiscordResourceName("Xpro BOOST Community 2") !== normalizeDiscordResourceName("Xpro BOOST")) {
    throw new Error("Legacy numbered community categories should match");
  }
  if (normalizeDiscordRoleName("Xpro Staff Team 2") !== normalizeDiscordRoleName("Xpro Staff | الإدارة")) {
    throw new Error("Legacy Team-suffixed staff roles should match");
  }
});
