import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "@/hooks/use-toast";
import { Shield, Users, Loader2, Search } from "lucide-react";
import { motion } from "framer-motion";

const roleLabels: Record<string, string> = {
  admin: "مدير",
  employee: "موظف",
  booster: "معزز",
  client: "عميل",
  seller: "بائع",
  marketer: "مسوّق",
};

const roleColors: Record<string, string> = {
  admin: "bg-primary/20 text-primary",
  employee: "bg-blue-500/20 text-blue-400",
  booster: "bg-gaming-green/20 text-gaming-green",
  client: "bg-yellow-500/20 text-yellow-400",
  seller: "bg-purple-500/20 text-purple-400",
  marketer: "bg-orange-500/20 text-orange-400",
};

type UserWithRole = {
  user_id: string;
  display_name: string | null;
  role: string;
  role_id: string;
  created_at: string;
};

const RoleManagement = () => {
  const [users, setUsers] = useState<UserWithRole[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const fetchUsers = async () => {
    setLoading(true);
    // Get all profiles
    const { data: profiles } = await supabase
      .from("profiles")
      .select("user_id, display_name, created_at")
      .order("created_at", { ascending: false });

    // Get all roles
    const { data: roles } = await supabase
      .from("user_roles")
      .select("id, user_id, role");

    if (profiles && roles) {
      const merged = profiles.map((p) => {
        const userRole = roles.find((r) => r.user_id === p.user_id);
        return {
          user_id: p.user_id,
          display_name: p.display_name,
          role: userRole?.role || "client",
          role_id: userRole?.id || "",
          created_at: p.created_at,
        };
      });
      setUsers(merged);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const changeRole = async (user: UserWithRole, newRole: string) => {
    setUpdatingId(user.user_id);
    try {
      if (user.role_id) {
        // Update existing role
        const { error } = await supabase
          .from("user_roles")
          .update({ role: newRole as any })
          .eq("id", user.role_id);
        if (error) throw error;
      } else {
        // Insert new role
        const { error } = await supabase
          .from("user_roles")
          .insert({ user_id: user.user_id, role: newRole as any });
        if (error) throw error;
      }

      toast({
        title: "تم تحديث الدور",
        description: `تم تغيير دور ${user.display_name || "المستخدم"} إلى ${roleLabels[newRole]}`,
      });
      fetchUsers();
    } catch (error: any) {
      toast({ title: "خطأ", description: error.message, variant: "destructive" });
    } finally {
      setUpdatingId(null);
    }
  };

  const filtered = users.filter((u) =>
    (u.display_name || "").toLowerCase().includes(search.toLowerCase())
  );

  const stats = {
    total: users.length,
    admins: users.filter((u) => u.role === "admin").length,
    employees: users.filter((u) => u.role === "employee").length,
    boosters: users.filter((u) => u.role === "booster").length,
    clients: users.filter((u) => u.role === "client").length,
    marketers: users.filter((u) => u.role === "marketer").length,
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="font-display text-3xl font-bold flex items-center gap-2">
              <Shield className="h-7 w-7 text-primary" />
              إدارة الأدوار
            </h1>
            <p className="text-muted-foreground">تعيين وتغيير أدوار المستخدمين في المنصة</p>
          </div>
          <div className="relative w-64">
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="بحث بالاسم..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pr-9 bg-secondary/50 border-border/50"
            />
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          {[
            { label: "الكل", value: stats.total, color: "text-foreground" },
            { label: "مدراء", value: stats.admins, color: "text-primary" },
            { label: "موظفين", value: stats.employees, color: "text-blue-400" },
            { label: "معززين", value: stats.boosters, color: "text-gaming-green" },
            { label: "عملاء", value: stats.clients, color: "text-yellow-400" },
            { label: "مسوّقين", value: stats.marketers, color: "text-orange-400" },
          ].map((s, i) => (
            <motion.div
              key={s.label}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
            >
              <Card className="border-border/30 bg-card/60">
                <CardContent className="p-3 text-center">
                  <p className={`text-2xl font-bold font-display ${s.color}`}>{s.value}</p>
                  <p className="text-xs text-muted-foreground">{s.label}</p>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>

        {/* Table */}
        <Card className="border-border/50 bg-card/80">
          <CardContent className="p-0">
            {loading ? (
              <div className="flex items-center justify-center py-16">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>الاسم</TableHead>
                    <TableHead>الدور الحالي</TableHead>
                    <TableHead>تغيير الدور</TableHead>
                    <TableHead>تاريخ التسجيل</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center py-8 text-muted-foreground">
                        <Users className="h-8 w-8 mx-auto mb-2 opacity-50" />
                        لا يوجد مستخدمين
                      </TableCell>
                    </TableRow>
                  ) : (
                    filtered.map((user, i) => (
                      <motion.tr
                        key={user.user_id}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: i * 0.02 }}
                        className="border-b border-border/30 hover:bg-muted/30 transition-colors"
                      >
                        <TableCell className="font-medium">
                          {user.display_name || "بدون اسم"}
                        </TableCell>
                        <TableCell>
                          <Badge className={roleColors[user.role] || "bg-muted"}>
                            {roleLabels[user.role] || user.role}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Select
                              value={user.role}
                              onValueChange={(val) => changeRole(user, val)}
                              disabled={updatingId === user.user_id}
                            >
                              <SelectTrigger className="w-32 bg-secondary/50 border-border/50">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="admin">مدير</SelectItem>
                                <SelectItem value="employee">موظف</SelectItem>
                                <SelectItem value="booster">معزز</SelectItem>
                                <SelectItem value="client">عميل</SelectItem>
                                <SelectItem value="seller">بائع</SelectItem>
                                <SelectItem value="marketer">مسوّق</SelectItem>
                              </SelectContent>
                            </Select>
                            {updatingId === user.user_id && (
                              <Loader2 className="h-4 w-4 animate-spin text-primary" />
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {new Date(user.created_at).toLocaleDateString("ar")}
                        </TableCell>
                      </motion.tr>
                    ))
                  )}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default RoleManagement;
