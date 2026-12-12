import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Check, Copy, Link2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";

export default function DiscordLink() {
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const createLink = async () => {
    setLoading(true);
    setToken(null);
    try {
      const { data, error } = await supabase.rpc("create_discord_link_challenge");
      if (error) throw error;
      if (typeof data !== "string" || !/^[0-9a-f]{56}$/.test(data)) {
        throw new Error("تعذر إنشاء رمز ربط صالح.");
      }
      setToken(data);
      toast.success("تم إنشاء رمز ربط آمن صالح لمدة 10 دقائق.");
    } catch (error) {
      console.error("Discord link challenge failed:", error);
      toast.error("تعذر إنشاء رمز الربط. تأكد من تسجيل الدخول وحاول مرة أخرى.");
    } finally {
      setLoading(false);
    }
  };

  const copyToken = async () => {
    if (!token) return;
    try {
      await navigator.clipboard.writeText(token);
      toast.success("تم نسخ رمز الربط.");
    } catch {
      toast.error("تعذر النسخ تلقائيًا. انسخ الرمز يدويًا.");
    }
  };

  return (
    <main dir="rtl" className="min-h-screen bg-background px-4 py-10">
      <div className="mx-auto max-w-2xl space-y-6">
        <Button asChild variant="ghost" className="gap-2">
          <Link to="/"><ArrowLeft className="h-4 w-4" /> العودة للموقع</Link>
        </Button>
        <Card className="border-border/70">
          <CardHeader className="space-y-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Link2 className="h-6 w-6" />
            </div>
            <CardTitle className="text-2xl">ربط Discord بحساب Xpro BOOST</CardTitle>
            <CardDescription className="text-sm leading-7">
              أنشئ الرمز من جلسة الموقع المسجلة، ثم افتح رسالة خاصة مع بوت Xpro BOOST وأدخله في أمر /link هناك. لا تستخدم الرمز داخل أي قناة عامة.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="rounded-xl border border-border bg-muted/30 p-4 text-sm leading-7">
              <div className="mb-2 flex items-center gap-2 font-semibold">
                <ShieldCheck className="h-4 w-4 text-primary" /> حماية الربط
              </div>
              الرمز عشوائي وأحادي الاستخدام وصالح لمدة 10 دقائق. لا ترسله لأي شخص ولا تضعه في قناة عامة. لا يطلب البوت كلمة المرور أو رمز التحقق.
            </div>
            <Button onClick={createLink} disabled={loading} className="w-full">
              {loading ? "جارٍ إنشاء الرمز..." : token ? "إنشاء رمز جديد" : "إنشاء رمز ربط آمن"}
            </Button>
            {token && (
              <div className="space-y-3 rounded-xl border border-primary/30 p-4">
                <p className="text-sm font-semibold">أدخل الرمز في رسالة خاصة مع بوت Xpro BOOST:</p>
                <div dir="ltr" className="break-all rounded-lg bg-muted p-3 font-mono text-sm tracking-wider">{token}</div>
                <Button onClick={copyToken} variant="outline" className="w-full gap-2">
                  <Copy className="h-4 w-4" /> نسخ الرمز
                </Button>
                <p className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Check className="h-4 w-4 text-emerald-500" />
                  يعمل أمر الربط في الرسائل الخاصة فقط، وبعد نجاحه سيتم ربط حساب Discord الحالي بحساب الموقع مرة واحدة.
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
