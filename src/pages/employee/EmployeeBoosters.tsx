import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import EmployeeLayout from "@/components/EmployeeLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { UserCheck, Search, Trophy, Star } from "lucide-react";
import { motion } from "framer-motion";

const EmployeeBoosters = () => {
  const [boosters, setBoosters] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchBoosters = async () => {
      // Get gamification data with user info
      const { data } = await supabase
        .from("booster_gamification")
        .select("*, bot_users(username, first_name, last_name, telegram_id, is_blocked)")
        .order("xp", { ascending: false });

      setBoosters(data || []);
      setLoading(false);
    };
    fetchBoosters();
  }, []);

  const filtered = boosters.filter(b => {
    const name = `${b.bot_users?.username || ""} ${b.bot_users?.first_name || ""} ${b.bot_users?.last_name || ""}`.toLowerCase();
    return name.includes(search.toLowerCase());
  });

  const badgeLabels: Record<string, string> = {
    bronze: "برونزي",
    silver: "فضي",
    gold: "ذهبي",
    platinum: "بلاتيني",
    diamond: "ماسي",
  };

  const badgeColors: Record<string, string> = {
    bronze: "bg-orange-500/20 text-orange-400",
    silver: "bg-gray-400/20 text-gray-300",
    gold: "bg-yellow-500/20 text-yellow-400",
    platinum: "bg-cyan-500/20 text-cyan-400",
    diamond: "bg-purple-500/20 text-purple-400",
  };

  return (
    <EmployeeLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <h1 className="font-display text-2xl font-bold flex items-center gap-2">
            <UserCheck className="h-6 w-6 text-primary" />
            المعززين
          </h1>
          <div className="relative w-64">
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="بحث عن معزز..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="pr-9 bg-secondary/50"
            />
          </div>
        </div>

        {/* Top 3 Boosters */}
        {filtered.length >= 1 && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {filtered.slice(0, 3).map((b, i) => (
              <motion.div key={b.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }}>
                <Card className="glass-card border-glow">
                  <CardContent className="flex items-center gap-4 p-4">
                    <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${i === 0 ? "bg-yellow-500/20" : i === 1 ? "bg-gray-400/20" : "bg-orange-500/20"}`}>
                      <Trophy className={`h-6 w-6 ${i === 0 ? "text-yellow-400" : i === 1 ? "text-gray-300" : "text-orange-400"}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-display font-bold truncate">{b.bot_users?.username || b.bot_users?.first_name || "معزز"}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <Badge variant="outline" className={badgeColors[b.badge] || ""}>{badgeLabels[b.badge] || b.badge}</Badge>
                        <span className="text-xs text-muted-foreground">XP: {b.xp}</span>
                      </div>
                    </div>
                    <span className="text-2xl font-display font-bold text-primary">#{i + 1}</span>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        )}

        <Card className="glass-card">
          <CardHeader>
            <CardTitle className="font-display text-lg">قائمة المعززين ({filtered.length})</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {loading ? (
              <div className="flex justify-center py-12">
                <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>المعزز</TableHead>
                    <TableHead>الشارة</TableHead>
                    <TableHead>المستوى</TableHead>
                    <TableHead>XP</TableHead>
                    <TableHead>الطلبات المكتملة</TableHead>
                    <TableHead>الأرباح</TableHead>
                    <TableHead>الحالة</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center text-muted-foreground py-8">لا يوجد معززين</TableCell>
                    </TableRow>
                  ) : filtered.map(b => (
                    <TableRow key={b.id}>
                      <TableCell className="font-medium">{b.bot_users?.username || b.bot_users?.first_name || "—"}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className={badgeColors[b.badge] || ""}>{badgeLabels[b.badge] || b.badge}</Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <Star className="h-3 w-3 text-yellow-400" />
                          <span className="font-display font-bold">{b.level}</span>
                        </div>
                      </TableCell>
                      <TableCell className="font-display">{b.xp}</TableCell>
                      <TableCell>{b.total_orders_completed}</TableCell>
                      <TableCell className="font-display font-bold text-primary">${b.total_earnings}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className={b.bot_users?.is_blocked ? "bg-red-500/20 text-red-400" : "bg-green-500/20 text-green-400"}>
                          {b.bot_users?.is_blocked ? "محظور" : "نشط"}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </EmployeeLayout>
  );
};

export default EmployeeBoosters;
