export const ADMIN_PERMISSION_SCOPES = [
  "dashboard",
  "orders",
  "users",
  "support",
  "broadcast",
  "analytics",
  "withdrawals",
  "catalog",
  "bots",
] as const;

export type AdminPermissionScope = (typeof ADMIN_PERMISSION_SCOPES)[number];

export interface CentralAdminAccess {
  accessLevel: "super_admin" | "limited_admin";
  permissions: Record<string, boolean>;
  isActive: boolean;
}

export function canAccessAdminScope(
  access: CentralAdminAccess | null,
  status: "loading" | "ready" | "error",
  legacyAdmin: boolean,
  scope: AdminPermissionScope,
): boolean {
  if (status !== "ready") return false;
  // A central record is authoritative, including inactive records.
  if (access) {
    if (!access.isActive) return false;
    if (access.accessLevel === "super_admin") return true;
    return access.accessLevel === "limited_admin" && access.permissions[scope] === true;
  }
  // Preserve legacy administrator accounts only when no central record exists.
  return legacyAdmin;
}

export function isSuperAdminAccess(
  access: CentralAdminAccess | null,
  status: "loading" | "ready" | "error",
): boolean {
  return status === "ready" && access?.isActive === true && access.accessLevel === "super_admin";
}


const ADMIN_NAV_SCOPE_BY_PATH: Record<string, AdminPermissionScope | "super_admin"> = {
  "/dashboard": "dashboard",
  "/dashboard/orders": "orders",
  "/dashboard/packages": "catalog",
  "/dashboard/games": "catalog",
  "/dashboard/users": "users",
  "/dashboard/broadcast": "broadcast",
  "/dashboard/services": "catalog",
  "/dashboard/calculator": "analytics",
  "/dashboard/profits": "analytics",
  "/dashboard/modifiers": "catalog",
  "/dashboard/discounts": "catalog",
  "/dashboard/coupons": "catalog",
  "/dashboard/gamification": "catalog",
  "/dashboard/leaderboard": "analytics",
  "/dashboard/wallet": "withdrawals",
  "/dashboard/marketplace": "catalog",
  "/dashboard/auctions": "catalog",
  "/dashboard/disputes": "support",
  "/dashboard/ai-engine": "analytics",
  "/dashboard/chat": "support",
  "/dashboard/roles": "super_admin",
  "/dashboard/admin-access": "super_admin",
  "/dashboard/telegram-admin": "super_admin",
  "/dashboard/marketers": "users",
  "/dashboard/kyc": "users",
  "/dashboard/activity-logs": "analytics",
  "/dashboard/ratings": "analytics",
  "/dashboard/payment-methods": "catalog",
  "/dashboard/bot-control": "bots",
};

/** Mirrors ProtectedRoute authorization when deciding which admin links to display. */
export function canSeeAdminNavPath(
  path: string,
  access: CentralAdminAccess | null,
  status: "loading" | "ready" | "error",
  legacyAdmin: boolean,
): boolean {
  const required = ADMIN_NAV_SCOPE_BY_PATH[path];
  if (!required) return false;
  if (required === "super_admin") return isSuperAdminAccess(access, status);
  return canAccessAdminScope(access, status, legacyAdmin, required);
}
