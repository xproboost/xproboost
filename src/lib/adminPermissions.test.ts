import { describe, expect, it } from "vitest";
import { ADMIN_PERMISSION_SCOPES, canAccessAdminScope, isSuperAdminAccess } from "./adminPermissions";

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
  it("defines exactly the canonical eight permission scopes", () => {
    expect(ADMIN_PERMISSION_SCOPES).toEqual([
      "dashboard", "orders", "users", "support",
      "broadcast", "analytics", "withdrawals", "catalog",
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
