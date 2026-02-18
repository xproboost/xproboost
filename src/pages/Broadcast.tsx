import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import { Send, Loader2 } from "lucide-react";

const Broadcast = () => {
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [history, setHistory] = useState<any[]>([]);

  const fetchHistory = async () => {
    const { data } = await supabase
      .from("broadcasts")
      .select("*")
      .order("created_at", { ascending: false });
    setHistory(data || []);
  };

  useEffect(() => { fetchHistory(); }, []);

  const sendBroadcast = async () => {
    if (!message.trim()) return;
    setSending(true);

    try {
      const { data, error } = await supabase.functions.invoke("telegram-bot", {
        body: { action: "broadcast", message },
      });

      if (error) throw error;
      toast({ title: "تم الإرسال", description: `تم إرسال الرسالة إلى ${data?.sent || 0} مستخدم` });
      setMessage("");
      fetchHistory();
    } catch (err: any) {
      toast({ title: "خطأ", description: err.message, variant: "destructive" });
    } finally {
      setSending(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-3xl font-bold">رسائل جماعية</h1>
          <p className="text-muted-foreground">إرسال إعلانات وعروض لجميع المستخدمين</p>
        </div>

        <Card className="border-border/50 bg-card/80">
          <CardHeader>
            <CardTitle className="font-display text-xl">إرسال رسالة جديدة</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="اكتب رسالتك هنا... يمكنك استخدام تنسيقات تلجرام"
              rows={6}
            />
            <Button onClick={sendBroadcast} disabled={sending || !message.trim()}>
              {sending ? <Loader2 className="animate-spin" /> : <Send className="h-4 w-4" />}
              إرسال للجميع
            </Button>
          </CardContent>
        </Card>

        <Card className="border-border/50 bg-card/80">
          <CardHeader>
            <CardTitle className="font-display text-xl">سجل الرسائل</CardTitle>
          </CardHeader>
          <CardContent>
            {history.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">لا توجد رسائل سابقة</p>
            ) : (
              <div className="space-y-3">
                {history.map((b) => (
                  <div key={b.id} className="rounded-lg bg-secondary/50 p-4">
                    <div className="flex items-center justify-between mb-2">
                      <Badge variant="secondary" className={
                        b.status === "completed" ? "bg-gaming-green/20 text-gaming-green" :
                        b.status === "sending" ? "bg-primary/20 text-primary" :
                        "bg-gaming-orange/20 text-gaming-orange"
                      }>
                        {b.status === "completed" ? "مكتمل" : b.status === "sending" ? "جاري الإرسال" : "معلق"}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        {b.sent_count}/{b.total_count} • {new Date(b.created_at).toLocaleDateString("ar")}
                      </span>
                    </div>
                    <p className="text-sm">{b.message}</p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default Broadcast;
