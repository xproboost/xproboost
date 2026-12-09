import { describe, expect, it } from "vitest";
import { primaryNav, secondaryNav, type RoleKey } from "./mobileNav";

describe("mobile navigation", () => {
  const roles: RoleKey[] = ["admin", "client", "booster", "employee", "marketer"];

  it.each(roles)("does not repeat a primary destination in the More drawer for %s", (role) => {
    const primaryPaths = new Set(primaryNav[role].map((item) => item.path));
    const secondaryPaths = secondaryNav[role].map((item) => item.path);

    expect(new Set(secondaryPaths).size).toBe(secondaryPaths.length);
    expect(secondaryPaths.some((path) => primaryPaths.has(path))).toBe(false);
  });

  it("does not show a client wallet shortcut until a dedicated wallet route exists", () => {
    expect(secondaryNav.client).toEqual([]);
  });
});
