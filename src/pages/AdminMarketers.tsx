import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { motion } from "framer-motion";
import { toast } from "@/hooks/use-toast";
import {
  Megaphone,
  Users,
  DollarSign,
  TrendingUp,
  Loader2,
  Pencil,
  Search,
  Link2,
  Copy,
  UserCheck,
  UserX,
} from "lucide-react";
import { useCurrency } from "@/hooks/useCurrency";

interface Marketer {
  id: string;
  telegram_id: number;
  first_name: string | null;
  last_name: string | null;
  username: string | null;
  is_blocked: boolean;
  linked_auth_user_id: string | null;
  has_marketer_role: boolean;
  created_at: string;
  referral_code?: {
    id: string;
    code: string;
    commission_rate: number;
    is_active: boolean;
  } | null;
  referral_count?: number;
  total_earnings?: number;
}

const AdminMarketers = () => {
  const { format } = useCurrency();
  const [loading, setLoading] = useState(true);
  const [marketers, setMarketers] = useState<Marketer[]>([]);
  const [search, setSearch] = useState("");
  const [editingMarketer, setEditingMarketer] = useState<Marketer | null>(null);
  const [editRate, setEditRate] = useState("");
  const [editActive, setEditActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [stats, setStats] = useState({
    totalMarketers: 0,
    activeMarketers: 0,
    totalReferrals: 0,
    totalEarnings: 0,
  });

  useEffect(() => {
    loadMarketers();
  }, []);

  const loadMarketers = async () => {
    setLoading(true);

    // Get all marketer bot_users
    const { data: botUsers } = await supabase
      .from("bot_users")
      .select("*")
      .eq("user_type", "marketer")
      .order("created_at", { ascending: false });

    if (!botUsers?.length) {
      setMarketers([]);
      setLoading(false);
      return;
    }

    const ids = botUsers.map((u) => u.id);
    const linkedAuthIds = botUsers
      .map((u) => u.linked_auth_user_id)
      .filter((userId): userId is string => Boolean(userId));
    const { data: marketerRoles, error: rolesError } = linkedAuthIds.length
      ? await supabase.from("user_roles").select("user_id").eq("role", "marketer").in("user_id", linkedAuthIds)
      : { data: [], error: null };
    if (rolesError) {
      toast({ title: "تعذر التحقق من اعتماد المسوقين", description: rolesError.message, variant: "destructive" });
    }
    const approvedMarketerIds = new Set((marketerRoles || []).map((role) => role.user_id));

    // Get referral codes
    const { data: codes } = await supabase
      .from("referral_codes")
      .select("*")
      .in("bot_user_id", ids);

    // Get referral counts
    const { data: referrals } = await supabase
      .from("referrals")
      .select("referrer_bot_user_id")
      .in("referrer_bot_user_id", ids);

    // Get earnings
    const { data: earnings } = await supabase
      .from("referral_earnings")
      .select("referrer_bot_user_id, amount")
      .in("referrer_bot_user_id", ids);

    const codeMap = new Map(
      (codes || []).map((c) => [c.bot_user_id, c])
    );
    const refCountMap = new Map<string, number>();
    (referrals || []).forEach((r) => {
      refCountMap.set(
        r.referrer_bot_user_id,
        (refCountMap.get(r.referrer_bot_user_id) || 0) + 1
      );
    });
    const earningsMap = new Map<string, number>();
    (earnings || []).forEach((e) => {
      earningsMap.set(
        e.referrer_bot_user_id,
        (earningsMap.get(e.referrer_bot_user_id) || 0) + (e.amount || 0)
      );
    });

    const enriched: Marketer[] = botUsers.map((u) => ({
      ...u,
      referral_code: codeMap.get(u.id) || null,
      has_marketer_role: Boolean(u.linked_auth_user_id && approvedMarketerIds.has(u.linked_auth_user_id)),
      referral_count: refCountMap.get(u.id) || 0,
      total_earnings: earningsMap.get(u.id) || 0,
    }));

    setMarketers(enriched);

    const totalEarnings = enriched.reduce(
      (s, m) => s + (m.total_earnings || 0),
      0
    );
    const totalRefs = enriched.reduce(
      (s, m) => s + (m.referral_count || 0),
      0
    );
    setStats({
      totalMarketers: enriched.length,
      activeMarketers: enriched.filter(
        (m) => m.has_marketer_role && m.referral_code?.is_active && !m.is_blocked
      ).length,
      totalReferrals: totalRefs,
      totalEarnings: totalEarnings,
    });

    setLoading(false);
  };

  const openEditDialog = (m: Marketer) => {
    setEditingMarketer(m);
    setEditRate(String(m.referral_code?.commission_rate || 5));
    setEditActive(m.has_marketer_role && (m.referral_code?.is_active ?? true));
  };

  const saveCommission = async () => {
    if (!editingMarketer) return;
    const rate = parseFloat(editRate);
    if (isNaN(rate) || rate < 0 || rate > 100) {
      toast({
        title: "خطأ",
        description: "النسبة يجب أن تكون بين 0 و 100",
        variant: "destructive",
      });
      return;
    }

    if (editActive && !editingMarketer.has_marketer_role) {
      toast({
        title: "اعتماد المسوق مطلوب",
        description: "لا يمكن تفعيل كود الإحالة قبل ربط الحساب واعتماد دور المسوق في الصلاحيات المركزية.",
        variant: "destructive",
      });
      return;
    }

    setSaving(true);

    if (editingMarketer.referral_code) {
      const { error } = await supabase
        .from("referral_codes")
        .update({
          commission_rate: rate,
          is_active: editActive,
        })
        .eq("id", editingMarketer.referral_code.id);

      if (error) {
        toast({
          title: "خطأ",
          description: error.message,
          variant: "destructive",
        });
      } else {
        toast({ title: "تم التحديث", description: "تم تعديل نسبة العمولة بنجاح" });
        loadMarketers();
      }
    } else {
      // Create referral code if doesn't exist
      const code = `XP${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
      const { error } = await supabase.from("referral_codes").insert({
        bot_user_id: editingMarketer.id,
        code,
        commission_rate: rate,
        is_active: editActive,
      });

      if (error) {
        toast({
          title: "خطأ",
          description: error.message,
          variant: "destructive",
        });
      } else {
        toast({ title: "تم الإنشاء", description: "تم إنشاء كود الإحالة بنجاح" });
        loadMarketers();
      }
    }

    setSaving(false);
    setEditingMarketer(null);
  };

  const toggleBlockMarketer = async (m: Marketer) => {
    const { error } = await supabase
      .from("bot_users")
      .update({ is_blocked: !m.is_blocked })
      .eq("id", m.id);

    if (error) {
      toast({
        title: "خطأ",
        description: error.message,
        variant: "destructive",
      });
    } else {
      toast({
        title: m.is_blocked ? "تم إلغاء الحظر" : "تم الحظر",
        description: m.is_blocked
          ? "تم إلغاء حظر المسوّق"
          : "تم حظر المسوّق",
      });
      loadMarketers();
    }
  };

  const copyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    toast({ title: "تم النسخ", description: "تم نسخ كود الإحالة" });
  };

  const filtered = marketers.filter(
    (m) =>
      (m.first_name || "").toLowerCase().includes(search.toLowerCase()) ||
      (m.username || "").toLowerCase().includes(search.toLowerCase()) ||
      (m.referral_code?.code || "").toLowerCase().includes(search.toLowerCase())
  );

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center min-h-[60vh]">
          <Loader2 className="h-10 w-10 animate-spin text-primary" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <h1 className="font-display text-3xl font-bold flex items-center gap-3">
            <Megaphone className="h-8 w-8 text-primary" />
            إدارة المسوّقين
          </h1>
          <p className="text-muted-foreground mt-1">
            إدارة المسوّقين وتعديل نسب العمولة ومتابعة الأداء
          </p>
        </motion.div>

        {/* Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              label: "إجمالي المسوّقين",
              value: stats.totalMarketers,
              icon: Users,
              color: "text-purple-400",
              bg: "bg-purple-500/10",
            },
            {
              label: "مسوّقين نشطين",
              value: stats.activeMarketers,
              icon: UserCheck,
              color: "text-gaming-green",
              bg: "bg-gaming-green/10",
            },
            {
              label: "إجمالي الإحالات",
              value: stats.totalReferrals,
              icon: TrendingUp,
              color: "text-blue-400",
              bg: "bg-blue-500/10",
            },
            {
              label: "إجمالي الأرباح المدفوعة",
              value: format(stats.totalEarnings),
              icon: DollarSign,
              color: "text-amber-400",
              bg: "bg-amber-500/10",
            },
          ].map((stat, i) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
            >
              <Card className="glass-card border-glow">
                <CardContent className="flex items-center gap-4 p-4">
                  <div
                    className={`flex h-12 w-12 items-center justify-center rounded-xl ${stat.bg}`}
                  >
                    <stat.icon className={`h-6 w-6 ${stat.color}`} />
                  </div>
                  <div>
                    <p className="text-2xl font-display font-bold">
                      {stat.value}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {stat.label}
                    </p>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>

        {/* Marketers Table */}
        <Card className="glass-card">
          <CardHeader className="flex flex-row items-center justify-between gap-4">
            <CardTitle className="font-display text-xl flex items-center gap-2">
              <Users className="h-5 w-5 text-primary" />
              قائمة المسوّقين ({filtered.length})
            </CardTitle>
            <div className="relative w-64">
              <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="بحث بالاسم أو الكود..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pr-9 bg-secondary/50"
              />
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>المسوّق</TableHead>
                    <TableHead>كود الإحالة</TableHead>
                    <TableHead>نسبة العمولة</TableHead>
                    <TableHead>الإحالات</TableHead>
                    <TableHead>الأرباح</TableHead>
                    <TableHead>الحالة</TableHead>
                    <TableHead>إجراءات</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={7}
                        className="text-center py-12 text-muted-foreground"
                      >
                        <Megaphone className="h-10 w-10 mx-auto mb-2 opacity-30" />
                        لا يوجد مسوّقين
                      </TableCell>
                    </TableRow>
                  ) : (
                    filtered.map((m, i) => (
                      <motion.tr
                        key={m.id}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: i * 0.02 }}
                        className="border-b border-border/50 hover:bg-secondary/30 transition-colors"
                      >
                        <TableCell>
                          <div className="flex flex-col">
                            <span className="font-medium">
                              {m.first_name || ""} {m.last_name || ""}
                            </span>
                            {m.username && (
                              <span className="text-xs text-muted-foreground">
                                @{m.username}
                              </span>
                            )}
                            <span className="text-xs text-muted-foreground/60">
                              TG: {m.telegram_id}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
                          {m.referral_code ? (
                            <div className="flex items-center gap-1">
                              <code className="text-xs bg-secondary/80 px-2 py-0.5 rounded font-mono">
                                {m.referral_code.code}
                              </code>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-6 w-6"
                                onClick={() =>
                                  copyCode(m.referral_code!.code)
                                }
                              >
                                <Copy className="h-3 w-3" />
                              </Button>
                            </div>
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              —
                            </span>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className="bg-primary/10 text-primary font-display font-bold"
                          >
                            {m.referral_code?.commission_rate ?? 5}%
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <span className="font-display font-bold">
                            {m.referral_count || 0}
                          </span>
                        </TableCell>
                        <TableCell>
                          <span className="font-display font-bold text-gaming-green">
                            {format(m.total_earnings || 0)}
                          </span>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col gap-1">
                            {!m.has_marketer_role ? (
                              <Badge variant="destructive" className="text-xs">
                                دور المسوق غير معتمد
                              </Badge>
                            ) : m.is_blocked ? (
                              <Badge variant="destructive" className="text-xs">
                                محظور
                              </Badge>
                            ) : m.referral_code?.is_active ? (
                              <Badge className="bg-gaming-green/20 text-gaming-green border-gaming-green/30 text-xs">
                                نشط
                              </Badge>
                            ) : (
                              <Badge variant="secondary" className="text-xs">
                                غير نشط
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 hover:bg-primary/10 hover:text-primary"
                              onClick={() => openEditDialog(m)}
                              title="تعديل العمولة"
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className={`h-8 w-8 ${
                                m.is_blocked
                                  ? "hover:bg-gaming-green/10 hover:text-gaming-green"
                                  : "hover:bg-destructive/10 hover:text-destructive"
                              }`}
                              onClick={() => toggleBlockMarketer(m)}
                              title={m.is_blocked ? "إلغاء الحظر" : "حظر"}
                            >
                              {m.is_blocked ? (
                                <UserCheck className="h-4 w-4" />
                              ) : (
                                <UserX className="h-4 w-4" />
                              )}
                            </Button>
                          </div>
                        </TableCell>
                      </motion.tr>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Edit Commission Dialog */}
      <Dialog
        open={!!editingMarketer}
        onOpenChange={() => setEditingMarketer(null)}
      >
        <DialogContent className="glass-card border-glow" dir="rtl">
          <DialogHeader>
            <DialogTitle className="font-display text-xl flex items-center gap-2">
              <Pencil className="h-5 w-5 text-primary" />
              تعديل عمولة المسوّق
            </DialogTitle>
          </DialogHeader>
          {editingMarketer && (
            <div className="space-y-5 py-2">
              <div className="flex items-center gap-3 p-3 rounded-lg bg-secondary/50">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
                  <Megaphone className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <p className="font-medium">
                    {editingMarketer.first_name || ""}{" "}
                    {editingMarketer.last_name || ""}
                  </p>
                  {editingMarketer.username && (
                    <p className="text-xs text-muted-foreground">
                      @{editingMarketer.username}
                    </p>
                  )}
                </div>
              </div>

              {editingMarketer.referral_code && (
                <div className="flex items-center gap-2">
                  <Link2 className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">الكود:</span>
                  <code className="font-mono text-sm bg-secondary/80 px-2 py-0.5 rounded">
                    {editingMarketer.referral_code.code}
                  </code>
                </div>
              )}

              <div className="space-y-2">
                <Label className="text-sm font-medium">
                  نسبة العمولة (%)
                </Label>
                <Input
                  type="number"
                  min="0"
                  max="100"
                  step="0.5"
                  value={editRate}
                  onChange={(e) => setEditRate(e.target.value)}
                  className="bg-secondary/50 font-display text-lg"
                  dir="ltr"
                />
                <p className="text-xs text-muted-foreground">
                  النسبة من قيمة كل طلب أو حساب يتم عبر رابط هذا المسوّق
                </p>
              </div>

              {!editingMarketer.has_marketer_role && (
                <p className="text-xs text-amber-500">
                  يجب ربط حساب الموقع واعتماد دور المسوق أولًا قبل تفعيل كود الإحالة.
                </p>
              )}
              <div className="flex items-center justify-between p-3 rounded-lg bg-secondary/30">
                <Label className="text-sm">كود الإحالة نشط</Label>
                <Switch
                  checked={editActive}
                  onCheckedChange={setEditActive}
                  disabled={!editingMarketer.has_marketer_role}
                />
              </div>
            </div>
          )}
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => setEditingMarketer(null)}
            >
              إلغاء
            </Button>
            <Button onClick={saveCommission} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin ml-2" />}
              حفظ التعديلات
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
};

export default AdminMarketers;
