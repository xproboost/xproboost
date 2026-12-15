import { describe, expect, it } from "vitest";
import { ADMIN_PERMISSION_SCOPES, canAccessAdminScope, canSeeAdminNavPath, isSuperAdminAccess } from "./adminPermissions";

const activeLimited = {
  accessLevel: "limited_admin" as const,
  permissions: { orders: true, users: false, support: true },
  isActive: true,
};
const owner = {
  accessLevel: "super_admin" as const,
  permissions: {},
  isActive: true,
};

describe("centralized website admin permissions", () => {
  it("defines exactly the canonical nine permission scopes", () => {
    expect(ADMIN_PERMISSION_SCOPES).toEqual([
      "dashboard", "orders", "users", "support",
      "broadcast", "analytics", "withdrawals", "catalog", "bots",
    ]);
  });

  it("allows only explicitly granted scopes for an active Limited Admin", () => {
    expect(canAccessAdminScope(activeLimited, "ready", false, "orders")).toBe(true);
    expect(canAccessAdminScope(activeLimited, "ready", false, "support")).toBe(true);
    for (const scope of ADMIN_PERMISSION_SCOPES.filter((key) => !["orders", "support"].includes(key))) {
      expect(canAccessAdminScope(activeLimited, "ready", false, scope)).toBe(false);
    }
  });

  it("does not allow a legacy admin role to bypass a central Limited Admin record", () => {
    expect(canAccessAdminScope(activeLimited, "ready", true, "users")).toBe(false);
  });

  it("denies inactive central administrators, even if they retain a legacy admin role", () => {
    expect(canAccessAdminScope({ ...owner, isActive: false }, "ready", true, "dashboard")).toBe(false);
  });

  it("fails closed while central access is loading or lookup has failed", () => {
    expect(canAccessAdminScope(null, "loading", true, "dashboard")).toBe(false);
    expect(canAccessAdminScope(null, "error", true, "dashboard")).toBe(false);
  });

  it("preserves legacy admin fallback only when no central record exists", () => {
    expect(canAccessAdminScope(null, "ready", true, "dashboard")).toBe(true);
    expect(canAccessAdminScope(null, "ready", false, "dashboard")).toBe(false);
  });

  it("grants all scopes to an active Super Admin", () => {
    for (const scope of ADMIN_PERMISSION_SCOPES) {
      expect(canAccessAdminScope(owner, "ready", false, scope)).toBe(true);
    }
    expect(isSuperAdminAccess(owner, "ready")).toBe(true);
  });

  it("does not classify Limited Admin as Super Admin", () => {
    expect(isSuperAdminAccess(activeLimited, "ready")).toBe(false);
  });
});


describe("admin navigation visibility", () => {
  it("shows only routes granted to an active Limited Admin", () => {
    expect(canSeeAdminNavPath("/dashboard/orders", activeLimited, "ready", false)).toBe(true);
    expect(canSeeAdminNavPath("/dashboard/disputes", activeLimited, "ready", false)).toBe(true);
    expect(canSeeAdminNavPath("/dashboard/users", activeLimited, "ready", false)).toBe(false);
    expect(canSeeAdminNavPath("/dashboard/admin-access", activeLimited, "ready", false)).toBe(false);
    expect(canSeeAdminNavPath("/dashboard/telegram-admin", activeLimited, "ready", false)).toBe(false);
  });

  it("shows the full admin navigation to an active Super Admin", () => {
    expect(canSeeAdminNavPath("/dashboard/admin-access", owner, "ready", false)).toBe(true);
    expect(canSeeAdminNavPath("/dashboard/telegram-admin", owner, "ready", false)).toBe(true);
    expect(canSeeAdminNavPath("/dashboard/broadcast", owner, "ready", false)).toBe(true);
    expect(canSeeAdminNavPath("/dashboard/bot-control", owner, "ready", false)).toBe(true);
  });

  it("preserves legacy admin navigation only when no central record exists", () => {
    expect(canSeeAdminNavPath("/dashboard/orders", null, "ready", true)).toBe(true);
    expect(canSeeAdminNavPath("/dashboard/orders", null, "error", true)).toBe(false);
  });

  it("hides unknown and unrecognized routes", () => {
    expect(canSeeAdminNavPath("/dashboard/unknown", owner, "ready", false)).toBe(false);
  });
});


describe("Super Admin-only role management navigation", () => {
  it("does not expose role management to a Limited Admin with dashboard scope", () => {
    expect(canSeeAdminNavPath("/dashboard/roles", {
      accessLevel: "limited_admin",
      permissions: { dashboard: true },
      isActive: true,
    }, "ready", false)).toBe(false);
  });

  it("exposes role management to an active Super Admin", () => {
    expect(canSeeAdminNavPath("/dashboard/roles", owner, "ready", false)).toBe(true);
  });

  it("fails closed for role management when central admin lookup fails", () => {
    expect(canSeeAdminNavPath("/dashboard/roles", null, "error", true)).toBe(false);
  });
});
