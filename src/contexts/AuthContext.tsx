import { createContext, useContext, useEffect, useState, useRef, ReactNode } from "react";
import { User, Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { resolveAssignedRoles, resolvePrimaryRole, type AppRole } from "@/lib/roles";
export type { AppRole } from "@/lib/roles";

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  role: AppRole | null;
  roles: AppRole[];
  adminAccess: { accessLevel: "super_admin" | "limited_admin"; permissions: Record<string, boolean>; isActive: boolean } | null;
  adminAccessStatus: "loading" | "ready" | "error";
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  session: null,
  loading: true,
  role: null,
  roles: [],
  adminAccess: null,
  adminAccessStatus: "loading",
  signOut: async () => {},
});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [role, setRole] = useState<AppRole | null>(null);
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [adminAccess, setAdminAccess] = useState<AuthContextType["adminAccess"]>(null);
  const [adminAccessStatus, setAdminAccessStatus] = useState<AuthContextType["adminAccessStatus"]>("loading");
  const roleRequest = useRef(0);

  const fetchRole = async (userId: string, request: number) => {
    type AdminAccessRow = {
      access_level: "super_admin" | "limited_admin";
      permissions: Record<string, boolean> | null;
      is_active: boolean;
    };
    type AdminAccessReader = {
      from: (table: "admin_access") => {
        select: (columns: "access_level, permissions, is_active") => {
          eq: (column: "user_id", value: string) => {
            maybeSingle: () => Promise<{ data: AdminAccessRow | null; error: unknown | null }>;
          };
        };
      };
    };
    const adminAccessReader = supabase as unknown as AdminAccessReader;
    const [roleResult, adminResult] = await Promise.all([
      supabase.from("user_roles").select("role").eq("user_id", userId),
      adminAccessReader.from("admin_access")
        .select("access_level, permissions, is_active")
        .eq("user_id", userId)
        .maybeSingle(),
    ]);

    if (request !== roleRequest.current) return;
    if (roleResult.error) {
      setRole(null);
      setRoles([]);
    } else {
      const assignedRoles = resolveAssignedRoles((roleResult.data || []).map((entry) => entry.role));
      setRoles(assignedRoles);
      setRole(resolvePrimaryRole(assignedRoles));
    }

    // Central admin lookup errors must never fall back to legacy admin privileges.
    if (adminResult.error) {
      setAdminAccess(null);
      setAdminAccessStatus("error");
    } else {
      const row = adminResult.data;
      setAdminAccess(row ? {
        accessLevel: row.access_level,
        permissions: row.permissions ?? {},
        isActive: row.is_active === true,
      } : null);
      setAdminAccessStatus("ready");
    }
    setLoading(false);
  };

  useEffect(() => {
    const hydrate = (session: Session | null) => {
      const request = ++roleRequest.current;
      setSession(session);
      setUser(session?.user ?? null);
      setRole(null);
      setRoles([]);
      setAdminAccess(null);
      setAdminAccessStatus(session?.user ? "loading" : "ready");
      setLoading(!!session?.user);
      if (session?.user) setTimeout(() => { void fetchRole(session.user.id, request); }, 0);
    };
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      hydrate(session);
    });

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (roleRequest.current === 0) hydrate(session);
    });

    return () => { roleRequest.current++; subscription.unsubscribe(); };
  }, []);

  const signOut = async () => {
    await supabase.auth.signOut();
    setRole(null);
    setRoles([]);
    setAdminAccess(null);
    setAdminAccessStatus("ready");
  };

  return (
    <AuthContext.Provider value={{ user, session, loading, role, roles, adminAccess, adminAccessStatus, signOut }}>
      {children}
    </AuthContext.Provider>
  );
};
