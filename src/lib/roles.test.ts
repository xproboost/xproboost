import { describe, expect, it } from "vitest";
import { resolvePrimaryRole, canAccessRole, roleHome } from "./roles";

describe("resolvePrimaryRole", () => {
  it("denies admin routes to every non-admin role and unassigned users", () => {
    for (const role of [null, "client", "booster", "seller", "employee", "marketer"] as const) expect(canAccessRole(role, ["admin"])).toBe(false);
    expect(canAccessRole("admin", ["admin"])).toBe(true);
  });
  it("sellers denied admin access never redirect back into the admin guard", () => {
    expect(roleHome("seller")).toBe("/");
    expect(roleHome(null)).toBe("/login");
  });
  it("returns null when no recognized role is assigned", () => {
    expect(resolvePrimaryRole([])).toBeNull();
    expect(resolvePrimaryRole(["unknown", null, undefined])).toBeNull();
  });

  it("returns the only assigned role", () => {
    expect(resolvePrimaryRole(["client"])).toBe("client");
  });

  it("prefers the highest privilege role deterministically when multiple roles exist", () => {
    expect(resolvePrimaryRole(["client", "booster", "admin"])).toBe("admin");
    expect(resolvePrimaryRole(["client", "booster", "employee"])).toBe("employee");
  });

  it("ignores duplicate roles", () => {
    expect(resolvePrimaryRole(["booster", "booster", "client"])).toBe("booster");
  });
});
