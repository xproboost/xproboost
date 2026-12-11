import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, BriefcaseBusiness, FileUp, Loader2, ShieldCheck } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { toast } from "@/hooks/use-toast";
import xproLogo from "@/assets/xpro-logo.png";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

type RequestedRole = "booster" | "marketer" | "employee";
type RoleApplication = Database["public"]["Tables"]["role_applications"]["Row"];
type ApplicationGame = Database["public"]["Tables"]["role_application_games"]["Row"];
type ApplicationEvidence = Database["public"]["Tables"]["role_application_evidence"]["Row"];
type GameOption = Pick<Database["public"]["Tables"]["games"]["Row"], "id" | "name">;

type GameDetails = {
  account_identifier: string;
  account_level: string;
  account_region: string;
  account_notes: string;
};

type ApplicationForm = {
  experienceYears: string;
  skillLevel: string;
  skills: string;
  experienceSummary: string;
  availability: string;
  portfolioUrls: string;
  socialLinks: string;
  additionalNotes: string;
};

const emptyForm: ApplicationForm = {
  experienceYears: "0",
  skillLevel: "intermediate",
  skills: "",
  experienceSummary: "",
  availability: "",
  portfolioUrls: "",
  socialLinks: "",
  additionalNotes: "",
};

const roleOptions: { value: RequestedRole; label: string; description: string }[] = [
  { value: "booster", label: "بوستر / منفّذ خدمات", description: "تنفيذ خدمات الألعاب والطلبات وفق معايير الجودة." },
  { value: "marketer", label: "مسوّق", description: "التسويق وجلب العملاء وإدارة الإحالات." },
  { value: "employee", label: "موظف فريق", description: "العمل ضمن عمليات الدعم والإدارة والتشغيل." },
];

const evidenceOptions = [
  { value: "profile_photo", label: "صورة الملف الشخصي" },
  { value: "portfolio", label: "معرض أعمال / Portfolio" },
  { value: "game_account_proof", label: "إثبات حساب لعبة" },
  { value: "identity_document", label: "إثبات هوية" },
  { value: "selfie_with_identity", label: "صورة تحقق شخصية" },
  { value: "brand_verification", label: "إثبات علامة أو نشاط" },
  { value: "other", label: "مستند آخر" },
];

const statusMeta: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  pending: { label: "قيد المراجعة", variant: "secondary" },
  needs_changes: { label: "مطلوب استكمال بيانات", variant: "outline" },
  approved: { label: "مقبول", variant: "default" },
  rejected: { label: "مرفوض", variant: "destructive" },
};

const roleLabel = (role: string) => roleOptions.find((item) => item.value === role)?.label || role;
const allowedMimeTypes = new Set(["image/jpeg", "image/png", "image/webp", "application/pdf"]);
const MAX_EVIDENCE_SIZE = 10 * 1024 * 1024;

