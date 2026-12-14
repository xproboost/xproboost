import { useCallback, useEffect, useState } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Bot, MessageCircle, RefreshCw, Save, ShieldAlert, Plus, Trash2 } from "lucide-react";

type Platform = "telegram" | "discord";
type ButtonConfig = { id: string; label: string; action: string; enabled: boolean; order: number };
type CommandConfig = { id: string; description: string; enabled: boolean };
type BotConfig = { schemaVersion: 1; buttons: ButtonConfig[]; commands: CommandConfig[] };
type ConfigRow = { platform: Platform; config: BotConfig; version: number; updated_at: string };

const EMPTY: BotConfig = { schemaVersion: 1, buttons: [], commands: [] };
const safeConfig = (value: unknown): BotConfig => {
  if (!value || typeof value !== "object") return EMPTY;
  const candidate = value as Partial<BotConfig>;
  const buttons = Array.isArray(candidate.buttons) ? candidate.buttons.filter((item): item is ButtonConfig =>
    !!item && typeof item.id === "string" && typeof item.label === "string" &&
    typeof item.action === "string" && typeof item.enabled === "boolean" && Number.isInteger(item.order)
  ).slice(0, 40) : [];
  const commands = Array.isArray(candidate.commands) ? candidate.commands.filter((item): item is CommandConfig =>
    !!item && typeof item.id === "string" && typeof item.description === "string" &&
    typeof item.enabled === "boolean"
  ).slice(0, 40) : [];
  return { schemaVersion: 1, buttons, commands };
};

