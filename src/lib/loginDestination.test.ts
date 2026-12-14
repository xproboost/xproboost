import { describe, expect, it } from "vitest";
import { resolveLoginDestination } from "./loginDestination";

describe("resolveLoginDestination", () => {
  it("routes an active central Super Admin to the admin dashboard without a legacy role", () => {
    expect(resolveLoginDestination([], {
      accessLevel: "super_admin",
      permissions: {},
      isActive: true,
    })).toBe("/dashboard");
  });

  it("routes a Limited Admin to the first granted scope instead of the client area", () => {
    expect(resolveLoginDestination(["client"], {
      accessLevel: "limited_admin",
      permissions: { orders: true, users: false },
      isActive: true,
    })).toBe("/dashboard/orders");
  });

  it("routes an analytics-only Limited Admin to an analytics-protected page", () => {
    expect(resolveLoginDestination([], {
      accessLevel: "limited_admin",
      permissions: { analytics: true },
      isActive: true,
    })).toBe("/dashboard/profits");
  });

  it("does not grant an inactive central admin access based on the central record", () => {
    expect(resolveLoginDestination(["client"], {
      accessLevel: "super_admin",
      permissions: {},
      isActive: false,
    })).toBe("/client");
  });

  it("preserves normal role-based destinations for non-admin accounts", () => {
    expect(resolveLoginDestination(["booster"], null)).toBe("/booster");
    expect(resolveLoginDestination(["client"], null)).toBe("/client");
  });

  it("does not send a Limited Admin with no granted scopes into a protected admin route", () => {
    expect(resolveLoginDestination([], {
      accessLevel: "limited_admin",
      permissions: {},
      isActive: true,
    })).toBe("/");
  });
});
