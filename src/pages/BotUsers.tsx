import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import { MessageSquare, Ban } from "lucide-react";

const BotUsers = () => {
  const [users, setUsers] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [messageDialog, setMessageDialog] = useState(false);
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [message, setMessage] = useState("");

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
    await supabase.from("bot_users").update({ is_blocked: !user.is_blocked }).eq("id", user.id);
    fetchUsers();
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
            <p className="text-muted-foreground">إدارة مستخدمي البوت</p>
          </div>
          <Input
            placeholder="بحث..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-64"
          />
        </div>

        <Card className="border-border/50 bg-card/80">
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>الاسم</TableHead>
                  <TableHead>اسم المستخدم</TableHead>
                  <TableHead>Telegram ID</TableHead>
                  <TableHead>الحالة</TableHead>
                  <TableHead>تاريخ التسجيل</TableHead>
                  <TableHead>إجراءات</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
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
                        <Badge variant="secondary" className={user.is_blocked ? "bg-destructive/20 text-destructive" : "bg-gaming-green/20 text-gaming-green"}>
                          {user.is_blocked ? "محظور" : "نشط"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {new Date(user.created_at).toLocaleDateString("ar")}
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => { setSelectedUser(user); setMessageDialog(true); }}
                          >
                            <MessageSquare className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => toggleBlock(user)}>
                            <Ban className={`h-4 w-4 ${user.is_blocked ? "text-gaming-green" : "text-destructive"}`} />
                          </Button>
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
          <DialogContent>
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