export default function BotControl() {
  const [platform, setPlatform] = useState<Platform>("telegram");
  const [rows, setRows] = useState<Partial<Record<Platform, ConfigRow>>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [authorized, setAuthorized] = useState<boolean | null>(null);
  const current = rows[platform];
  const config = current?.config ?? EMPTY;

  const load = useCallback(async () => {
    setLoading(true);
    const { data: allowed, error: permissionError } = await (supabase as any).rpc("has_admin_permission", { p_permission: "bots" });
    if (permissionError || allowed !== true) {
      setAuthorized(false);
      setRows({});
      setLoading(false);
      return;
    }
    setAuthorized(true);
    const { data, error } = await (supabase as any).from("bot_ui_configurations")
      .select("platform,config,version,updated_at")
      .order("platform", { ascending: true });
    if (error) {
      toast.error("تعذر تحميل إعدادات البوتات. تأكد من تطبيق تحديث قاعدة البيانات.");
      setRows({});
    } else {
      const next: Partial<Record<Platform, ConfigRow>> = {};
      for (const row of (data || []) as ConfigRow[]) {
        if (row.platform === "telegram" || row.platform === "discord") {
          next[row.platform] = { ...row, config: safeConfig(row.config) };
        }
      }
      setRows(next);
    }
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const updateConfig = (next: BotConfig) => {
    setRows((currentRows) => ({
      ...currentRows,
      [platform]: current ? { ...current, config: next } : {
        platform, config: next, version: 0, updated_at: new Date().toISOString(),
      },
    }));
  };

  const saveDraft = async () => {
    if (!current) return toast.error("لا توجد إعدادات محملة لهذه المنصة بعد.");
    setSaving(true);
    const payload = { platform, config: safeConfig(config), updated_by: (await supabase.auth.getUser()).data.user?.id };
    const { error } = await (supabase as any).from("bot_ui_configurations").upsert(payload, { onConflict: "platform" });
    setSaving(false);
    if (error) {
      toast.error("تعذر حفظ المسودة. تحقق من صلاحية إدارة البوتات وتحديث قاعدة البيانات.");
      return;
    }
    toast.success("تم حفظ مسودة الإعدادات. لم يتم نشرها إلى البوت بعد.");
    await load();
  };

  const publishConfig = async () => {
    if (!current) return toast.error("لا توجد إعدادات محملة لهذه المنصة.");
    setSaving(true);
    const { data: userData } = await supabase.auth.getUser();
    const { error } = await (supabase as any).from("bot_ui_configurations")
      .update({
        published_config: safeConfig(config),
        published_by: userData.user?.id,
        published_at: new Date().toISOString(),
      })
      .eq("platform", platform);
    setSaving(false);
    if (error) {
      toast.error("تعذر نشر الإعدادات. راجع صلاحية إدارة البوتات وتحديث قاعدة البيانات.");
      return;
    }
    toast.success("تم نشر تخصيص الأزرار. ستقرأه البوتات عند عرض القوائم التالية.");
    await load();
  };

  const addButton = () => {
    const id = `custom_button_${Date.now().toString(36)}`;
    updateConfig({ ...config, buttons: [...config.buttons, { id, label: "زر جديد", action: "help", enabled: true, order: config.buttons.length }] });
  };
  const addCommand = () => {
    const id = `custom_command_${Date.now().toString(36)}`;
    updateConfig({ ...config, commands: [...config.commands, { id, description: "وصف الأمر", enabled: true }] });
  };

  if (authorized === false) return <DashboardLayout><Card><CardContent className="p-8 text-center space-y-3">
    <ShieldAlert className="mx-auto h-10 w-10 text-destructive" />
    <h1 className="text-xl font-bold">غير مصرح بالدخول</h1>
    <p className="text-muted-foreground">تحتاج إلى صلاحية إدارة البوتات من حساب Super Admin.</p>
  </CardContent></Card></DashboardLayout>;

  return <DashboardLayout>
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-bold flex items-center gap-2"><Bot className="h-7 w-7 text-primary" /> مركز تحكم البوتات</h1>
          <p className="text-sm text-muted-foreground">إدارة مسودات موحدة لإعدادات Telegram وDiscord من مصدر واحد.</p></div>
        <Button variant="outline" onClick={() => void load()} disabled={loading}><RefreshCw className="ml-2 h-4 w-4" /> تحديث</Button>
      </div>
      <div className="flex gap-2">
        <Button variant={platform === "telegram" ? "default" : "outline"} onClick={() => setPlatform("telegram")}><MessageCircle className="ml-2 h-4 w-4" /> Telegram</Button>
        <Button variant={platform === "discord" ? "default" : "outline"} onClick={() => setPlatform("discord")}><Bot className="ml-2 h-4 w-4" /> Discord</Button>
      </div>
      <Card><CardHeader><CardTitle className="flex items-center justify-between">الأزرار والقوائم <Badge variant="secondary">{current?.published_at ? "يوجد إصدار منشور" : "إعدادات أولية"}</Badge></CardTitle></CardHeader>
        <CardContent className="space-y-4">
          {config.buttons.map((button, index) => <div key={button.id} className="grid gap-2 rounded-lg border p-3 md:grid-cols-[1fr_1fr_auto_auto]">
            <Input aria-label="اسم الزر" value={button.label} maxLength={64} onChange={(event) => updateConfig({ ...config, buttons: config.buttons.map((item, i) => i === index ? { ...item, label: event.target.value } : item) })} />
            <Input aria-label="معرّف الوظيفة المعتمدة" value={button.action} maxLength={64} disabled />
            <Button size="sm" variant={button.enabled ? "default" : "outline"} onClick={() => updateConfig({ ...config, buttons: config.buttons.map((item, i) => i === index ? { ...item, enabled: !item.enabled } : item) })}>{button.enabled ? "ظاهر" : "مخفي"}</Button>
            <Button size="icon" variant="ghost" aria-label="حذف الزر من المسودة" onClick={() => updateConfig({ ...config, buttons: config.buttons.filter((_, i) => i !== index) })}><Trash2 className="h-4 w-4" /></Button>
          </div>)}
          <p className="text-xs text-muted-foreground">الوظائف مرتبطة بأزرار موجودة ومعتمدة داخل البوت. لا يمكن إضافة Callback أو وظيفة عشوائية من لوحة الموقع.</p>
        </CardContent>
      </Card>
      <Card><CardHeader><CardTitle>أوامر البوت</CardTitle></CardHeader><CardContent className="space-y-4">
        {config.commands.map((command, index) => <div key={command.id} className="grid gap-2 rounded-lg border p-3 md:grid-cols-[1fr_2fr_auto_auto]">
          <Input aria-label="اسم الأمر" value={command.id} maxLength={32} onChange={(event) => updateConfig({ ...config, commands: config.commands.map((item, i) => i === index ? { ...item, id: event.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 32) } : item) })} />
          <Input aria-label="وصف الأمر" value={command.description} maxLength={100} onChange={(event) => updateConfig({ ...config, commands: config.commands.map((item, i) => i === index ? { ...item, description: event.target.value } : item) })} />
          <Button size="sm" variant={command.enabled ? "default" : "outline"} onClick={() => updateConfig({ ...config, commands: config.commands.map((item, i) => i === index ? { ...item, enabled: !item.enabled } : item) })}>{command.enabled ? "مفعل" : "معطل"}</Button>
          <Button size="icon" variant="ghost" aria-label="حذف الأمر من المسودة" onClick={() => updateConfig({ ...config, commands: config.commands.filter((_, i) => i !== index) })}><Trash2 className="h-4 w-4" /></Button>
        </div>)}
        <Button variant="outline" onClick={addCommand}><Plus className="ml-2 h-4 w-4" /> إضافة أمر للمسودة</Button>
      </CardContent></Card>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4">
        <p className="text-sm text-muted-foreground">احفظ التعديلات كمسودة أولاً، ثم انشرها لتطبيق تخصيص أسماء الأزرار وإظهارها على القوائم المدعومة. لا يضيف النشر وظائف جديدة.</p>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => void saveDraft()} disabled={saving || loading || !current}><Save className="ml-2 h-4 w-4" /> حفظ المسودة</Button>
          <Button onClick={() => void publishConfig()} disabled={saving || loading || !current}><Bot className="ml-2 h-4 w-4" /> {saving ? "جارٍ النشر..." : "نشر إعدادات الأزرار"}</Button>
        </div>
      </div>
    </div>
  </DashboardLayout>;
}
