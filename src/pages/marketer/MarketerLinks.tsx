import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import MarketerLayout from "@/components/MarketerLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { motion } from "framer-motion";
import { toast } from "@/hooks/use-toast";
import { Link2, Copy, Loader2, Megaphone, Globe, MessageCircle } from "lucide-react";

const MarketerLinks = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [referralCode, setReferralCode] = useState<any>(null);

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
          .from("referral_codes")
          .select("*")
          .eq("bot_user_id", botUser.id)
          .single();
        setReferralCode(data);
      }
      setLoading(false);
    };
    load();
  }, [user]);

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: "تم النسخ!", description: "تم نسخ الرابط بنجاح" });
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
          <h1 className="font-display text-3xl font-bold flex items-center gap-2">
            <Link2 className="h-7 w-7 text-primary" />
            روابط التسويق
          </h1>
          <p className="text-muted-foreground mt-1">شارك روابطك لكسب عمولات من كل إحالة</p>
        </motion.div>

        {referralCode ? (
          <div className="space-y-4">
            {/* Code */}
            <Card className="glass-card border-glow">
              <CardHeader>
                <CardTitle className="font-display text-lg flex items-center gap-2">
                  <Megaphone className="h-5 w-5 text-primary" />
                  كود الإحالة
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex gap-2">
                  <Input value={referralCode.code} readOnly dir="ltr" className="bg-secondary/50 font-mono text-lg font-bold" />
                  <Button variant="outline" size="icon" onClick={() => copyToClipboard(referralCode.code)}>
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
                <div className="flex items-center gap-2 mt-3">
                  <Badge variant="outline" className="bg-gaming-green/10 text-gaming-green">
                    العمولة: {referralCode.commission_rate}%
                  </Badge>
                  <Badge variant="outline" className={referralCode.is_active ? "bg-green-500/10 text-green-400" : "bg-red-500/10 text-red-400"}>
                    {referralCode.is_active ? "فعّال" : "معطّل"}
                  </Badge>
                </div>
              </CardContent>
            </Card>

            {/* Website Link */}
            <Card className="glass-card">
              <CardHeader>
                <CardTitle className="font-display text-lg flex items-center gap-2">
                  <Globe className="h-5 w-5 text-blue-400" />
                  رابط الموقع
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex gap-2">
                  <Input value={referralLink} readOnly dir="ltr" className="bg-secondary/50 text-xs" />
                  <Button variant="outline" size="icon" onClick={() => copyToClipboard(referralLink)}>
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground mt-2">شارك هذا الرابط للتسجيل عبر الموقع</p>
              </CardContent>
            </Card>

            {/* Bot Link */}
            <Card className="glass-card">
              <CardHeader>
                <CardTitle className="font-display text-lg flex items-center gap-2">
                  <MessageCircle className="h-5 w-5 text-purple-400" />
                  رابط البوت (تلجرام)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex gap-2">
                  <Input value={botLink} readOnly dir="ltr" className="bg-secondary/50 text-xs" />
                  <Button variant="outline" size="icon" onClick={() => copyToClipboard(botLink)}>
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground mt-2">شارك هذا الرابط للتسجيل عبر بوت تلجرام</p>
              </CardContent>
            </Card>
          </div>
        ) : (
          <Card className="glass-card">
            <CardContent className="py-12 text-center">
              <Megaphone className="h-12 w-12 mx-auto mb-3 text-muted-foreground/30" />
              <p className="text-muted-foreground">لم يتم ربط حسابك بالبوت بعد.</p>
              <p className="text-xs text-muted-foreground mt-1">سجّل في بوت تلجرام واربط حسابك للحصول على روابط إحالة.</p>
            </CardContent>
          </Card>
        )}
      </div>
    </MarketerLayout>
  );
};

export default MarketerLinks;
