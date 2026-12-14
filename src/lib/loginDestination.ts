import { resolvePrimaryRole, roleHome, type AppRole } from "./roles";

export type LoginAdminAccess = {
  accessLevel: "super_admin" | "limited_admin";
  permissions: Record<string, boolean> | null;
  isActive: boolean;
};

const LIMITED_ADMIN_LANDING_PATHS: Array<[string, string]> = [
  ["dashboard", "/dashboard"],
  ["orders", "/dashboard/orders"],
  ["users", "/dashboard/users"],
  ["support", "/dashboard/chat"],
  ["broadcast", "/dashboard/broadcast"],
  ["analytics", "/dashboard/profits"],
  ["withdrawals", "/dashboard/wallet"],
  ["catalog", "/dashboard/services"],
  ["bots", "/dashboard/bot-control"],
];

/** Resolve the first safe destination after authentication without relying only on legacy user_roles. */
export function resolveLoginDestination(
  roles: readonly (string | null | undefined)[],
  adminAccess: LoginAdminAccess | null,
): string {
  if (adminAccess?.isActive === true) {
    if (adminAccess.accessLevel === "super_admin") return "/dashboard";
    const permissions = adminAccess.permissions ?? {};
    return LIMITED_ADMIN_LANDING_PATHS.find(([scope]) => permissions[scope] === true)?.[1] ?? "/";
  }

  const primaryRole: AppRole | null = resolvePrimaryRole(roles);
  return roleHome(primaryRole ?? "client");
}