const ApplyRole = () => {
  const { user } = useAuth();
  const [applications, setApplications] = useState<RoleApplication[]>([]);
  const [games, setGames] = useState<GameOption[]>([]);
  const [selectedRole, setSelectedRole] = useState<RequestedRole>("booster");
  const [form, setForm] = useState<ApplicationForm>(emptyForm);
  const [applicationGames, setApplicationGames] = useState<ApplicationGame[]>([]);
  const [evidence, setEvidence] = useState<ApplicationEvidence[]>([]);
  const [selectedGameIds, setSelectedGameIds] = useState<string[]>([]);
  const [gameDetails, setGameDetails] = useState<Record<string, GameDetails>>({});
  const [files, setFiles] = useState<File[]>([]);
  const [evidenceType, setEvidenceType] = useState("portfolio");
  const [evidenceGameId, setEvidenceGameId] = useState("none");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const activeForRole = useMemo(
    () => applications.find((item) => item.requested_role === selectedRole && ["pending", "needs_changes", "approved"].includes(item.status)) || null,
    [applications, selectedRole],
  );
  const isEditable = !activeForRole || activeForRole.status === "pending" || activeForRole.status === "needs_changes";

  const loadApplicationDetails = useCallback(async (applicationId: string) => {
    const [gamesResult, evidenceResult] = await Promise.all([
      supabase.from("role_application_games").select("*").eq("application_id", applicationId),
      supabase.from("role_application_evidence").select("*").eq("application_id", applicationId).order("created_at", { ascending: false }),
    ]);

    if (gamesResult.error || evidenceResult.error) {
      toast({
        title: "تعذر تحميل تفاصيل الطلب",
        description: gamesResult.error?.message || evidenceResult.error?.message || "حاول مرة أخرى.",
        variant: "destructive",
      });
      return;
    }

    const rows = gamesResult.data || [];
    setApplicationGames(rows);
    setSelectedGameIds(rows.map((item) => item.game_id));
    setGameDetails(Object.fromEntries(rows.map((item) => [item.game_id, {
      account_identifier: item.account_identifier,
      account_level: item.account_level || "",
      account_region: item.account_region || "",
      account_notes: item.account_notes || "",
    }])));
    setEvidence(evidenceResult.data || []);
  }, []);

  const loadData = useCallback(async () => {
    if (!user) { setLoading(false); return; }
    setLoading(true);
    const [applicationsResult, gamesResult] = await Promise.all([
      supabase.from("role_applications").select("*").eq("user_id", user.id).order("created_at", { ascending: false }),
      supabase.from("games").select("id, name").eq("is_active", true).order("name"),
    ]);

    if (applicationsResult.error || gamesResult.error) {
      toast({
        title: "تعذر تحميل بوابة التقديم",
        description: applicationsResult.error?.message || gamesResult.error?.message || "تحقق من اتصالك وحاول مرة أخرى.",
        variant: "destructive",
      });
      setLoading(false);
      return;
    }

    setApplications(applicationsResult.data || []);
    setGames(gamesResult.data || []);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    setApplicationGames([]);
    setEvidence([]);
    setSelectedGameIds([]);
    setGameDetails({});
    setFiles([]);
    setEvidenceGameId("none");
    if (!activeForRole) {
      setForm(emptyForm);
      return;
    }

    const social = activeForRole.social_links as { links?: string[] } | null;
    const answers = activeForRole.additional_answers as { notes?: string } | null;
    setForm({
      experienceYears: String(activeForRole.experience_years ?? 0),
      skillLevel: activeForRole.skill_level || "intermediate",
      skills: (activeForRole.skills || []).join(", "),
      experienceSummary: activeForRole.experience_summary || "",
      availability: activeForRole.availability || "",
      portfolioUrls: (activeForRole.portfolio_urls || []).join("\n"),
      socialLinks: (social?.links || []).join("\n"),
      additionalNotes: answers?.notes || "",
    });
    void loadApplicationDetails(activeForRole.id);
  }, [activeForRole, loadApplicationDetails]);

  const updateForm = <K extends keyof ApplicationForm>(key: K, value: ApplicationForm[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const toggleGame = (gameId: string, checked: boolean) => {
    setSelectedGameIds((current) => checked
      ? [...new Set([...current, gameId])]
      : current.filter((id) => id !== gameId));
    setGameDetails((current) => ({
      ...current,
      [gameId]: current[gameId] || { account_identifier: "", account_level: "", account_region: "", account_notes: "" },
    }));
  };

  const updateGameDetails = (gameId: string, key: keyof GameDetails, value: string) => {
    setGameDetails((current) => ({
      ...current,
      [gameId]: {
        ...(current[gameId] || { account_identifier: "", account_level: "", account_region: "", account_notes: "" }),
        [key]: value,
      },
    }));
  };

  const openEvidence = async (item: ApplicationEvidence) => {
    const { data, error } = await supabase.storage.from("role-application-evidence").createSignedUrl(item.object_path, 300);
    if (error || !data?.signedUrl) {
      toast({ title: "تعذر فتح الملف", description: error?.message || "الرابط المؤقت غير متاح.", variant: "destructive" });
      return;
    }
    window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!user || !isEditable || saving) return;

    const experienceYears = Number(form.experienceYears);
    if (!Number.isInteger(experienceYears) || experienceYears < 0 || experienceYears > 80) {
      toast({ title: "سنوات الخبرة غير صحيحة", description: "أدخل رقمًا صحيحًا بين 0 و80.", variant: "destructive" });
      return;
    }
    if (form.experienceSummary.trim().length < 30 || form.experienceSummary.trim().length > 5000) {
      toast({ title: "وصف الخبرة مطلوب", description: "اكتب وصفًا واضحًا من 30 إلى 5000 حرف.", variant: "destructive" });
      return;
    }

    const portfolioUrls = form.portfolioUrls.split(/\r?\n/).map((item) => item.trim()).filter(Boolean);
    const socialLinks = form.socialLinks.split(/\r?\n/).map((item) => item.trim()).filter(Boolean);
    try {
      for (const value of [...portfolioUrls, ...socialLinks]) {
        const url = new URL(value);
        if (!["http:", "https:"].includes(url.protocol)) throw new Error("كل الروابط يجب أن تبدأ بـ https:// أو http://");
      }
    } catch (error) {
      toast({ title: "رابط غير صحيح", description: error instanceof Error ? error.message : "راجع الروابط المدخلة.", variant: "destructive" });
      return;
    }

    if (selectedRole === "booster") {
      if (!selectedGameIds.length) {
        toast({ title: "اختر لعبة واحدة على الأقل", description: "طلب البوستر يحتاج إلى تحديد الألعاب التي تستطيع تنفيذ خدماتها.", variant: "destructive" });
        return;
      }
      const missingAccount = selectedGameIds.some((gameId) => {
        const identifier = gameDetails[gameId]?.account_identifier.trim() || "";
        return identifier.length < 2 || identifier.length > 120;
      });
      if (missingAccount) {
        toast({ title: "معرف الحساب غير صحيح", description: "أدخل معرفًا من 2 إلى 120 حرفًا لكل لعبة اخترتها.", variant: "destructive" });
        return;
      }
    }

    if (files.length > 10) {
      toast({ title: "عدد الملفات كبير", description: "يمكنك رفع 10 ملفات كحد أقصى في كل مرة.", variant: "destructive" });
      return;
    }
    if (files.some((file) => !allowedMimeTypes.has(file.type) || file.size <= 0 || file.size > MAX_EVIDENCE_SIZE || file.name.length > 255)) {
      toast({ title: "ملف غير مقبول", description: "المسموح صور JPG/PNG/WEBP أو PDF، وبحد أقصى 10MB لكل ملف.", variant: "destructive" });
      return;
    }
    if (files.length && evidenceType === "game_account_proof" &&
      (evidenceGameId === "none" || !selectedGameIds.includes(evidenceGameId))) {
      toast({ title: "حدد اللعبة المرتبطة بالإثبات", description: "اختر لعبة من الألعاب المحددة في الطلب.", variant: "destructive" });
      return;
    }

    setSaving(true);
    try {
      const payload = {
        experience_years: experienceYears,
        skill_level: form.skillLevel,
        skills: form.skills.split(/[,\n]/).map((item) => item.trim()).filter(Boolean).slice(0, 50),
        experience_summary: form.experienceSummary.trim(),
        availability: form.availability.trim() || null,
        portfolio_urls: portfolioUrls,
        social_links: { links: socialLinks },
        additional_answers: { notes: form.additionalNotes.trim() },
      };

      let savedApplication: RoleApplication;
      if (activeForRole) {
        const { data, error } = await supabase.from("role_applications")
          .update(payload)
          .eq("id", activeForRole.id)
          .eq("user_id", user.id)
          .select("*")
          .single();
        if (error || !data) throw new Error(error?.message || "تعذر حفظ تعديلات الطلب.");
        savedApplication = data;
      } else {
        const { data, error } = await supabase.from("role_applications")
          .insert({ ...payload, user_id: user.id, requested_role: selectedRole })
          .select("*")
          .single();
        if (error || !data) throw new Error(error?.message || "تعذر إنشاء الطلب.");
        savedApplication = data;
      }

      if (selectedRole === "booster") {
        const rows = selectedGameIds.map((gameId) => ({
          application_id: savedApplication.id,
          user_id: user.id,
          game_id: gameId,
          account_identifier: gameDetails[gameId].account_identifier.trim(),
          account_level: gameDetails[gameId].account_level.trim() || null,
          account_region: gameDetails[gameId].account_region.trim() || null,
          account_notes: gameDetails[gameId].account_notes.trim() || null,
        }));
        const { error: upsertError } = await supabase.from("role_application_games")
          .upsert(rows, { onConflict: "application_id,game_id" });
        if (upsertError) throw new Error("تم حفظ الطلب، لكن تعذر حفظ بيانات الألعاب: " + upsertError.message);

        const staleIds = applicationGames.filter((item) => !selectedGameIds.includes(item.game_id)).map((item) => item.id);
        if (staleIds.length) {
          const { error: deleteError } = await supabase.from("role_application_games").delete().in("id", staleIds);
          if (deleteError) throw new Error("تم حفظ الطلب، لكن تعذر حذف الألعاب التي أزلتها: " + deleteError.message);
        }
      }

      for (const file of files) {
        const extension = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "file";
        const objectPath = user.id + "/" + savedApplication.id + "/" + crypto.randomUUID() + "." + extension;
        const { error: uploadError } = await supabase.storage.from("role-application-evidence")
          .upload(objectPath, file, { contentType: file.type, upsert: false });
        if (uploadError) throw new Error("تعذر رفع الملف " + file.name + ": " + uploadError.message);

        const { error: evidenceError } = await supabase.from("role_application_evidence").insert({
          application_id: savedApplication.id,
          user_id: user.id,
          object_path: objectPath,
          file_name: file.name.slice(0, 255),
          content_type: file.type,
          file_size_bytes: file.size,
          evidence_type: evidenceType,
          game_id: evidenceType === "game_account_proof" ? evidenceGameId : null,
        });
        if (evidenceError) {
          const { error: cleanupError } = await supabase.storage.from("role-application-evidence").remove([objectPath]);
          if (cleanupError) console.error("Role application evidence cleanup failed:", cleanupError.message);
          throw new Error("تم رفع الملف لكن تعذر تسجيل بياناته: " + evidenceError.message);
        }
      }

      setFiles([]);
      toast({
        title: activeForRole ? "تم حفظ التعديلات" : "تم إرسال طلب الانضمام",
        description: "يمكنك متابعة حالة الطلب من هذه الصفحة. ستظهر ملاحظات المراجعة هنا عند الحاجة.",
      });
      await loadData();
    } catch (error) {
      toast({
        title: "تعذر إكمال حفظ الطلب",
        description: error instanceof Error ? error.message : "حدث خطأ غير متوقع. حاول مرة أخرى.",
        variant: "destructive",
      });
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="min-h-screen grid place-items-center bg-background"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="min-h-screen bg-background circuit-pattern" dir="rtl">
      <nav className="sticky top-0 z-20 border-b border-border/40 bg-background/90 backdrop-blur-lg">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <Link to="/" className="flex items-center gap-2"><img src={xproLogo} alt="Xpro BOOST" className="h-9" /></Link>
          <Button asChild variant="ghost" size="sm"><Link to="/"><ArrowLeft className="ml-2 h-4 w-4" />العودة للموقع</Link></Button>
        </div>
      </nav>

      <main className="mx-auto max-w-5xl space-y-6 p-4 py-8 md:p-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-primary"><BriefcaseBusiness className="h-5 w-5" /><span className="text-sm font-semibold">Xpro BOOST Team</span></div>
          <h1 className="text-3xl font-bold">بوابة الانضمام للفريق</h1>
          <p className="text-muted-foreground">قدّم بياناتك وخبراتك، وارفع الإثباتات المطلوبة، وتابع حالة المراجعة من مكان واحد.</p>
        </div>

        {applications.length > 0 && (
          <Card className="glass-card">
            <CardHeader><CardTitle>طلباتك السابقة والحالية</CardTitle><CardDescription>كل طلب مرتبط بحسابك ولا يمكن للمستخدمين الآخرين الاطلاع عليه.</CardDescription></CardHeader>
            <CardContent className="space-y-3">
              {applications.map((item) => (
                <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/60 p-3">
                  <div>
                    <p className="font-semibold">{roleLabel(item.requested_role)}</p>
                    <p className="text-xs text-muted-foreground">{new Date(item.created_at).toLocaleDateString("ar-EG")}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={statusMeta[item.status]?.variant || "secondary"}>{statusMeta[item.status]?.label || item.status}</Badge>
                    <Button size="sm" variant="outline" onClick={() => setSelectedRole(item.requested_role as RequestedRole)}>فتح الطلب</Button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        <Card className="glass-card border-glow">
          <CardHeader>
            <CardTitle>بيانات طلب الانضمام</CardTitle>
            <CardDescription>اختر الدور المطلوب. يمكنك تقديم طلبات منفصلة لأكثر من دور، مع الاحتفاظ بسجل كل طلب.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="space-y-2">
                <Label>الدور المطلوب</Label>
                <Select value={selectedRole} onValueChange={(value) => setSelectedRole(value as RequestedRole)}>
                  <SelectTrigger><SelectValue placeholder="اختر الدور" /></SelectTrigger>
                  <SelectContent>{roleOptions.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}</SelectContent>
                </Select>
                <p className="text-sm text-muted-foreground">{roleOptions.find((item) => item.value === selectedRole)?.description}</p>
              </div>

              {activeForRole?.status === "needs_changes" && activeForRole.reviewer_note && (
                <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4">
                  <p className="font-semibold text-amber-500">مطلوب استكمال بيانات</p>
                  <p className="mt-1 text-sm">{activeForRole.reviewer_note}</p>
                  <p className="mt-2 text-xs text-muted-foreground">عدّل البيانات المطلوبة واحفظها؛ سيظهر التحديث للمراجع مع بقاء سجل المراجعة محفوظًا.</p>
                </div>
              )}

              {activeForRole?.status === "approved" && (
                <div className="flex items-center gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4">
                  <ShieldCheck className="h-6 w-6 text-emerald-500" />
                  <div><p className="font-semibold">تم قبول طلبك</p><p className="text-sm text-muted-foreground">تم اعتماد هذا الدور. لا يمكن تعديل الطلب بعد الموافقة.</p></div>
                </div>
              )}

              {activeForRole?.site_verification_code && (
                <div className="rounded-xl border border-primary/30 bg-primary/5 p-4">
                  <p className="text-sm font-semibold">رمز التحقق الخاص بطلبك</p>
                  <p className="my-2 font-mono text-2xl font-bold tracking-widest text-primary">{activeForRole.site_verification_code}</p>
                  <p className="text-xs text-muted-foreground">استخدم الرمز عند تجهيز إثباتاتك ليتمكن فريق المراجعة من ربطها بطلبك. لا تضع بيانات الدخول أو كلمات المرور داخل أي ملف.</p>
                </div>
              )}

              <fieldset disabled={!isEditable || saving} className="space-y-5 disabled:opacity-70">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="experience-years">سنوات الخبرة</Label>
                    <Input id="experience-years" type="number" min="0" max="80" step="1" value={form.experienceYears} onChange={(event) => updateForm("experienceYears", event.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label>مستوى المهارة</Label>
                    <Select value={form.skillLevel} onValueChange={(value) => updateForm("skillLevel", value)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="beginner">مبتدئ</SelectItem>
                        <SelectItem value="intermediate">متوسط</SelectItem>
                        <SelectItem value="advanced">متقدم</SelectItem>
                        <SelectItem value="expert">خبير</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="skills">المهارات (افصل بينها بفاصلة)</Label>
                  <Input id="skills" value={form.skills} onChange={(event) => updateForm("skills", event.target.value)} placeholder="التواصل، إدارة الوقت، خبرة الألعاب..." />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="experience-summary">ملخص الخبرة *</Label>
                  <Textarea id="experience-summary" value={form.experienceSummary} onChange={(event) => updateForm("experienceSummary", event.target.value)} rows={5} maxLength={5000} placeholder="اشرح خبرتك، الأعمال السابقة، النتائج التي حققتها، ولماذا أنت مناسب للدور..." />
                  <p className="text-xs text-muted-foreground">30 حرفًا على الأقل، وبحد أقصى 5000 حرف.</p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="availability">التفرغ ومواعيد العمل</Label>
                  <Input id="availability" value={form.availability} onChange={(event) => updateForm("availability", event.target.value)} placeholder="مثال: 4 ساعات يوميًا، مساءً..." />
                </div>

                {selectedRole === "booster" && (
                  <div className="space-y-3 rounded-xl border border-border/60 p-4">
                    <div><h3 className="font-semibold">الألعاب والحسابات التي تستطيع العمل عليها *</h3><p className="text-xs text-muted-foreground">اختر الألعاب وأدخل معرف الحساب لكل لعبة. لا ترسل كلمة المرور مطلقًا.</p></div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {games.map((game) => {
                        const selected = selectedGameIds.includes(game.id);
                        const details = gameDetails[game.id] || { account_identifier: "", account_level: "", account_region: "", account_notes: "" };
                        return (
                          <div key={game.id} className="space-y-3 rounded-lg border border-border/60 p-3">
                            <div className="flex items-center gap-2">
                              <Checkbox checked={selected} onCheckedChange={(checked) => toggleGame(game.id, checked === true)} id={\`game-\${game.id}\`} />
                              <Label htmlFor={\`game-\${game.id}\`} className="font-medium">{game.name}</Label>
                            </div>
                            {selected && (
                              <div className="grid gap-2">
                                <Input value={details.account_identifier} onChange={(event) => updateGameDetails(game.id, "account_identifier", event.target.value)} placeholder="معرف الحساب / Player ID *" />
                                <Input value={details.account_level} onChange={(event) => updateGameDetails(game.id, "account_level", event.target.value)} placeholder="المستوى (اختياري)" />
                                <Input value={details.account_region} onChange={(event) => updateGameDetails(game.id, "account_region", event.target.value)} placeholder="السيرفر / المنطقة (اختياري)" />
                                <Input value={details.account_notes} onChange={(event) => updateGameDetails(game.id, "account_notes", event.target.value)} placeholder="ملاحظات (اختياري)" />
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                    {!games.length && <p className="text-sm text-muted-foreground">لا توجد ألعاب نشطة متاحة حاليًا. حاول لاحقًا.</p>}
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="portfolio">روابط معرض الأعمال (رابط في كل سطر)</Label>
                    <Textarea id="portfolio" value={form.portfolioUrls} onChange={(event) => updateForm("portfolioUrls", event.target.value)} rows={3} placeholder="https://..." />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="social-links">روابط حسابات التواصل (رابط في كل سطر)</Label>
                    <Textarea id="social-links" value={form.socialLinks} onChange={(event) => updateForm("socialLinks", event.target.value)} rows={3} placeholder="https://..." />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="additional-notes">معلومات إضافية</Label>
                  <Textarea id="additional-notes" value={form.additionalNotes} onChange={(event) => updateForm("additionalNotes", event.target.value)} rows={3} placeholder="أي تفاصيل تساعد فريق المراجعة..." />
                </div>

                <div className="space-y-3 rounded-xl border border-border/60 p-4">
                  <div className="flex items-center gap-2"><FileUp className="h-5 w-5 text-primary" /><h3 className="font-semibold">إثباتات ومستندات داعمة</h3></div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label>نوع الإثبات للملفات الجديدة</Label>
                      <Select value={evidenceType} onValueChange={setEvidenceType}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>{evidenceOptions.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                    {evidenceType === "game_account_proof" && (
                      <div className="space-y-2">
                        <Label>اللعبة المرتبطة بالإثبات</Label>
                        <Select value={evidenceGameId} onValueChange={setEvidenceGameId}>
                          <SelectTrigger><SelectValue placeholder="اختر اللعبة" /></SelectTrigger>
                          <SelectContent>{games.filter((game) => selectedGameIds.includes(game.id)).map((game) => <SelectItem key={game.id} value={game.id}>{game.name}</SelectItem>)}</SelectContent>
                        </Select>
                      </div>
                    )}
                  </div>
                  <Input type="file" multiple accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf" onChange={(event) => setFiles(Array.from(event.target.files || []))} />
                  <p className="text-xs text-muted-foreground">JPG / PNG / WEBP / PDF — حد أقصى 10MB لكل ملف. تُحفظ الملفات في مساحة خاصة ولا تظهر للعامة.</p>
                  {files.length > 0 && <ul className="space-y-1 text-sm">{files.map((file, index) => <li key={file.name + file.size + index} className="text-muted-foreground">{file.name} ({(file.size / 1024 / 1024).toFixed(2)} MB)</li>)}</ul>}
                  {evidence.length > 0 && (
                    <div className="space-y-2 border-t border-border/50 pt-3">
                      <p className="text-sm font-semibold">الملفات المرفوعة سابقًا</p>
                      {evidence.map((item) => (
                        <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                          <span>{item.file_name}</span>
                          <Button type="button" size="sm" variant="outline" onClick={() => void openEvidence(item)}>فتح الملف</Button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </fieldset>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/50 pt-4">
                <p className="text-xs text-muted-foreground">بإرسال الطلب، تؤكد أن البيانات صحيحة وأنك لا تشارك كلمات مرور أو بيانات دفع.</p>
                <Button type="submit" disabled={!isEditable || saving} className="min-w-44">
                  {saving ? <><Loader2 className="ml-2 h-4 w-4 animate-spin" />جارٍ الحفظ...</> : activeForRole ? "حفظ التعديلات" : "إرسال طلب الانضمام"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <div className="rounded-xl border border-border/50 p-4 text-sm text-muted-foreground">
          <p className="font-semibold text-foreground">حماية بياناتك</p>
          <p className="mt-1">الإثباتات خاصة ويُسمح بالوصول إليها للمستخدم صاحب الطلب والمراجعين المخولين فقط. لا ترفع كلمات مرور أو رموز دخول أو بيانات بطاقات.</p>
        </div>
      </main>
    </div>
  );
};

export default ApplyRole;
