import { describe, expect, it } from "vitest";
import { resolvePrimaryRole } from "./roles";

describe("resolvePrimaryRole", () => {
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
