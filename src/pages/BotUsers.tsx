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
import { MessageSquare, Ban, Trash2, Loader2, ShieldCheck, ShieldX } from "lucide-react";

const BotUsers = () => {
  const [users, setUsers] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [messageDialog, setMessageDialog] = useState(false);
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [message, setMessage] = useState("");
  const [deleting, setDeleting] = useState<string | null>(null);
  const [blocking, setBlocking] = useState<string | null>(null);

  const fetchUsers = async () => {
    const { data } = await supabase
      .from("bot_users")
      .select("*")
      .order("created_at", { ascending: false });
    setUsers(data || []);
  };

  useEffect(() => { fetchUsers(); }, []);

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

      // Notify user via telegram
      if (newState) {
        await supabase.functions.invoke("telegram-bot", {
          body: { action: "notify", telegram_id: user.telegram_id, message: "⛔ <b>تم حظر حسابك</b>\n\nلقد تم حظرك من استخدام XproBOOST.\nتواصل مع الإدارة إذا كنت تعتقد أن هذا خطأ." },
        });
      } else {
        await supabase.functions.invoke("telegram-bot", {
          body: { action: "notify", telegram_id: user.telegram_id, message: "✅ <b>تم رفع الحظر عن حسابك</b>\n\nيمكنك الآن استخدام XproBOOST مرة أخرى!" },
        });
      }

      toast({ title: newState ? "تم حظر المستخدم" : "تم رفع الحظر", description: newState ? "لن يتمكن من استخدام البوت" : "يمكنه الآن استخدام البوت" });
      fetchUsers();
    } catch (err: any) {
      toast({ title: "خطأ", description: err.message, variant: "destructive" });
    } finally {
      setBlocking(null);
    }
  };

  const deleteUser = async (user: any) => {
    setDeleting(user.id);
    try {
      const { data, error } = await supabase.functions.invoke("manage-users", {
        body: { action: "delete_bot_user", bot_user_id: user.id },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      toast({ title: "تم حذف المستخدم", description: `تم حذف ${user.first_name || user.username || "المستخدم"} وجميع بياناته. يمكنه التسجيل من جديد.` });
      fetchUsers();
    } catch (err: any) {
      toast({ title: "خطأ في الحذف", description: err.message, variant: "destructive" });
    } finally {
      setDeleting(null);
    }
  };

  const filtered = users.filter((u) =>
    (u.username || u.first_name || "").toLowerCase().includes(search.toLowerCase())
  );

  const userTypeLabels: Record<string, string> = {
    client: "عميل",
    booster: "معزز",
    marketer: "مسوّق",
    pending: "معلّق",
  };

  const userTypeColors: Record<string, string> = {
    client: "bg-blue-500/20 text-blue-400",
    booster: "bg-gaming-green/20 text-gaming-green",
    marketer: "bg-purple-500/20 text-purple-400",
    pending: "bg-yellow-500/20 text-yellow-400",
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display text-3xl font-bold">المستخدمين</h1>
            <p className="text-muted-foreground">إدارة مستخدمي البوت — الحظر يمنع الاستخدام، الحذف يمسح البيانات بالكامل</p>
          </div>
          <Input
            placeholder="بحث..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-64"
          />
        </div>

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
                  <TableHead>الحالة</TableHead>
                  <TableHead>تاريخ التسجيل</TableHead>
                  <TableHead>إجراءات</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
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
                        <Badge variant="outline" className={userTypeColors[user.user_type] || "bg-muted/20 text-muted-foreground"}>
                          {userTypeLabels[user.user_type] || user.user_type || "غير محدد"}
                        </Badge>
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
                          {/* Send Message */}
                          <Button
                            variant="ghost"
                            size="icon"
                            title="إرسال رسالة"
                            onClick={() => { setSelectedUser(user); setMessageDialog(true); }}
                          >
                            <MessageSquare className="h-4 w-4" />
                          </Button>

                          {/* Block/Unblock */}
                          <Button
                            variant="ghost"
                            size="icon"
                            title={user.is_blocked ? "رفع الحظر" : "حظر"}
                            onClick={() => toggleBlock(user)}
                            disabled={blocking === user.id}
                          >
                            {blocking === user.id ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : user.is_blocked ? (
                              <ShieldCheck className="h-4 w-4 text-gaming-green" />
                            ) : (
                              <ShieldX className="h-4 w-4 text-destructive" />
                            )}
                          </Button>

                          {/* Delete */}
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                title="حذف المستخدم"
                                disabled={deleting === user.id}
                              >
                                {deleting === user.id ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                  <Trash2 className="h-4 w-4 text-destructive" />
                                )}
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent dir="rtl">
                              <AlertDialogHeader>
                                <AlertDialogTitle>⚠️ تأكيد حذف المستخدم</AlertDialogTitle>
                                <AlertDialogDescription>
                                  هل أنت متأكد من حذف <strong>{user.first_name || user.username || "هذا المستخدم"}</strong>؟
                                  <br /><br />
                                  سيتم مسح جميع بياناته بالكامل (طلبات، محفظة، إنجازات، إلخ).
                                  <br />
                                  <strong>يمكنه التسجيل من جديد كمستخدم جديد.</strong>
                                  <br /><br />
                                  💡 إذا كنت تريد منعه فقط، استخدم <strong>الحظر</strong> بدلاً من الحذف.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>إلغاء</AlertDialogCancel>
                                <AlertDialogAction
                                  onClick={() => deleteUser(user)}
                                  className="bg-destructive hover:bg-destructive/90"
                                >
                                  🗑️ حذف نهائي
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

        {/* Send Message Dialog */}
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
      </div>
    </DashboardLayout>
  );
};

export default BotUsers;
