import { hasScopedAdminAccess, isCentralSuperAdmin } from "./admin-auth.ts";

Deno.test("Super Admin receives every requested scope", () => {
  const access = { access_level: "super_admin", is_active: true, permissions: {} };
  for (const scope of ["orders", "analytics", "users", "broadcast"]) {
    if (!hasScopedAdminAccess(access, scope, false)) throw new Error("Super Admin denied: " + scope);
  }
});

Deno.test("Limited Admin receives only explicitly granted scopes", () => {
  const access = { access_level: "limited_admin", is_active: true, permissions: { orders: true, analytics: false } };
  if (!hasScopedAdminAccess(access, "orders", false)) throw new Error("Granted orders scope was denied");
  if (hasScopedAdminAccess(access, "analytics", true)) throw new Error("Legacy role widened a centrally managed account");
  if (hasScopedAdminAccess(access, "users", true)) throw new Error("Unassigned users scope was granted");
});

Deno.test("Inactive central access denies even when a legacy admin role exists", () => {
  const access = { access_level: "super_admin", is_active: false, permissions: {} };
  if (hasScopedAdminAccess(access, "orders", true)) throw new Error("Inactive central access was bypassed");
});

Deno.test("Legacy admin fallback applies only when no central row exists", () => {
  if (!hasScopedAdminAccess(null, "orders", true)) throw new Error("Legacy admin fallback unexpectedly denied");
  if (hasScopedAdminAccess(null, "orders", false)) throw new Error("Non-admin legacy user was granted");
});

Deno.test("Destructive account management requires an active central Super Admin", () => {
  if (!isCentralSuperAdmin({ access_level: "super_admin", is_active: true })) throw new Error("Active Super Admin denied");
  if (isCentralSuperAdmin({ access_level: "limited_admin", is_active: true, permissions: { users: true } })) throw new Error("Limited Admin allowed to delete users");
  if (isCentralSuperAdmin({ access_level: "super_admin", is_active: false })) throw new Error("Inactive Super Admin allowed");
  if (isCentralSuperAdmin(null)) throw new Error("Legacy admin allowed to delete users");
  if (isCentralSuperAdmin(null, true)) throw new Error("Lookup failure allowed destructive access");
});

Deno.test("AI engine maps each operation to its central permission scope", async () => {
  const source = await Deno.readTextFile(new URL("../ai-engine/index.ts", import.meta.url));
  if (!source.includes('action === "match_booster" ? "orders" : "analytics"')) {
    throw new Error("AI engine must map booster matching to orders and fraud scan to analytics");
  }
  if (!source.includes("hasScopedAdminAccess(centralAccess, requiredScope, legacyAdminRole)")) {
    throw new Error("AI engine must enforce the resolved central scope");
  }
  if (source.includes('rpc("has_role"')) {
    throw new Error("AI engine must not use the legacy broad admin role RPC");
  }
});

Deno.test("manage-users destructive action requires central Super Admin and preserves referral earnings", async () => {
  const source = await Deno.readTextFile(new URL("../manage-users/index.ts", import.meta.url));
  if (!source.includes("isCentralSuperAdmin(centralAccess, !!accessError)")) {
    throw new Error("manage-users must require an active central Super Admin");
  }
  if (source.includes('.from("user_roles")')) {
    throw new Error("manage-users must not authorize destructive deletion through legacy roles");
  }
  if (!source.includes('from("referral_earnings").select("id")')) {
    throw new Error("manage-users must preserve referral earnings before account deletion");
  }
});
