export const ADMIN_PERMISSION_SCOPES = [
  "dashboard",
  "orders",
  "users",
  "support",
  "broadcast",
  "analytics",
  "withdrawals",
  "catalog",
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
