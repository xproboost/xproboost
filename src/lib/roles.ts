export type AppRole = "admin" | "booster" | "client" | "seller" | "employee" | "marketer";

const ROLE_PRIORITY: readonly AppRole[] = [
  "admin",
  "employee",
  "booster",
  "seller",
  "marketer",
  "client",
];

export function resolvePrimaryRole(roles: readonly (string | null | undefined)[]): AppRole | null {
  const assigned = new Set(roles.filter((role): role is string => typeof role === "string"));
  return ROLE_PRIORITY.find((role) => assigned.has(role)) ?? null;
}

export function canAccessRole(role: AppRole | null, allowed: readonly string[]): boolean {
  return role !== null && allowed.includes(role);
}
export function roleHome(role: AppRole | null): string {
  const paths: Record<AppRole, string> = { admin: "/dashboard", client: "/client", booster: "/booster", employee: "/employee", marketer: "/marketer", seller: "/" };
  return role ? paths[role] : "/login";
}
