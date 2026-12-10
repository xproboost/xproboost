import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "@/hooks/use-toast";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { MessageSquare, Trash2, Loader2, ShieldCheck, ShieldX, RotateCcw, Activity, RefreshCw } from "lucide-react";

const userTypeLabels: Record<string, string> = {
  admin: "أدمن",
  employee: "موظف",
  client: "عميل",
  booster: "معزز",
  marketer: "مسوّق",
  seller: "بائع",
  pending: "معلّق",
};

const BotUsers = () => {
  const [users, setUsers] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [messageDialog, setMessageDialog] = useState(false);
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [message, setMessage] = useState("");
  const [deleting, setDeleting] = useState<string | null>(null);
  const [blocking, setBlocking] = useState<string | null>(null);
  const [changingType, setChangingType] = useState<string | null>(null);
  const [adminConfirm, setAdminConfirm] = useState<{ user: any; type: string } | null>(null);
  const expectedTelegramWebhookUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/telegram-bot`;
  const [telegramWebhookInfo, setTelegramWebhookInfo] = useState<any>(null);
  const [telegramWebhookState, setTelegramWebhookState] = useState<"checking" | "connected" | "needs-repair" | "error">("checking");
  const [telegramWebhookBusy, setTelegramWebhookBusy] = useState(false);
  const [telegramWebhookError, setTelegramWebhookError] = useState("");

  const fetchUsers = async () => {
    const { data } = await supabase
      .from("bot_users")
      .select("*")
      .order("created_at", { ascending: false });
    setUsers(data || []);
  };

  const readTelegramWebhook = async () => {
    const { data, error } = await supabase.functions.invoke("telegram-bot", {
      body: { action: "get_webhook_info" },
    });
    if (error) throw error;
    if (!data?.ok) throw new Error(data?.description || "تعذر قراءة حالة Telegram.");
    const info = data.result || {};
    const connected = info.url === expectedTelegramWebhookUrl && !info.last_error_message;
    setTelegramWebhookInfo(info);
    setTelegramWebhookState(connected ? "connected" : "needs-repair");
    setTelegramWebhookError(info.last_error_message || (connected ? "" : "عنوان Webhook غير مطابق لإعدادات Xpro BOOST."));
    return connected;
  };

  const checkTelegramWebhook = async () => {
    setTelegramWebhookBusy(true);
    setTelegramWebhookState("checking");
    setTelegramWebhookError("");
    try {
      await readTelegramWebhook();
    } catch (err: any) {
      setTelegramWebhookState("error");
      setTelegramWebhookError(err?.message || "تعذر فحص اتصال Telegram.");
    } finally {
      setTelegramWebhookBusy(false);
    }
  };

  const repairTelegramWebhook = async () => {
    setTelegramWebhookBusy(true);
    setTelegramWebhookState("checking");
    setTelegramWebhookError("");
    try {
      const { data, error } = await supabase.functions.invoke("telegram-bot", {
        body: { action: "set_webhook" },
      });
      if (error) throw error;
      if (!data?.ok) throw new Error(data?.description || "فشل إصلاح Webhook الخاص بـ Telegram.");
      const connected = await readTelegramWebhook();
      if (!connected) throw new Error("تم إرسال طلب الإصلاح لكن التحقق النهائي لم ينجح.");
      toast({ title: "تم إصلاح Telegram", description: "تم التحقق من ربط Webhook بنجاح." });
    } catch (err: any) {
      setTelegramWebhookState("error");
      setTelegramWebhookError(err?.message || "تعذر إصلاح اتصال Telegram.");
      toast({ title: "تعذر إصلاح Telegram", description: err?.message || "راجع إعدادات البوت.", variant: "destructive" });
    } finally {
      setTelegramWebhookBusy(false);
    }
  };

  useEffect(() => {
    fetchUsers();
    checkTelegramWebhook();
  }, []);

  const sendMessage = async () => {
    if (!selectedUser || !message) return;
    await supabase.functions.invoke("telegram-bot", {
      body: { action: "notify", telegram_id: selectedUser.telegram_id, message },
    });
    toast({ title: "تم الإرسال" });
    setMessageDialog(false);
    setMessage("");
  };

  const toggleBlock = async (user: any) => {
    setBlocking(user.id);
    try {
      const newState = !user.is_blocked;
      const { error } = await supabase.from("bot_users").update({ is_blocked: newState }).eq("id", user.id);
      if (error) throw error;

      if (newState) {
        await supabase.functions.invoke("telegram-bot", {
          body: { action: "notify", telegram_id: user.telegram_id, message: "⛔ <b>تم حظر حسابك</b>\n\nلقد تم حظرك من استخدام XproBOOST.\nتواصل مع الإدارة إذا كنت تعتقد أن هذا خطأ." },
        });
      } else {
        await supabase.functions.invoke("telegram-bot", {
          body: { action: "notify", telegram_id: user.telegram_id, message: "✅ <b>تم رفع الحظر عن حسابك</b>\n\nيمكنك الآن استخدام XproBOOST مرة أخرى!" },
        });
      }

      // Log block/unblock activity
      await (async () => {
        try {
          await supabase.from("activity_logs" as any).insert({
            action_type: newState ? "user_blocked" : "user_unblocked",
            target_user_id: user.id,
            target_username: user.username || user.first_name || "مجهول",
            performed_by: "Admin",
            details: newState ? "تم حظر المستخدم" : "تم رفع الحظر عن المستخدم",
          });
        } catch {}
      })();

      toast({ title: newState ? "تم حظر المستخدم" : "تم رفع الحظر" });
      fetchUsers();
    } catch (err: any) {
      toast({ title: "خطأ", description: err.message, variant: "destructive" });
    } finally {
      setBlocking(null);
    }
  };

  const logActivity = async (actionType: string, user: any, oldValue?: string, newValue?: string, details?: string) => {
    try {
      await supabase.from("activity_logs" as any).insert({
        action_type: actionType,
        target_user_id: user.id,
        target_username: user.username || user.first_name || "مجهول",
        old_value: oldValue || null,
        new_value: newValue || null,
        performed_by: "Admin",
        details: details || null,
      });
    } catch {}
  };

  const changeUserType = async (user: any, newType: string) => {
    setChangingType(user.id);
    try {
      const oldType = user.user_type;
      const { error } = await supabase.from("bot_users").update({ user_type: newType }).eq("id", user.id);
      if (error) throw error;

      const label = userTypeLabels[newType] || newType;
      const oldLabel = userTypeLabels[oldType] || oldType;

      await logActivity("user_type_change", user, oldLabel, label, `تغيير من ${oldLabel} إلى ${label}`);

      await supabase.functions.invoke("telegram-bot", {
        body: {
          action: "notify",
          telegram_id: user.telegram_id,
          message: `🔄 <b>تم تغيير نوع حسابك بواسطة الإدارة</b>\n\nالنوع الجديد: <b>${label}</b>`,
        },
      });

      toast({ title: "تم التغيير", description: `تم تغيير نوع ${user.first_name || user.username} إلى ${label}` });
      fetchUsers();
    } catch (err: any) {
      toast({ title: "خطأ", description: err.message, variant: "destructive" });
    } finally {
      setChangingType(null);
    }
  };

  const resetTypeChanges = async (user: any) => {
    try {
      const { error } = await supabase.from("bot_users").update({ type_changes_count: 0 }).eq("id", user.id);
      if (error) throw error;

      await supabase.functions.invoke("telegram-bot", {
        body: {
          action: "notify",
          telegram_id: user.telegram_id,
          message: `✅ <b>تم إعادة تعيين محاولات تغيير النوع</b>\n\nيمكنك الآن تغيير نوع حسابك مرة أخرى من الإعدادات.`,
        },
      });

      toast({ title: "تم إعادة التعيين", description: `تم إعادة محاولات تغيير النوع لـ ${user.first_name || user.username}` });
      fetchUsers();
    } catch (err: any) {
      toast({ title: "خطأ", description: err.message, variant: "destructive" });
    }
  };

  const archiveUser = async (user: any) => {
    setDeleting(user.id);
    try {
      const { data, error } = await supabase.functions.invoke("manage-users", {
        body: { action: "archive_bot_user", bot_user_id: user.id },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      await supabase.from("activity_logs" as any).insert({
        action_type: "user_archived",
        target_user_id: user.id,
        target_username: user.username || user.first_name || "مجهول",
        performed_by: "Admin",
        details: `أرشفة وحظر المستخدم ${user.username || user.first_name || "مجهول"} (${user.user_type}) مع الاحتفاظ بالسجلات.`,
      });

      if (data?.warning) {
        toast({ title: "تم الحظر مع تنبيه", description: data.warning, variant: "destructive" });
      } else {
        toast({
          title: "تمت أرشفة المستخدم",
          description: "تم حظر الدخول وتعطيل الإحالات، مع الاحتفاظ بالطلبات والسجلات المالية والتوثيق.",
        });
      }
      fetchUsers();
    } catch (err: unknown) {
      toast({
        title: "تعذر أرشفة المستخدم",
        description: err instanceof Error ? err.message : "حدث خطأ غير متوقع",
        variant: "destructive",
      });
    } finally {
      setDeleting(null);
    }
  };

  const filtered = users.filter((u) =>
    (u.username || u.first_name || "").toLowerCase().includes(search.toLowerCase())
  );

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display text-3xl font-bold">المستخدمين</h1>
            <p className="text-muted-foreground">إدارة مستخدمي البوت — تغيير النوع، الحظر، الأرشفة</p>
          </div>
          <Input placeholder="بحث..." value={search} onChange={(e) => setSearch(e.target.value)} className="w-64" />
        </div>

        <Card className="border-border/50 bg-card/80">
          <CardContent className="p-4 sm:p-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="rounded-xl bg-primary/10 p-2.5 text-primary"><Activity className="h-5 w-5" /></div>
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-semibold">اتصال Telegram Bot</h2>
                  <Badge variant="secondary" className={
                    telegramWebhookState === "connected"
                      ? "bg-gaming-green/15 text-gaming-green"
                      : telegramWebhookState === "needs-repair"
                        ? "bg-amber-500/15 text-amber-600"
                        : telegramWebhookState === "error"
                          ? "bg-destructive/15 text-destructive"
                          : "bg-muted text-muted-foreground"
                  }>
                    {telegramWebhookState === "connected" ? "متصل" : telegramWebhookState === "needs-repair" ? "يحتاج إصلاح" : telegramWebhookState === "error" ? "تعذر الفحص" : "جار الفحص"}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground">
                  {telegramWebhookInfo
                    ? `التحديثات المعلّقة: ${telegramWebhookInfo.pending_update_count ?? 0}`
                    : "فحص استقبال رسائل وأزرار Telegram من خلال Webhook."}
                </p>
                {telegramWebhookError && <p className="text-xs text-destructive break-words">{telegramWebhookError}</p>}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={checkTelegramWebhook} disabled={telegramWebhookBusy}>
                {telegramWebhookBusy ? <Loader2 className="ml-2 h-4 w-4 animate-spin" /> : <RefreshCw className="ml-2 h-4 w-4" />}
                فحص الاتصال
              </Button>
              <Button onClick={repairTelegramWebhook} disabled={telegramWebhookBusy}>
                <Activity className="ml-2 h-4 w-4" />
                إصلاح الربط
              </Button>
            </div>
          </CardContent>
        </Card>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card className="glass-card">
            <CardContent className="p-4 text-center">
              <p className="text-2xl font-display font-bold">{users.length}</p>
              <p className="text-sm text-muted-foreground">إجمالي المستخدمين</p>
            </CardContent>
          </Card>
          <Card className="glass-card">
            <CardContent className="p-4 text-center">
              <p className="text-2xl font-display font-bold text-gaming-green">{users.filter(u => !u.is_blocked).length}</p>
              <p className="text-sm text-muted-foreground">نشطين</p>
            </CardContent>
          </Card>
          <Card className="glass-card">
            <CardContent className="p-4 text-center">
              <p className="text-2xl font-display font-bold text-destructive">{users.filter(u => u.is_blocked).length}</p>
              <p className="text-sm text-muted-foreground">محظورين</p>
            </CardContent>
          </Card>
          <Card className="glass-card">
            <CardContent className="p-4 text-center">
              <p className="text-2xl font-display font-bold text-primary">{users.filter(u => u.user_type === "booster").length}</p>
              <p className="text-sm text-muted-foreground">معززين</p>
            </CardContent>
          </Card>
        </div>

        <Card className="border-border/50 bg-card/80">
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>الاسم</TableHead>
                  <TableHead>اسم المستخدم</TableHead>
                  <TableHead>Telegram ID</TableHead>
                  <TableHead>النوع</TableHead>
                  <TableHead>المحاولات</TableHead>
                  <TableHead>الحالة</TableHead>
                  <TableHead>تاريخ التسجيل</TableHead>
                  <TableHead>إجراءات</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                      لا يوجد مستخدمين
                    </TableCell>
                  </TableRow>
                ) : (
                  filtered.map((user) => (
                    <TableRow key={user.id}>
                      <TableCell>{user.first_name} {user.last_name || ""}</TableCell>
                      <TableCell dir="ltr">@{user.username || "-"}</TableCell>
                      <TableCell dir="ltr">{user.telegram_id}</TableCell>
                      <TableCell>
                        <Select
                          value={user.user_type}
                          onValueChange={(val) => {
                            if (val === "admin") {
                              setAdminConfirm({ user, type: val });
                            } else {
                              changeUserType(user, val);
                            }
                          }}
                          disabled={changingType === user.id}
                        >
                          <SelectTrigger className="h-8 w-28 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                            <SelectContent>
                            <SelectItem value="admin">🛡️ أدمن</SelectItem>
                            <SelectItem value="employee">💼 موظف</SelectItem>
                            <SelectItem value="client">👤 عميل</SelectItem>
                            <SelectItem value="booster">🎮 معزز</SelectItem>
                            <SelectItem value="marketer">📢 مسوّق</SelectItem>
                            <SelectItem value="seller">🛒 بائع</SelectItem>
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <Badge variant="outline" className="text-xs">
                            {user.type_changes_count || 0}/2
                          </Badge>
                          {(user.type_changes_count || 0) >= 2 && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6"
                              title="إعادة تعيين المحاولات"
                              onClick={() => resetTypeChanges(user)}
                            >
                              <RotateCcw className="h-3 w-3 text-primary" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary" className={user.is_blocked ? "bg-destructive/20 text-destructive" : "bg-gaming-green/20 text-gaming-green"}>
                          {user.is_blocked ? "محظور ⛔" : "نشط ✅"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {new Date(user.created_at).toLocaleDateString("ar")}
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <Button variant="ghost" size="icon" title="إرسال رسالة" onClick={() => { setSelectedUser(user); setMessageDialog(true); }}>
                            <MessageSquare className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" title={user.is_blocked ? "رفع الحظر" : "حظر"} onClick={() => toggleBlock(user)} disabled={blocking === user.id}>
                            {blocking === user.id ? <Loader2 className="h-4 w-4 animate-spin" /> : user.is_blocked ? <ShieldCheck className="h-4 w-4 text-gaming-green" /> : <ShieldX className="h-4 w-4 text-destructive" />}
                          </Button>
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button variant="ghost" size="icon" title="أرشفة المستخدم" disabled={deleting === user.id}>
                                {deleting === user.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4 text-destructive" />}
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent dir="rtl">
                              <AlertDialogHeader>
                                <AlertDialogTitle>⚠️ تأكيد أرشفة المستخدم</AlertDialogTitle>
                                <AlertDialogDescription>
                                  هل تريد أرشفة وحظر <strong>{user.first_name || user.username || "هذا المستخدم"}</strong>؟ لن تُحذف الطلبات أو السجلات المالية أو بيانات التوثيق.
                                  <br /><br />سيتم مسح جميع بياناته بالكامل.
                                  <br /><strong>يمكنه التسجيل من جديد كمستخدم جديد.</strong>
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>إلغاء</AlertDialogCancel>
                                <AlertDialogAction onClick={() => archiveUser(user)} className="bg-destructive hover:bg-destructive/90">
                                  أرشفة وحظر المستخدم
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Dialog open={messageDialog} onOpenChange={setMessageDialog}>
          <DialogContent dir="rtl">
            <DialogHeader>
              <DialogTitle>إرسال رسالة إلى {selectedUser?.first_name || selectedUser?.username}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <Textarea value={message} onChange={(e) => setMessage(e.target.value)} placeholder="اكتب رسالتك..." rows={4} />
              <Button onClick={sendMessage} className="w-full">إرسال</Button>
            </div>
          </DialogContent>
        </Dialog>

        <AlertDialog open={!!adminConfirm} onOpenChange={(open) => !open && setAdminConfirm(null)}>
          <AlertDialogContent dir="rtl">
            <AlertDialogHeader>
              <AlertDialogTitle>⚠️ تأكيد تعيين أدمن</AlertDialogTitle>
              <AlertDialogDescription>
                هل أنت متأكد من تعيين <strong>{adminConfirm?.user?.first_name || adminConfirm?.user?.username || "هذا المستخدم"}</strong> كأدمن؟
                <br />
                سيحصل على صلاحيات كاملة للتحكم في المنصة.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="flex-row-reverse gap-2">
              <AlertDialogCancel>إلغاء</AlertDialogCancel>
              <AlertDialogAction
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                onClick={() => {
                  if (adminConfirm) {
                    changeUserType(adminConfirm.user, adminConfirm.type);
                  }
                  setAdminConfirm(null);
                }}
              >
                نعم، تعيين كأدمن
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </DashboardLayout>
  );
};

export default BotUsers;
