import { useCallback, useEffect, useState } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { CheckCircle2, Copy, Link2, RefreshCw, ShieldAlert, ShieldCheck, Unlink } from "lucide-react";

type TelegramBot = { username: string };
type TelegramAccount = { telegram_id: string | number; username: string | null; first_name: string | null };
type ConnectionStatus = { connected: boolean; account: TelegramAccount | null; bot: TelegramBot | null };
type LinkResult = { link: string; bot: TelegramBot; expires_in_seconds: number };

const invokeControl = async (action: "status" | "create_link" | "disconnect") => {
  const { data, error } = await supabase.functions.invoke("telegram-admin-control", { body: { action } });
  if (error) throw error;
  if (!data || data.error) throw new Error(data?.error || "telegram_admin_control_failed");
  return data;
};

export default function TelegramAdminConnection() {
  const [authorized, setAuthorized] = useState<boolean | null>(null);
  const [status, setStatus] = useState<ConnectionStatus | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await invokeControl("status") as ConnectionStatus;
      setAuthorized(true); setStatus(result); setLink(null);
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      if (message.includes("super_admin_required") || message.includes("403")) {
        setAuthorized(false); setStatus(null);
      } else toast.error("تعذر قراءة حالة اتصال Telegram. حاول مرة أخرى.");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const createLink = async () => {
    setBusy(true);
    try {
      const result = await invokeControl("create_link") as LinkResult;
      const parsedLink = new URL(result.link);
      const startToken = parsedLink.searchParams.get("start") || "";
      if (parsedLink.protocol !== "https:" || parsedLink.hostname !== "t.me" ||
          !/^\/[A-Za-z0-9_]{5,32}$/.test(parsedLink.pathname) ||
          !/^adm_[0-9a-f]{56}$/.test(startToken)) {
        throw new Error("invalid_telegram_link");
      }
      setLink(parsedLink.toString());
      toast.success("تم إنشاء رابط اتصال آمن صالح لمدة 10 دقائق.");
    } catch { toast.error("تعذر إنشاء رابط الاتصال. تحقق من إعدادات البوت وحاول مرة أخرى."); }
    finally { setBusy(false); }
  };

  const copyLink = async () => {
    if (!link) return;
    try { await navigator.clipboard.writeText(link); toast.success("تم نسخ رابط الاتصال."); }
    catch { toast.error("تعذر النسخ تلقائيًا. افتح الرابط مباشرة."); }
  };

  const disconnect = async () => {
    if (!window.confirm("هل تريد فصل حساب Telegram الإداري؟ سيُعطّل ربط الإدارة فقط. سيظل سجل الموظف القديم منفصلاً عن حساب Super Admin، مع الاحتفاظ ببياناته وطلباته ومحفظته وتاريخه.")) return;
    setBusy(true);
    try { await invokeControl("disconnect"); toast.success("تم فصل حساب Telegram الإداري، مع الاحتفاظ بسجل الموظف وبياناته."); await load(); }
    catch { toast.error("تعذر فصل حساب Telegram. لم يتم حذف أو تعديل حساب الموظف."); }
    finally { setBusy(false); }
  };

  if (authorized === false) return <DashboardLayout><Card><CardContent className="space-y-3 p-8 text-center">
    <ShieldAlert className="mx-auto h-10 w-10 text-destructive" />
    <h1 className="text-xl font-bold">غير مصرح بالدخول</h1>
    <p className="text-muted-foreground">إعدادات اتصال Telegram الإداري متاحة للمالك Super Admin فقط.</p>
  </CardContent></Card></DashboardLayout>;

  return <DashboardLayout><div className="mx-auto max-w-3xl space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h1 className="flex items-center gap-2 text-2xl font-bold"><ShieldCheck className="h-7 w-7 text-primary" /> اتصال Telegram الإداري</h1>
        <p className="text-sm text-muted-foreground">إدارة هوية Telegram الإدارية المستقلة عن ملف الموظف.</p></div>
      <Button variant="outline" onClick={() => void load()} disabled={loading || busy}><RefreshCw className="ml-2 h-4 w-4" /> تحديث الحالة</Button>
    </div>
    <Card><CardHeader><CardTitle className="flex items-center gap-2"><Link2 className="h-5 w-5" /> حساب Telegram المرتبط</CardTitle>
      <CardDescription>يتم إثبات ملكية الحساب من خلال فتح رابط مؤقت داخل Telegram والضغط على Start.</CardDescription></CardHeader>
      <CardContent className="space-y-4">
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-sm leading-7">
          عند أول ربط ناجح، سيفصل النظام ارتباط سجل الموظف القديم بحساب Super Admin في الموقع، مع الاحتفاظ بسجل الموظف ورقمه ونوعه وطلباته ومحفظته وتاريخه. إذا كان الموظف يحتاج دخول الموقع، يجب ربط سجله بحساب الموظف الصحيح لاحقًا.
        </div>

        {loading ? <p className="py-4 text-center text-muted-foreground">جارٍ فحص الاتصال...</p> : <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4">
          <div><div className="mb-2 flex items-center gap-2"><Badge variant={status?.connected ? "default" : "secondary"}>{status?.connected ? "متصل" : "غير متصل"}</Badge>
            <span className="text-sm font-semibold">{status?.connected ? "حساب الإدارة مرتبط بشكل مستقل" : "لا يوجد حساب Telegram إداري مربوط"}</span></div>
            {status?.account && <div className="space-y-1 text-sm"><p>{status.account.first_name || "Telegram Admin"}</p>
              {status.account.username && <p dir="ltr" className="text-muted-foreground">@{status.account.username}</p>}
              <p dir="ltr" className="text-xs text-muted-foreground">Telegram ID: {status.account.telegram_id}</p></div>}
          </div>
          {status?.connected && <Button variant="destructive" size="sm" onClick={() => void disconnect()} disabled={busy}><Unlink className="ml-2 h-4 w-4" /> فصل الحساب</Button>}
        </div>}
        <Button onClick={() => void createLink()} disabled={loading || busy || status?.connected === true} className="w-full">{busy ? "جارٍ التنفيذ..." : status?.connected ? "افصل الحساب الحالي أولاً لتغييره" : "اتصال بحساب Telegram"}</Button>
        {link && <div className="space-y-3 rounded-lg border border-primary/30 p-4"><p className="text-sm font-semibold">انسخ الرابط ثم افتحه في تطبيق Telegram من الحساب الذي تريد ربطه، واضغط Start:</p>
          <p dir="ltr" className="break-all rounded-md bg-muted p-3 text-xs">{link}</p>
          <Button variant="outline" onClick={() => void copyLink()} className="w-full"><Copy className="ml-2 h-4 w-4" /> نسخ الرابط لفتحه في Telegram</Button>
          <p className="flex items-center gap-2 text-xs text-muted-foreground"><CheckCircle2 className="h-4 w-4 text-emerald-500" /> الرابط أحادي الاستخدام وصالح لمدة 10 دقائق.</p>
        </div>}
      </CardContent></Card>
    <Card><CardHeader><CardTitle>بوت Telegram المُهيأ</CardTitle><CardDescription>اسم البوت مأخوذ من إعداد الخادم. هذه الصفحة تربط حساب الإدارة ولا توقف البوت العام أو خدمات العملاء.</CardDescription></CardHeader>
      <CardContent className="space-y-2 text-sm">{status?.bot ? <p dir="ltr">@{status.bot.username}</p> : <p className="text-muted-foreground">اسم البوت غير مضبوط؛ راجع إعداد TELEGRAM_BOT_USERNAME.</p>}
        <p className="rounded-lg bg-muted/50 p-3 leading-7">لتغيير البوت نفسه، يجب على مالك مشروع Supabase تحديث السرّين TELEGRAM_BOT_TOKEN وTELEGRAM_BOT_USERNAME في إعدادات Edge Functions. لا نخزن Bot Token في قاعدة البيانات أو المتصفح، ولا نسمح بتغييره من صلاحية موقع فقط. فصل حساب الإدارة لا يوقف البوت ولا يؤثر على العملاء.</p>
      </CardContent></Card>
  </div></DashboardLayout>;
}
