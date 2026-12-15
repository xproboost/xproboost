import { useCallback, useEffect, useState } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, Bot, MessageCircle, RefreshCw, RotateCcw, Save, ShieldAlert, Trash2, Search, Eye, EyeOff, CheckCircle2, Clock3, SlidersHorizontal } from "lucide-react";

type Platform = "telegram" | "discord";
type ButtonConfig = { id: string; label: string; action: string; enabled: boolean; order: number };
type CommandConfig = { id: string; description: string; enabled: boolean };
type BotConfig = { schemaVersion: 1; buttons: ButtonConfig[]; commands: CommandConfig[] };
type ConfigRow = { platform: Platform; config: BotConfig; version: number; updated_at: string; published_at: string | null; published_config?: BotConfig };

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
  return { schemaVersion: 1, buttons: buttons.sort((a, b) => a.order - b.order), commands };
};

export default function BotControl() {
  const [platform, setPlatform] = useState<Platform>("telegram");
  const [rows, setRows] = useState<Partial<Record<Platform, ConfigRow>>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [authorized, setAuthorized] = useState<boolean | null>(null);\n  const [savedConfigs, setSavedConfigs] = useState<Partial<Record<Platform, BotConfig>>>({});\n  const [buttonQuery, setButtonQuery] = useState("");\n  const [buttonFilter, setButtonFilter] = useState<"all" | "enabled" | "disabled">("all");
  const current = rows[platform];
  const config = current?.config ?? EMPTY;\n  const hasUnsavedChanges = !!current && JSON.stringify(config) !== JSON.stringify(savedConfigs[platform] ?? EMPTY);\n  const visibleButtons = config.buttons.map((button, index) => ({ button, index })).filter(({ button }) => {\n    const matchesQuery = !buttonQuery.trim() || button.label.toLocaleLowerCase().includes(buttonQuery.trim().toLocaleLowerCase()) || button.id.toLowerCase().includes(buttonQuery.trim().toLowerCase());\n    const matchesFilter = buttonFilter === "all" || (buttonFilter === "enabled" ? button.enabled : !button.enabled);\n    return matchesQuery && matchesFilter;\n  });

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
      .select("platform,config,version,updated_at,published_at,published_config")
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
      setRows(next);\n      setSavedConfigs(Object.fromEntries(Object.entries(next).map(([key, row]) => [key, row?.config ?? EMPTY])) as Partial<Record<Platform, BotConfig>>);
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

  const moveButton = (index: number, direction: -1 | 1) => {
    const next = [...config.buttons];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    updateConfig({ ...config, buttons: next.map((item, order) => ({ ...item, order })) });
  };

  const restorePublished = () => {
    if (!current?.published_config) return toast.error("لا يوجد إصدار منشور لاستعادته.");
    updateConfig(safeConfig(current.published_config));
    toast.success("تمت استعادة آخر إعدادات منشورة إلى المسودة. احفظها أو انشرها عند الانتهاء.");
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
    const safeDraft = safeConfig(config);
    const { error: draftError } = await (supabase as any).from("bot_ui_configurations").upsert({
      platform,
      config: safeDraft,
      updated_by: userData.user?.id,
    }, { onConflict: "platform" });
    if (draftError) {
      setSaving(false);
      toast.error("تعذر حفظ المسودة قبل النشر. لم يتم تغيير الإصدار المنشور.");
      return;
    }
    const { error } = await (supabase as any).from("bot_ui_configurations")
      .update({
        published_config: safeDraft,
        published_by: userData.user?.id,
        published_at: new Date().toISOString(),
      })
      .eq("platform", platform);
    setSaving(false);
    if (error) {
      toast.error("تم حفظ المسودة، لكن تعذر نشرها. الإصدار المنشور لم يتغير.");
      await load();
      return;
    }
    toast.success("تم حفظ المسودة ونشر الإصدار الجديد بنجاح.");
    await load();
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
        <div className="flex gap-2">
          <Button variant="outline" onClick={restorePublished} disabled={loading || saving || !current?.published_config}><RotateCcw className="ml-2 h-4 w-4" /> استعادة المنشور</Button>
          <Button variant="outline" onClick={() => void load()} disabled={loading}><RefreshCw className="ml-2 h-4 w-4" /> تحديث</Button>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-gradient-to-l from-primary/10 via-card to-card p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/15 text-primary"><Bot className="h-6 w-6" /></div>
          <div><p className="font-bold">مركز إدارة تجربة البوت</p><p className="text-xs text-muted-foreground">تحكم آمن في القوائم والأوامر المعتمدة، مع فصل المسودة عن الإصدار المنشور.</p></div>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Badge variant={hasUnsavedChanges ? "outline" : "secondary"}>{hasUnsavedChanges ? "تعديلات غير محفوظة" : "المسودة محفوظة"}</Badge>
          <Badge variant="outline">{current?.published_at ? "يوجد إصدار منشور" : "لم يتم النشر بعد"}</Badge>
          <Badge variant="outline">v{current?.version ?? 1}</Badge>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <Button variant={platform === "telegram" ? "default" : "outline"} onClick={() => setPlatform("telegram")}><MessageCircle className="ml-2 h-4 w-4" /> Telegram</Button>
          <Button variant={platform === "discord" ? "default" : "outline"} onClick={() => setPlatform("discord")}><Bot className="ml-2 h-4 w-4" /> Discord</Button>
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1"><CheckCircle2 className="h-4 w-4 text-emerald-500" /> {config.buttons.filter((item) => item.enabled).length} زر ظاهر</span>
          <span>·</span>
          <span>{config.commands.filter((item) => item.enabled).length} أمر مفعل</span>
        </div>
      </div>
      <Card className="overflow-hidden border-primary/20 bg-gradient-to-br from-card via-card to-primary/[0.06]">
        <CardHeader className="pb-3"><CardTitle className="flex items-center gap-2 text-base"><Eye className="h-4 w-4 text-primary" /> معاينة القائمة المنشورة</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="rounded-2xl border border-white/10 bg-[#101016] p-4 text-white shadow-inner">
            <div className="mb-3 flex items-center gap-2 border-b border-white/10 pb-3"><span className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary/20 text-primary"><Bot className="h-4 w-4" /></span><div><p className="text-sm font-bold">Xpro BOOST · {platform === "telegram" ? "Telegram" : "Discord"}</p><p className="text-[10px] text-white/45">معاينة محلية للمسودة الحالية</p></div></div>
            <div className="grid grid-cols-2 gap-2">
              {config.buttons.filter((item) => item.enabled).map((item) => <div key={item.id} className="rounded-xl border border-white/10 bg-white/[0.06] px-3 py-2 text-center text-xs font-semibold">{item.label}</div>)}
              {config.buttons.every((item) => !item.enabled) && <p className="col-span-2 py-3 text-center text-xs text-white/45">لا توجد أزرار ظاهرة في هذه المسودة.</p>}
            </div>
          </div>
          <p className="text-[11px] text-muted-foreground">المعاينة توضح النصوص والترتيب والإظهار فقط؛ شكل الرسائل النهائي تحدده واجهة Telegram أو Discord.</p>
        </CardContent>
      </Card>
      <Card><CardHeader><CardTitle className="flex items-center justify-between">الأزرار والقوائم <Badge variant="secondary">{current?.published_at ? "يوجد إصدار منشور" : "إعدادات أولية"}</Badge></CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 rounded-xl border bg-muted/20 p-3 md:grid-cols-[1fr_auto]">
            <div className="relative"><Search className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input className="pr-9" value={buttonQuery} onChange={(event) => setButtonQuery(event.target.value)} placeholder="ابحث باسم الزر أو معرّفه..." aria-label="البحث في الأزرار" /></div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant={buttonFilter === "all" ? "default" : "outline"} onClick={() => setButtonFilter("all")}>الكل</Button>
              <Button size="sm" variant={buttonFilter === "enabled" ? "default" : "outline"} onClick={() => setButtonFilter("enabled")}><Eye className="ml-1 h-3.5 w-3.5" /> ظاهرة</Button>
              <Button size="sm" variant={buttonFilter === "disabled" ? "default" : "outline"} onClick={() => setButtonFilter("disabled")}><EyeOff className="ml-1 h-3.5 w-3.5" /> مخفية</Button>
            </div>
          </div>
          {visibleButtons.map(({ button, index }) => <div key={button.id} className="grid gap-2 rounded-lg border p-3 md:grid-cols-[1fr_1fr_auto_auto_auto_auto]">
            <Input aria-label="اسم الزر" value={button.label} maxLength={64} onChange={(event) => updateConfig({ ...config, buttons: config.buttons.map((item, i) => i === index ? { ...item, label: event.target.value } : item) })} />
            <Input aria-label="معرّف الوظيفة المعتمدة" value={button.action} maxLength={64} disabled />
            <Button size="icon" variant="outline" aria-label="تحريك الزر لأعلى" disabled={index === 0} onClick={() => moveButton(index, -1)}><ArrowUp className="h-4 w-4" /></Button>
            <Button size="icon" variant="outline" aria-label="تحريك الزر لأسفل" disabled={index === config.buttons.length - 1} onClick={() => moveButton(index, 1)}><ArrowDown className="h-4 w-4" /></Button>
            <Button size="sm" variant={button.enabled ? "default" : "outline"} onClick={() => updateConfig({ ...config, buttons: config.buttons.map((item, i) => i === index ? { ...item, enabled: !item.enabled } : item) })}>{button.enabled ? "ظاهر" : "مخفي"}</Button>
            <Button size="icon" variant="ghost" aria-label="تعطيل الزر وإزالته من القائمة المنشورة" disabled={!button.enabled} onClick={() => updateConfig({ ...config, buttons: config.buttons.map((item, i) => i === index ? { ...item, enabled: false } : item) })}><Trash2 className="h-4 w-4" /></Button>
          </div>)}
          {visibleButtons.length === 0 && <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">لا توجد أزرار تطابق البحث أو عامل التصفية.</p>}\n          <p className="text-xs text-muted-foreground">يمكنك تغيير الاسم والترتيب والإظهار والإخفاء للأزرار المسجلة فقط. التعطيل يُنشر كحالة مخفية؛ لا يتم حذف Callback أو إنشاء وظيفة عشوائية.</p>
        </CardContent>
      </Card>
      <Card><CardHeader><CardTitle>أوامر البوت المعتمدة</CardTitle></CardHeader><CardContent className="space-y-4">
        {config.commands.map((command, index) => <div key={command.id} className="grid gap-2 rounded-lg border p-3 md:grid-cols-[1fr_2fr_auto_auto]">
          <Input aria-label="اسم الأمر" value={command.id} maxLength={32} disabled />
          <Input aria-label="وصف الأمر" value={command.description} maxLength={100} onChange={(event) => updateConfig({ ...config, commands: config.commands.map((item, i) => i === index ? { ...item, description: event.target.value } : item) })} />
          <Button size="sm" variant={command.enabled ? "default" : "outline"} onClick={() => updateConfig({ ...config, commands: config.commands.map((item, i) => i === index ? { ...item, enabled: !item.enabled } : item) })}>{command.enabled ? "مفعل" : "معطل"}</Button>
          <Button size="icon" variant="ghost" aria-label="تعطيل الأمر من القائمة المنشورة" disabled={!command.enabled} onClick={() => updateConfig({ ...config, commands: config.commands.map((item, i) => i === index ? { ...item, enabled: false } : item) })}><Trash2 className="h-4 w-4" /></Button>
        </div>)}
        <p className="text-xs text-muted-foreground">يمكن تخصيص وصف وإظهار الأوامر الموجودة فقط؛ لا يتم إنشاء أوامر تنفيذ جديدة من لوحة الموقع.</p>
      </CardContent></Card>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4">
        <div className="space-y-1"><p className="text-sm font-semibold">{hasUnsavedChanges ? "لديك تعديلات لم تُحفظ بعد" : "كل التعديلات محفوظة"}</p><p className="text-xs text-muted-foreground">النشر يحفظ المسودة أولاً ثم يحدّث الإصدار المنشور. لا يضيف وظائف جديدة ولا يغيّر صلاحيات الأزرار.</p></div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => void saveDraft()} disabled={saving || loading || !current || !hasUnsavedChanges}><Save className="ml-2 h-4 w-4" /> حفظ المسودة</Button>
          <Button onClick={() => void publishConfig()} disabled={saving || loading || !current || !hasUnsavedChanges}><Bot className="ml-2 h-4 w-4" /> {saving ? "جارٍ النشر..." : "نشر إعدادات الأزرار"}</Button>
        </div>
      </div>
    </div>
  </DashboardLayout>;
}
