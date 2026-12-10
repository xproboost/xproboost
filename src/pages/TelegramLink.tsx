import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Check, Copy, ExternalLink, Link2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";

const TELEGRAM_BOT_URL = "https://t.me/XproBOOST_Bot";

export default function TelegramLink() {
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const createLink = async () => {
    setLoading(true);
    setToken(null);
    try {
      const { data, error } = await supabase.rpc("create_telegram_link_challenge");
      if (error) throw error;
      if (typeof data !== "string" || !/^[0-9a-f]{56}$/.test(data)) {
        throw new Error("تعذر إنشاء رمز ربط صالح.");
      }
      setToken(data);
      toast.success("تم إنشاء رابط ربط آمن صالح لمدة 10 دقائق.");
    } catch (error) {
      console.error("Telegram link challenge failed:", error);
      toast.error("تعذر إنشاء رابط الربط. تأكد من تسجيل الدخول وحاول مرة أخرى.");
    } finally {
      setLoading(false);
    }
  };

  const botLink = token ? `${TELEGRAM_BOT_URL}?start=link_${token}` : "";

  const copyLink = async () => {
    if (!botLink) return;
    try {
      await navigator.clipboard.writeText(botLink);
      toast.success("تم نسخ رابط الربط.");
    } catch {
      toast.error("تعذر النسخ تلقائيًا. افتح الرابط مباشرة.");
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
            <CardTitle className="text-2xl">ربط حساب Telegram بحساب Xpro BOOST</CardTitle>
            <CardDescription className="text-sm leading-7">
              اربط حسابك من داخل جلسة الموقع الموثقة. لن نطلب منك إرسال بريدك أو كلمة مرورك إلى البوت.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="rounded-xl border border-border bg-muted/30 p-4 text-sm leading-7">
              <div className="mb-2 flex items-center gap-2 font-semibold">
                <ShieldCheck className="h-4 w-4 text-primary" />
                حماية الربط
              </div>
              ينشئ الموقع رمزًا عشوائيًا أحادي الاستخدام، صالحًا لمدة 10 دقائق. لا يمكن استخدامه لربط حساب آخر، ويُرفض إذا كان حساب Telegram مرتبطًا بمستخدم مختلف.
            </div>

            <Button onClick={createLink} disabled={loading} className="w-full">
              {loading ? "جارٍ إنشاء الرابط..." : token ? "إنشاء رابط جديد" : "إنشاء رابط ربط آمن"}
            </Button>

            {token && (
              <div className="space-y-3 rounded-xl border border-primary/30 p-4">
                <p className="text-sm font-semibold">الرابط جاهز — افتحه من حساب Telegram الذي تريد ربطه:</p>
                <div dir="ltr" className="break-all rounded-lg bg-muted p-3 text-xs">{botLink}</div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <Button onClick={copyLink} variant="outline" className="gap-2">
                    <Copy className="h-4 w-4" /> نسخ الرابط
                  </Button>
                  <Button asChild className="gap-2">
                    <a href={botLink} target="_blank" rel="noopener noreferrer">
                      فتح Telegram <ExternalLink className="h-4 w-4" />
                    </a>
                  </Button>
                </div>
                <p className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Check className="h-4 w-4 text-emerald-500" />
                  بعد الضغط على Start في البوت، سيتم استهلاك الرمز مرة واحدة.
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
