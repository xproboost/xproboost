export type CentralAdminAccess = {
  access_level: string;
  permissions?: Record<string, unknown> | null;
  is_active: boolean;
};

/**
 * Resolve a centrally managed admin against one exact permission scope.
 * A legacy role is considered only when no central access row exists.
 * Database lookup errors must be handled by callers as a denial.
 */
export function hasScopedAdminAccess(
  access: CentralAdminAccess | null,
  requiredScope: string,
  legacyAdminRole = false,
): boolean {
  if (access) {
    if (access.is_active !== true) return false;
    if (access.access_level === "super_admin") return true;
    return access.access_level === "limited_admin" &&
      access.permissions?.[requiredScope] === true;
  }
  return legacyAdminRole;
}

/** Destructive account operations require an active, explicit Super Admin grant. */
export function isCentralSuperAdmin(
  access: CentralAdminAccess | null,
  lookupFailed = false,
): boolean {
  return !lookupFailed &&
    access !== null &&
    access.is_active === true &&
    access.access_level === "super_admin";
}
