import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import MarketerLayout from "@/components/MarketerLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { motion } from "framer-motion";
import { toast } from "@/hooks/use-toast";
import { useCurrency } from "@/hooks/useCurrency";
import { DollarSign, Users, Link2, Copy, Loader2, TrendingUp, Megaphone } from "lucide-react";

const MarketerDashboard = () => {
  const { user } = useAuth();
  const { format } = useCurrency();
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<any>(null);
  const [referralCode, setReferralCode] = useState<any>(null);
  const [referrals, setReferrals] = useState<any[]>([]);
  const [earnings, setEarnings] = useState<any[]>([]);
  const [stats, setStats] = useState({ totalReferrals: 0, totalEarnings: 0, pendingEarnings: 0 });

  useEffect(() => {
    if (!user) return;
    loadData();
  }, [user]);

  const loadData = async () => {
    // Profile
    const { data: prof } = await supabase.from("profiles").select("*").eq("user_id", user!.id).single();
    setProfile(prof);

    // We need to find bot_user linked to this auth user
    const { data: botUser } = await supabase
      .from("bot_users")
      .select("id")
      .eq("linked_auth_user_id", user!.id)
      .single();

    if (botUser) {
      // Referral code
      const { data: refCode } = await supabase
        .from("referral_codes")
        .select("*")
        .eq("bot_user_id", botUser.id)
        .single();
      setReferralCode(refCode);

      // Referrals
      const { data: refs } = await supabase
        .from("referrals")
        .select("*, referred:referred_bot_user_id(username, first_name, created_at)")
        .eq("referrer_bot_user_id", botUser.id)
        .order("created_at", { ascending: false });
      setReferrals(refs || []);

      // Earnings
      const { data: earns } = await supabase
        .from("referral_earnings")
        .select("*, orders:order_id(packages(name))")
        .eq("referrer_bot_user_id", botUser.id)
        .order("created_at", { ascending: false })
        .limit(20);
      setEarnings(earns || []);

      const totalEarnings = (earns || []).reduce((sum: number, e: any) => sum + (e.amount || 0), 0);
      setStats({
        totalReferrals: (refs || []).length,
        totalEarnings,
        pendingEarnings: 0,
      });
    }

    setLoading(false);
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: "تم النسخ!", description: "تم نسخ الرابط/الكود" });
  };

  const siteUrl = window.location.origin;
  const referralLink = referralCode ? `${siteUrl}/login?ref=${referralCode.code}` : "";
  const botLink = referralCode ? `https://t.me/XproBOOST_Bot?start=ref_${referralCode.code}` : "";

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
          <h1 className="font-display text-3xl font-bold">
            مرحباً، <span className="text-primary text-glow">{profile?.display_name || "مسوّق"}</span> 📢
          </h1>
          <p className="text-muted-foreground mt-1">تابع إحالاتك وأرباحك من التسويق</p>
        </motion.div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0 }}>
            <Card className="glass-card border-glow">
              <CardContent className="flex items-center gap-4 p-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-purple-500/10">
                  <Users className="h-6 w-6 text-purple-400" />
                </div>
                <div>
                  <p className="text-2xl font-display font-bold">{stats.totalReferrals}</p>
                  <p className="text-sm text-muted-foreground">إجمالي الإحالات</p>
                </div>
              </CardContent>
            </Card>
          </motion.div>
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
            <Card className="glass-card border-glow">
              <CardContent className="flex items-center gap-4 p-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gaming-green/10">
                  <DollarSign className="h-6 w-6 text-gaming-green" />
                </div>
                <div>
                  <p className="text-2xl font-display font-bold">{format(stats.totalEarnings)}</p>
                  <p className="text-sm text-muted-foreground">إجمالي الأرباح</p>
                </div>
              </CardContent>
            </Card>
          </motion.div>
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
            <Card className="glass-card border-glow">
              <CardContent className="flex items-center gap-4 p-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
                  <TrendingUp className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <p className="text-2xl font-display font-bold">{referralCode?.commission_rate || 5}%</p>
                  <p className="text-sm text-muted-foreground">نسبة العمولة</p>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </div>

        {/* Referral Links */}
        <Card className="glass-card">
          <CardHeader>
            <CardTitle className="font-display text-xl flex items-center gap-2">
              <Link2 className="h-5 w-5 text-primary" />
              روابط الإحالة
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {referralCode ? (
              <>
                <div className="space-y-2">
                  <label className="text-sm text-muted-foreground">كود الإحالة</label>
                  <div className="flex gap-2">
                    <Input value={referralCode.code} readOnly dir="ltr" className="bg-secondary/50 font-mono" />
                    <Button variant="outline" size="icon" onClick={() => copyToClipboard(referralCode.code)}>
                      <Copy className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-sm text-muted-foreground">رابط الموقع</label>
                  <div className="flex gap-2">
                    <Input value={referralLink} readOnly dir="ltr" className="bg-secondary/50 text-xs" />
                    <Button variant="outline" size="icon" onClick={() => copyToClipboard(referralLink)}>
                      <Copy className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-sm text-muted-foreground">رابط البوت (تلجرام)</label>
                  <div className="flex gap-2">
                    <Input value={botLink} readOnly dir="ltr" className="bg-secondary/50 text-xs" />
                    <Button variant="outline" size="icon" onClick={() => copyToClipboard(botLink)}>
                      <Copy className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <Megaphone className="h-10 w-10 mx-auto mb-2 opacity-30" />
                <p>لم يتم ربط حسابك بالبوت بعد.</p>
                <p className="text-xs mt-1">سجّل في بوت تلجرام واربط حسابك للحصول على رابط إحالة.</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Earnings History */}
        <Card className="glass-card">
          <CardHeader>
            <CardTitle className="font-display text-xl flex items-center gap-2">
              <DollarSign className="h-5 w-5 text-gaming-green" />
              سجل الأرباح
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>المصدر</TableHead>
                  <TableHead>النسبة</TableHead>
                  <TableHead>المبلغ</TableHead>
                  <TableHead>التاريخ</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {earnings.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center py-8 text-muted-foreground">
                      لا توجد أرباح بعد
                    </TableCell>
                  </TableRow>
                ) : (
                  earnings.map((e) => (
                    <TableRow key={e.id}>
                      <TableCell>
                        <Badge variant="outline" className={e.source_type === "order" ? "bg-blue-500/10 text-blue-400" : "bg-purple-500/10 text-purple-400"}>
                          {e.source_type === "order" ? "طلب" : "حساب"}
                        </Badge>
                        {e.orders?.packages?.name && <span className="mr-2 text-xs">{e.orders.packages.name}</span>}
                      </TableCell>
                      <TableCell>{e.commission_rate}%</TableCell>
                      <TableCell className="font-display font-bold text-gaming-green">{format(e.amount)}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {new Date(e.created_at).toLocaleDateString("ar")}
                      </TableCell>
                    </TableRow>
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

export default MarketerDashboard;
