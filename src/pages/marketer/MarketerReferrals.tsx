import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import MarketerLayout from "@/components/MarketerLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { motion } from "framer-motion";
import { Users, Loader2, UserPlus } from "lucide-react";

const MarketerReferrals = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [referrals, setReferrals] = useState<any[]>([]);

  useEffect(() => {
    if (!user) return;
    const load = async () => {
      const { data: botUser } = await supabase
        .from("bot_users")
        .select("id")
        .eq("linked_auth_user_id", user.id)
        .single();

      if (botUser) {
        const { data } = await supabase
          .from("referrals")
          .select("*, referred:referred_bot_user_id(username, first_name, user_type, created_at)")
          .eq("referrer_bot_user_id", botUser.id)
          .order("created_at", { ascending: false });
        setReferrals(data || []);
      }
      setLoading(false);
    };
    load();
  }, [user]);

  const typeLabels: Record<string, string> = {
    client: "عميل", booster: "معزز", marketer: "مسوّق", seller: "بائع",
  };

  if (loading) {
    return (
      <MarketerLayout>
        <div className="flex items-center justify-center min-h-[60vh]">
          <Loader2 className="h-10 w-10 animate-spin text-primary" />
        </div>
      </MarketerLayout>
    );
  }

  return (
    <MarketerLayout>
      <div className="space-y-6">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <h1 className="font-display text-3xl font-bold flex items-center gap-2">
            <Users className="h-7 w-7 text-primary" />
            إحالاتي
          </h1>
          <p className="text-muted-foreground mt-1">قائمة الأشخاص الذين سجلوا باستخدام رابطك</p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card className="glass-card border-glow">
            <CardContent className="flex items-center gap-4 p-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-purple-500/10">
                <Users className="h-6 w-6 text-purple-400" />
              </div>
              <div>
                <p className="text-2xl font-display font-bold">{referrals.length}</p>
                <p className="text-sm text-muted-foreground">إجمالي الإحالات</p>
              </div>
            </CardContent>
          </Card>
          <Card className="glass-card border-glow">
            <CardContent className="flex items-center gap-4 p-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gaming-green/10">
                <UserPlus className="h-6 w-6 text-gaming-green" />
              </div>
              <div>
                <p className="text-2xl font-display font-bold">
                  {referrals.filter(r => {
                    const d = new Date(r.created_at);
                    const now = new Date();
                    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
                  }).length}
                </p>
                <p className="text-sm text-muted-foreground">إحالات هذا الشهر</p>
              </div>
            </CardContent>
          </Card>
        </div>

        <Card className="glass-card">
          <CardHeader>
            <CardTitle className="font-display text-xl">قائمة المُحالين</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>الاسم</TableHead>
                  <TableHead>النوع</TableHead>
                  <TableHead>تاريخ التسجيل</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {referrals.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={3} className="text-center py-12 text-muted-foreground">
                      <Users className="h-10 w-10 mx-auto mb-2 opacity-30" />
                      لا توجد إحالات بعد. شارك رابطك لكسب العمولات!
                    </TableCell>
                  </TableRow>
                ) : (
                  referrals.map((r, i) => (
                    <motion.tr
                      key={r.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: i * 0.03 }}
                      className="border-b border-border/30"
                    >
                      <TableCell className="font-medium">
                        {r.referred?.first_name || r.referred?.username || "مستخدم"}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="bg-primary/10 text-primary">
                          {typeLabels[r.referred?.user_type] || r.referred?.user_type || "-"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {new Date(r.created_at).toLocaleDateString("ar")}
                      </TableCell>
                    </motion.tr>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </MarketerLayout>
  );
};

export default MarketerReferrals;
