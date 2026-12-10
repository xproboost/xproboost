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
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  session: null,
  loading: true,
  role: null,
  roles: [],
  signOut: async () => {},
});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [role, setRole] = useState<AppRole | null>(null);
  const [roles, setRoles] = useState<AppRole[]>([]);
  const roleRequest = useRef(0);

  const fetchRole = async (userId: string, request: number) => {
    const { data, error } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userId);

    if (request !== roleRequest.current) return;
    if (error) {
      setRole(null);
      setRoles([]);
      setLoading(false);
      return;
    }

    const assignedRoles = resolveAssignedRoles((data || []).map((entry) => entry.role));
    setRoles(assignedRoles);
    setRole(resolvePrimaryRole(assignedRoles));
    setLoading(false);
  };

  useEffect(() => {
    const hydrate = (session: Session | null) => {
      const request = ++roleRequest.current;
      setSession(session);
      setUser(session?.user ?? null);
      setRole(null);
      setRoles([]);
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
  };

  return (
    <AuthContext.Provider value={{ user, session, loading, role, roles, signOut }}>
      {children}
    </AuthContext.Provider>
  );
};
