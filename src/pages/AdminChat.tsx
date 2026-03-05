import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import ChatWindow from "@/components/ChatWindow";
import ChatRoomList from "@/components/ChatRoomList";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { MessageCircle, Plus, Users, X } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { motion } from "framer-motion";

const AdminChat = () => {
  const { toast } = useToast();
  const [selectedRoom, setSelectedRoom] = useState<{ id: string; title: string } | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [profiles, setProfiles] = useState<any[]>([]);
  const [newRoom, setNewRoom] = useState({ title: "", client_user_id: "", assigned_user_id: "" });

  useEffect(() => {
    // Fetch all profiles for assignment
    supabase.from("profiles").select("*, user_roles:user_roles(role)").then(({ data }) => {
      setProfiles(data || []);
    });
  }, []);

  const getProfilesByRole = (role: string) => {
    return profiles.filter(p => {
      const roles = (p.user_roles || []) as any[];
      return roles.some((r: any) => r.role === role);
    });
  };

  const createRoom = async () => {
    if (!newRoom.title.trim() || !newRoom.client_user_id) {
      toast({ title: "خطأ", description: "يرجى تعبئة العنوان واختيار العميل", variant: "destructive" });
      return;
    }

    const { error } = await supabase.from("chat_rooms").insert({
      title: newRoom.title.trim(),
      client_user_id: newRoom.client_user_id,
      assigned_user_id: newRoom.assigned_user_id || null,
    });

    if (error) {
      toast({ title: "خطأ", description: error.message, variant: "destructive" });
      return;
    }

    toast({ title: "تم", description: "تم إنشاء المحادثة بنجاح" });
    setCreateOpen(false);
    setNewRoom({ title: "", client_user_id: "", assigned_user_id: "" });
  };

  const closeRoom = async (roomId: string) => {
    await supabase.from("chat_rooms").update({ status: "closed" }).eq("id", roomId);
    toast({ title: "تم", description: "تم إغلاق المحادثة" });
    if (selectedRoom?.id === roomId) setSelectedRoom(null);
  };

  const clients = getProfilesByRole("client");
  const staff = [...getProfilesByRole("booster"), ...getProfilesByRole("employee")];

  return (
    <DashboardLayout>
      <div className="space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <h1 className="font-display text-2xl font-bold flex items-center gap-2">
            <MessageCircle className="h-6 w-6 text-primary" />
            إدارة المحادثات
          </h1>
          <Dialog open={createOpen} onOpenChange={setCreateOpen}>
            <DialogTrigger asChild>
              <Button className="glow-primary font-display">
                <Plus className="h-4 w-4 ml-2" />
                محادثة جديدة
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md" dir="rtl">
              <DialogHeader>
                <DialogTitle className="font-display">إنشاء محادثة جديدة</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 mt-4">
                <div>
                  <label className="text-sm font-medium text-muted-foreground mb-1.5 block">عنوان المحادثة</label>
                  <Input
                    value={newRoom.title}
                    onChange={e => setNewRoom(prev => ({ ...prev, title: e.target.value }))}
                    placeholder="مثال: متابعة طلب #123"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground mb-1.5 block">العميل</label>
                  <Select value={newRoom.client_user_id} onValueChange={v => setNewRoom(prev => ({ ...prev, client_user_id: v }))}>
                    <SelectTrigger>
                      <SelectValue placeholder="اختر العميل" />
                    </SelectTrigger>
                    <SelectContent>
                      {clients.map(c => (
                        <SelectItem key={c.user_id} value={c.user_id}>
                          {c.display_name || c.user_id.slice(0, 8)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground mb-1.5 block">تعيين إلى (معزز/موظف)</label>
                  <Select value={newRoom.assigned_user_id} onValueChange={v => setNewRoom(prev => ({ ...prev, assigned_user_id: v }))}>
                    <SelectTrigger>
                      <SelectValue placeholder="اختياري - اختر المعين" />
                    </SelectTrigger>
                    <SelectContent>
                      {staff.map(s => (
                        <SelectItem key={s.user_id} value={s.user_id}>
                          {s.display_name || s.user_id.slice(0, 8)}
                          {" "}
                          <span className="text-muted-foreground text-xs">
                            ({(s.user_roles || []).map((r: any) => r.role).join(", ")})
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Button onClick={createRoom} className="w-full glow-primary font-display">
                  إنشاء المحادثة
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {/* Chat Layout */}
        <div className="grid lg:grid-cols-[320px_1fr] gap-4 h-[calc(100vh-12rem)]">
          {/* Room List */}
          <Card className="glass-card overflow-hidden">
            <CardHeader className="py-3">
              <CardTitle className="font-display text-sm flex items-center gap-2">
                <Users className="h-4 w-4 text-primary" />
                المحادثات
              </CardTitle>
            </CardHeader>
            <CardContent className="p-2 overflow-y-auto max-h-[calc(100vh-16rem)]">
              <ChatRoomList
                onSelectRoom={(id, title) => setSelectedRoom({ id, title })}
                selectedRoomId={selectedRoom?.id}
              />
            </CardContent>
          </Card>

          {/* Chat Window */}
          <Card className="glass-card overflow-hidden">
            {selectedRoom ? (
              <div className="flex flex-col h-full">
                <div className="flex items-center justify-between px-4 py-2 border-b border-border/30">
                  <span className="font-display font-bold text-sm">{selectedRoom.title}</span>
                  <Button variant="ghost" size="sm" onClick={() => closeRoom(selectedRoom.id)} className="text-destructive text-xs">
                    <X className="h-3 w-3 ml-1" />
                    إغلاق
                  </Button>
                </div>
                <div className="flex-1 min-h-0">
                  <ChatWindow roomId={selectedRoom.id} />
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-center h-full text-muted-foreground text-sm">
                <div className="text-center">
                  <MessageCircle className="h-12 w-12 mx-auto mb-3 opacity-20" />
                  <p>اختر محادثة أو أنشئ واحدة جديدة</p>
                </div>
              </div>
            )}
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default AdminChat;
