import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { getKycSignedMedia, type KycMediaType } from "@/lib/kyc-media";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { motion } from "framer-motion";
import { toast } from "@/hooks/use-toast";
import {
  ShieldCheck, Loader2, Search, CheckCircle, XCircle, Clock, Eye, Users, FileCheck, FileX, Image,
} from "lucide-react";

interface KYCRecord {
  id: string;
  bot_user_id: string;
  full_name: string | null;
  email: string | null;
  id_photo_url: string | null;
  selfie_photo_url: string | null;
  status: string;
  admin_notes: string | null;
  created_at: string;
  updated_at: string;
  bot_user?: {
    first_name: string | null;
    last_name: string | null;
    username: string | null;
    telegram_id: number;
  };
}

const AdminKYC = () => {
  const [loading, setLoading] = useState(true);
  const [records, setRecords] = useState<KYCRecord[]>([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "pending" | "approved" | "rejected">("all");
  const [viewing, setViewing] = useState<KYCRecord | null>(null);
  const [adminNotes, setAdminNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoLoading, setPhotoLoading] = useState(false);
  const [stats, setStats] = useState({ total: 0, pending: 0, approved: 0, rejected: 0 });

  useEffect(() => { loadRecords(); }, []);

  const loadRecords = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("kyc_verifications")
      .select("*, bot_user:bot_user_id(first_name, last_name, username, telegram_id)")
      .order("created_at", { ascending: false });

    const list = (data || []) as unknown as KYCRecord[];
    setRecords(list);
    setStats({
      total: list.length,
      pending: list.filter(r => r.status === "pending").length,
      approved: list.filter(r => r.status === "approved").length,
      rejected: list.filter(r => r.status === "rejected").length,
    });
    setLoading(false);
  };

  const openReview = (r: KYCRecord) => {
    setPhotoPreview(null);
    setViewing(r);
    setAdminNotes(r.admin_notes || "");
  };

  const openPhotoPreview = async (verificationId: string, mediaType: KycMediaType) => {
    if (photoLoading) return;
    setPhotoLoading(true);
    setPhotoPreview(null);
    try {
      const signedUrl = await getKycSignedMedia(verificationId, mediaType);
      setPhotoPreview(signedUrl);
    } catch {
      toast({
        title: "تعذر عرض المستند",
        description: "لم يتم الحصول على رابط آمن للمستند. لا يتم عرض الروابط القديمة أو العامة.",
        variant: "destructive",
      });
    } finally {
      setPhotoLoading(false);
    }
  };

  const updateStatus = async (status: "approved" | "rejected") => {
    if (!viewing) return;
    setSaving(true);

    const { error } = await supabase.from("kyc_verifications").update({
      status,
      admin_notes: adminNotes.trim() || null,
    }).eq("id", viewing.id);

    if (error) {
      toast({ title: "خطأ", description: error.message, variant: "destructive" });
    } else {
      toast({
        title: status === "approved" ? "✅ تم القبول" : "❌ تم الرفض",
        description: `تم ${status === "approved" ? "قبول" : "رفض"} طلب التحقق`,
      });

      // Notify via Telegram
      if (viewing.bot_user?.telegram_id) {
        const msg = status === "approved"
          ? `🎉🎉🎉\n\n` +
            `<b>مبروك! تم قبولك في فريق XproBOOST! 🏆</b>\n\n` +
            `━━━━━━━━━━━━━━━━━━\n\n` +
            `🌟 أهلاً بك يا بطل! لقد اجتزت عملية التحقق بنجاح.\n\n` +
            `✅ يمكنك الآن:\n` +
            `  🎮 استقبال طلبات التعزيز\n` +
            `  💰 كسب الأرباح من كل طلب\n` +
            `  🏆 المنافسة على لوحة المتصدرين\n` +
            `  ⭐ بناء سمعتك وتقييمك\n\n` +
            `━━━━━━━━━━━━━━━━━━\n\n` +
            `💡 <b>نصيحة:</b> اختر ألعابك المفضلة من "ألعابي" لتحصل على إشعارات الطلبات الجديدة!\n\n` +
            `🚀 <b>حان وقت البداية — نتمنى لك التوفيق!</b>`
          : `❌ <b>تم رفض طلب التحقق</b>\n\n${adminNotes ? `📝 السبب: ${adminNotes}\n\n` : ""}يمكنك إعادة التقديم من القائمة الرئيسية.`;

        try {
          await supabase.functions.invoke("telegram-bot", {
            body: { action: "notify", telegram_id: viewing.bot_user.telegram_id, message: msg },
          });
        } catch { /* silent */ }
      }

      loadRecords();
      setViewing(null);
    }
    setSaving(false);
  };

  const filtered = records.filter(r => {
    if (filter !== "all" && r.status !== filter) return false;
    const q = search.toLowerCase();
    if (!q) return true;
    return (r.full_name || "").toLowerCase().includes(q)
      || (r.email || "").toLowerCase().includes(q)
      || (r.bot_user?.username || "").toLowerCase().includes(q);
  });

  const statusBadge = (status: string) => {
    switch (status) {
      case "pending": return <Badge variant="outline" className="bg-amber-500/10 text-amber-400 border-amber-500/30"><Clock className="h-3 w-3 ml-1" />قيد المراجعة</Badge>;
      case "approved": return <Badge className="bg-gaming-green/20 text-gaming-green border-gaming-green/30"><CheckCircle className="h-3 w-3 ml-1" />مقبول</Badge>;
      case "rejected": return <Badge variant="destructive"><XCircle className="h-3 w-3 ml-1" />مرفوض</Badge>;
      default: return <Badge variant="secondary">{status}</Badge>;
    }
  };

  if (loading) {
    return <DashboardLayout><div className="flex items-center justify-center min-h-[60vh]"><Loader2 className="h-10 w-10 animate-spin text-primary" /></div></DashboardLayout>;
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <h1 className="font-display text-3xl font-bold flex items-center gap-3">
            <ShieldCheck className="h-8 w-8 text-primary" />
            إدارة التحقق (KYC)
          </h1>
          <p className="text-muted-foreground mt-1">مراجعة طلبات التحقق من هوية المعززين</p>
        </motion.div>

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: "الإجمالي", value: stats.total, icon: Users, color: "text-purple-400", bg: "bg-purple-500/10" },
            { label: "قيد المراجعة", value: stats.pending, icon: Clock, color: "text-amber-400", bg: "bg-amber-500/10" },
            { label: "مقبول", value: stats.approved, icon: FileCheck, color: "text-gaming-green", bg: "bg-gaming-green/10" },
            { label: "مرفوض", value: stats.rejected, icon: FileX, color: "text-red-400", bg: "bg-red-500/10" },
          ].map((s, i) => (
            <motion.div key={s.label} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
              <Card className="glass-card border-glow">
                <CardContent className="flex items-center gap-4 p-4">
                  <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${s.bg}`}>
                    <s.icon className={`h-6 w-6 ${s.color}`} />
                  </div>
                  <div>
                    <p className="text-2xl font-display font-bold">{s.value}</p>
                    <p className="text-sm text-muted-foreground">{s.label}</p>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>

        {/* Filters & Table */}
        <Card className="glass-card">
          <CardHeader className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <CardTitle className="font-display text-xl flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-primary" />
              طلبات التحقق ({filtered.length})
            </CardTitle>
            <div className="flex items-center gap-2 flex-wrap">
              {(["all", "pending", "approved", "rejected"] as const).map(f => (
                <Button key={f} size="sm" variant={filter === f ? "default" : "outline"}
                  onClick={() => setFilter(f)} className="text-xs">
                  {{ all: "الكل", pending: "قيد المراجعة", approved: "مقبول", rejected: "مرفوض" }[f]}
                </Button>
              ))}
              <div className="relative w-48">
                <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input placeholder="بحث..." value={search} onChange={e => setSearch(e.target.value)} className="pr-9 bg-secondary/50 h-9 text-xs" />
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>المعزز</TableHead>
                    <TableHead>الاسم الكامل</TableHead>
                    <TableHead>الإيميل</TableHead>
                    <TableHead>الصور</TableHead>
                    <TableHead>الحالة</TableHead>
                    <TableHead>التاريخ</TableHead>
                    <TableHead>إجراءات</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center py-12 text-muted-foreground">
                        <ShieldCheck className="h-10 w-10 mx-auto mb-2 opacity-30" />
                        لا توجد طلبات
                      </TableCell>
                    </TableRow>
                  ) : filtered.map((r, i) => (
                    <motion.tr key={r.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.02 }}
                      className="border-b border-border/50 hover:bg-secondary/30 transition-colors">
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-medium">{r.bot_user?.first_name || ""} {r.bot_user?.last_name || ""}</span>
                          {r.bot_user?.username && <span className="text-xs text-muted-foreground">@{r.bot_user.username}</span>}
                        </div>
                      </TableCell>
                      <TableCell className="font-medium">{r.full_name || "—"}</TableCell>
                      <TableCell className="text-sm">{r.email || "—"}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          {r.id_photo_url ? (
                            <Button variant="ghost" size="icon" className="h-7 w-7 hover:bg-primary/10"
                              onClick={() => void openPhotoPreview(r.id, "id_photo")} disabled={photoLoading} title="عرض آمن لصورة الهوية">
                              <Image className="h-4 w-4 text-blue-400" />
                            </Button>
                          ) : <span className="text-xs text-muted-foreground">❌</span>}
                          {r.selfie_photo_url ? (
                            <Button variant="ghost" size="icon" className="h-7 w-7 hover:bg-primary/10"
                              onClick={() => void openPhotoPreview(r.id, "selfie_photo")} disabled={photoLoading} title="عرض آمن للسيلفي">
                              <Image className="h-4 w-4 text-purple-400" />
                            </Button>
                          ) : <span className="text-xs text-muted-foreground">❌</span>}
                        </div>
                      </TableCell>
                      <TableCell>{statusBadge(r.status)}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{new Date(r.created_at).toLocaleDateString("ar")}</TableCell>
                      <TableCell>
                        <Button variant="ghost" size="sm" className="hover:bg-primary/10 hover:text-primary" onClick={() => openReview(r)}>
                          <Eye className="h-4 w-4 ml-1" /> مراجعة
                        </Button>
                      </TableCell>
                    </motion.tr>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Review Dialog */}
      <Dialog open={!!viewing} onOpenChange={() => setViewing(null)}>
        <DialogContent className="glass-card border-glow max-w-2xl" dir="rtl">
          <DialogHeader>
            <DialogTitle className="font-display text-xl flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-primary" />
              مراجعة طلب التحقق
            </DialogTitle>
          </DialogHeader>
          {viewing && (
            <div className="space-y-5 py-2">
              {/* User info */}
              <div className="grid grid-cols-2 gap-4 p-4 rounded-lg bg-secondary/50">
                <div>
                  <p className="text-xs text-muted-foreground">المعزز</p>
                  <p className="font-medium">{viewing.bot_user?.first_name || ""} {viewing.bot_user?.last_name || ""}</p>
                  {viewing.bot_user?.username && <p className="text-xs text-muted-foreground">@{viewing.bot_user.username}</p>}
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">تلجرام</p>
                  <p className="font-mono text-sm">{viewing.bot_user?.telegram_id}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">الاسم الكامل</p>
                  <p className="font-medium">{viewing.full_name || "—"}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">الإيميل</p>
                  <p className="text-sm">{viewing.email || "—"}</p>
                </div>
              </div>

              {/* Photos */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-sm">📸 صورة الهوية</Label>
                  {viewing.id_photo_url ? (
                    <Button variant="outline" className="h-40 w-full flex-col gap-3"
                      disabled={photoLoading}
                      onClick={() => void openPhotoPreview(viewing.id, "id_photo")}>
                      <Image className="h-7 w-7 text-blue-400" />
                      {photoLoading ? "جارٍ تجهيز رابط آمن..." : "عرض صورة الهوية"}
                    </Button>
                  ) : (
                    <div className="h-40 rounded-lg border border-dashed border-border/50 flex items-center justify-center text-muted-foreground text-sm">
                      لم يتم الرفع
                    </div>
                  )}
                </div>
                <div className="space-y-2">
                  <Label className="text-sm">🤳 السيلفي مع الوثيقة</Label>
                  {viewing.selfie_photo_url ? (
                    <Button variant="outline" className="h-40 w-full flex-col gap-3"
                      disabled={photoLoading}
                      onClick={() => void openPhotoPreview(viewing.id, "selfie_photo")}>
                      <Image className="h-7 w-7 text-purple-400" />
                      {photoLoading ? "جارٍ تجهيز رابط آمن..." : "عرض السيلفي"}
                    </Button>
                  ) : (
                    <div className="h-40 rounded-lg border border-dashed border-border/50 flex items-center justify-center text-muted-foreground text-sm">
                      لم يتم الرفع
                    </div>
                  )}
                </div>
              </div>

              {/* Status */}
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">الحالة الحالية:</span>
                {statusBadge(viewing.status)}
              </div>

              {/* Admin Notes */}
              <div className="space-y-2">
                <Label className="text-sm">📝 ملاحظات الأدمن</Label>
                <Textarea
                  value={adminNotes}
                  onChange={e => setAdminNotes(e.target.value)}
                  placeholder="أضف ملاحظة (اختياري - ستُرسل للمعزز في حالة الرفض)..."
                  className="bg-secondary/50 min-h-[80px]"
                />
              </div>
            </div>
          )}
          <DialogFooter className="gap-2 sm:gap-2">
            <Button variant="outline" onClick={() => setViewing(null)}>إغلاق</Button>
            <Button variant="destructive" onClick={() => updateStatus("rejected")} disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin ml-2" /> : <XCircle className="h-4 w-4 ml-2" />}
              رفض
            </Button>
            <Button className="bg-gaming-green hover:bg-gaming-green/90" onClick={() => updateStatus("approved")} disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin ml-2" /> : <CheckCircle className="h-4 w-4 ml-2" />}
              قبول
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Photo Preview Dialog */}
      <Dialog open={!!photoPreview} onOpenChange={() => setPhotoPreview(null)}>
        <DialogContent className="max-w-3xl p-2 bg-black/90 border-border/30">
          {photoPreview && (
            <img src={photoPreview} alt="Preview" className="w-full max-h-[80vh] object-contain rounded" />
          )}
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
};

export default AdminKYC;
