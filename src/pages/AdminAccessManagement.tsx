import { useCallback, useEffect, useState, type FormEvent } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { ShieldCheck, ShieldAlert, RefreshCw, UserPlus, Power, History } from "lucide-react";

const permissionOptions = [
  { key: "dashboard", label: "لوحة المؤشرات" },
  { key: "orders", label: "الطلبات" },
  { key: "users", label: "المستخدمون والمعززون" },
  { key: "support", label: "الدعم والمحادثات" },
  { key: "broadcast", label: "الرسائل الجماعية" },
  { key: "analytics", label: "الإحصائيات" },
  { key: "withdrawals", label: "مراجعة طلبات السحب" },
  { key: "catalog", label: "الخدمات والكتالوج" },
  { key: "bots", label: "إدارة بوتات Telegram وDiscord" },
] as const;

type AdminRow = {
  user_id: string;
  email: string;
  display_name: string | null;
  access_level: "super_admin" | "limited_admin";
  permissions: Record<string, boolean>;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

type AuditRow = {
  id: number;
  actor_user_id: string | null;
  target_user_id: string | null;
  action: string;
  created_at: string;
};

export default function AdminAccessManagement() {
  const [admins, setAdmins] = useState<AdminRow[]>([]);
  const [audit, setAudit] = useState<AuditRow[]>([]);
  const [email, setEmail] = useState("");
  const [telegramId, setTelegramId] = useState("");
  const [addMethod, setAddMethod] = useState<"email" | "telegram">("email");
  const [permissions, setPermissions] = useState<Record<string, boolean>>({ orders: true });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [authorized, setAuthorized] = useState<boolean | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const { data: allowed, error: accessError } = await (supabase as any).rpc("is_super_admin");
    if (accessError || allowed !== true) {
      setAuthorized(false);
      setAdmins([]);
      setAudit([]);
      setLoading(false);
      return;
    }
    setAuthorized(true);
    const [adminResult, auditResult] = await Promise.all([
      (supabase as any).rpc("list_admin_access"),
      (supabase as any).from("admin_audit_log").select("id,actor_user_id,target_user_id,action,created_at").order("created_at", { ascending: false }).limit(25),
    ]);
    if (adminResult.error) toast.error("تعذر تحميل قائمة المشرفين.");
    else setAdmins((adminResult.data || []) as AdminRow[]);
    if (auditResult.error) toast.error("تعذر تحميل سجل تغييرات الصلاحيات.");
    else setAudit((auditResult.data || []) as AuditRow[]);
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const togglePermission = (key: string, checked: boolean) => {
    setPermissions((current) => ({ ...current, [key]: checked }));
  };

  const grant = async (event: FormEvent) => {
    event.preventDefault();
    const activePermissions = Object.fromEntries(Object.entries(permissions).filter(([, value]) => value));
    const normalizedEmail = email.trim();
    const normalizedTelegramId = telegramId.trim();
    const validTelegramId = /^[1-9]\d{4,18}$/.test(normalizedTelegramId) &&
      (normalizedTelegramId.length < 19 || normalizedTelegramId <= "9223372036854775807");

    if (addMethod === "email" && !normalizedEmail) {
      return toast.error("اكتب بريد حساب مسجل بالفعل في الموقع.");
    }
    if (addMethod === "telegram" && !validTelegramId) {
      return toast.error("اكتب Telegram ID رقميًا صحيحًا.");
    }
    if (Object.keys(activePermissions).length === 0) return toast.error("اختر صلاحية واحدة على الأقل.");

    setSaving(true);
    const rpcName = addMethod === "email" ? "grant_limited_admin" : "grant_limited_admin_by_telegram_id";
    const rpcArgs = addMethod === "email"
      ? { p_email: normalizedEmail, p_permissions: activePermissions }
      : { p_telegram_id: normalizedTelegramId, p_permissions: activePermissions };
    const { error } = await (supabase as any).rpc(rpcName, rpcArgs);
    setSaving(false);

    if (error) {
      const message = error.message?.includes("telegram_account_not_linked")
        ? "حساب Telegram غير مربوط بحساب موقع. يجب إتمام الربط الآمن أولًا."
        : error.message?.includes("auth_user_not_found")
          ? "لا يوجد حساب مسجل بهذا البريد. اطلب منه إنشاء حساب بالموقع أولًا."
          : error.message?.includes("super_admin_required")
            ? "هذه العملية متاحة للمالك فقط."
            : "تعذر منح الصلاحيات. راجع بيانات الحساب وحاول مرة أخرى.";
      toast.error(message);
      return;
    }

    toast.success("تم منح صلاحيات الأدمن المحدود وتسجيل العملية.");
    setEmail("");
    setTelegramId("");
    await load();
  };

  const setActive = async (admin: AdminRow) => {
    const { error } = await (supabase as any).rpc("set_limited_admin_active", {
      p_user_id: admin.user_id,
      p_active: !admin.is_active,
    });
    if (error) toast.error("تعذر تحديث حالة المشرف.");
    else {
      toast.success(admin.is_active ? "تم إيقاف صلاحيات المشرف." : "تم تفعيل صلاحيات المشرف.");
      await load();
    }
  };

  if (authorized === false) {
    return <DashboardLayout><Card><CardContent className="p-8 text-center space-y-3">
      <ShieldAlert className="mx-auto h-10 w-10 text-destructive" />
      <h1 className="text-xl font-bold">غير مصرح بالدخول</h1>
      <p className="text-muted-foreground">هذه الصفحة مخصصة للمالك Super Admin فقط.</p>
    </CardContent></Card></DashboardLayout>;
  }

  return <DashboardLayout>
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold"><ShieldCheck className="h-7 w-7 text-primary" /> إدارة صلاحيات الإدارة</h1>
          <p className="text-sm text-muted-foreground">المالك Super Admin يدير المشرفين المحدودين مع سجل تدقيق لكل تغيير.</p>
        </div>
        <Button variant="outline" onClick={() => void load()} disabled={loading}><RefreshCw className="ml-2 h-4 w-4" /> تحديث</Button>
      </div>

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><UserPlus className="h-5 w-5" /> إضافة أو تحديث أدمن محدود</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={grant} className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">طريقة إضافة الأدمن</label>
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" variant={addMethod === "email" ? "default" : "outline"} onClick={() => setAddMethod("email")}>البريد الإلكتروني</Button>
                <Button type="button" size="sm" variant={addMethod === "telegram" ? "default" : "outline"} onClick={() => setAddMethod("telegram")}>Telegram ID</Button>
              </div>
            </div>
            {addMethod === "email" ? (
              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="limited-admin-email">بريد حساب موجود بالموقع</label>
                <Input id="limited-admin-email" type="email" dir="ltr" placeholder="admin@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
                <p className="text-xs text-muted-foreground">يجب أن يكون الحساب مسجلًا بالفعل في الموقع. لا يتم إنشاء حساب جديد.</p>
              </div>
            ) : (
              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="limited-admin-telegram-id">Telegram ID</label>
                <Input id="limited-admin-telegram-id" type="text" inputMode="numeric" dir="ltr" maxLength={19} placeholder="123456789" value={telegramId} onChange={(e) => setTelegramId(e.target.value.replace(/[^0-9]/g, ""))} required />
                <p className="text-xs text-muted-foreground">يجب ربط حساب Telegram بحساب الموقع أولًا من خلال رابط الربط الآمن. لا نعتمد على اسم المستخدم أو الاسم الظاهر.</p>
              </div>
            )}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {permissionOptions.map((item) => <label key={item.key} className="flex items-center gap-2 rounded-lg border p-3 text-sm">
                <Checkbox checked={permissions[item.key] === true} onCheckedChange={(checked) => togglePermission(item.key, checked === true)} />
                {item.label}
              </label>)}
            </div>
            <Button type="submit" disabled={saving || loading}>{saving ? "جارٍ الحفظ..." : "حفظ صلاحيات الأدمن المحدود"}</Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>المشرفون المسجلون</CardTitle></CardHeader>
        <CardContent>
          {loading ? <p className="py-6 text-center text-muted-foreground">جارٍ التحميل...</p> : admins.length === 0 ? <p className="py-6 text-center text-muted-foreground">لا توجد حسابات إدارة.</p> :
            <div className="space-y-3">{admins.map((admin) => <div key={admin.user_id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4">
              <div className="min-w-0">
                <p className="font-semibold" dir="ltr">{admin.email}</p>
                <p className="text-xs text-muted-foreground">{admin.display_name || admin.user_id}</p>
                <div className="mt-2 flex flex-wrap gap-1">
                  <Badge variant={admin.access_level === "super_admin" ? "default" : "secondary"}>{admin.access_level === "super_admin" ? "Super Admin" : "Limited Admin"}</Badge>
                  <Badge variant={admin.is_active ? "outline" : "destructive"}>{admin.is_active ? "نشط" : "موقوف"}</Badge>
                  {admin.access_level === "limited_admin" && permissionOptions.filter((p) => admin.permissions?.[p.key]).map((p) => <Badge key={p.key} variant="outline">{p.label}</Badge>)}
                </div>
              </div>
              {admin.access_level === "limited_admin" && <Button size="sm" variant="outline" onClick={() => void setActive(admin)}><Power className="ml-2 h-4 w-4" />{admin.is_active ? "إيقاف" : "تفعيل"}</Button>}
            </div>)}</div>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><History className="h-5 w-5" /> سجل تدقيق الصلاحيات</CardTitle></CardHeader>
        <CardContent>
          {audit.length === 0 ? <p className="text-sm text-muted-foreground">لا توجد تغييرات مسجلة بعد.</p> :
            <div className="space-y-2">{audit.map((entry) => <div key={entry.id} className="flex flex-wrap justify-between gap-2 border-b pb-2 text-sm last:border-0">
              <span>{entry.action} — {entry.target_user_id || "حساب غير متاح"}</span>
              <time className="text-xs text-muted-foreground" dir="ltr">{new Date(entry.created_at).toLocaleString("ar-EG")}</time>
            </div>)}</div>}
        </CardContent>
      </Card>
    </div>
  </DashboardLayout>;
}
