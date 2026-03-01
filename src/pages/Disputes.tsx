import { useState, useEffect } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { AlertTriangle, CheckCircle, XCircle, Scale } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const statusLabels: Record<string, string> = { open: "مفتوح", resolved: "محلول", dismissed: "مرفوض" };

const Disputes = () => {
  const [disputes, setDisputes] = useState<any[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selected, setSelected] = useState<any>(null);
  const [decision, setDecision] = useState("");
  const { toast } = useToast();

  const fetchData = async () => {
    const { data } = await supabase.from("disputes")
      .select("*, reporter:bot_users!disputes_reporter_bot_user_id_fkey(first_name, username)")
      .order("created_at", { ascending: false });
    setDisputes(data || []);
  };

  useEffect(() => { fetchData(); }, []);

  const resolveDispute = async (status: "resolved" | "dismissed") => {
    if (!selected) return;
    const { error } = await supabase.from("disputes").update({
      status,
      admin_decision: decision,
      resolved_at: new Date().toISOString(),
    }).eq("id", selected.id);
    if (error) { toast({ title: "خطأ", description: error.message, variant: "destructive" }); return; }
    toast({ title: status === "resolved" ? "تم حل النزاع" : "تم رفض النزاع" });
    setDialogOpen(false);
    setDecision("");
    fetchData();
  };

  const openCount = disputes.filter(d => d.status === "open").length;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <h1 className="text-2xl font-bold">النزاعات</h1>

        <div className="grid gap-4 sm:grid-cols-3">
          <Card><CardContent className="flex items-center gap-3 pt-6">
            <AlertTriangle className="h-8 w-8 text-orange-400" />
            <div><p className="text-sm text-muted-foreground">نزاعات مفتوحة</p><p className="text-2xl font-bold">{openCount}</p></div>
          </CardContent></Card>
          <Card><CardContent className="flex items-center gap-3 pt-6">
            <CheckCircle className="h-8 w-8 text-green-400" />
            <div><p className="text-sm text-muted-foreground">محلولة</p><p className="text-2xl font-bold">{disputes.filter(d => d.status === "resolved").length}</p></div>
          </CardContent></Card>
          <Card><CardContent className="flex items-center gap-3 pt-6">
            <Scale className="h-8 w-8 text-primary" />
            <div><p className="text-sm text-muted-foreground">الإجمالي</p><p className="text-2xl font-bold">{disputes.length}</p></div>
          </CardContent></Card>
        </div>

        <Card>
          <CardHeader><CardTitle>قائمة النزاعات</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>المبلّغ</TableHead>
                  <TableHead>السبب</TableHead>
                  <TableHead>الحالة</TableHead>
                  <TableHead>التاريخ</TableHead>
                  <TableHead>إجراء</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {disputes.map((d) => (
                  <TableRow key={d.id}>
                    <TableCell>{d.reporter?.first_name || d.reporter?.username || "-"}</TableCell>
                    <TableCell className="max-w-xs truncate">{d.reason}</TableCell>
                    <TableCell>
                      <Badge className={d.status === "open" ? "bg-orange-500/20 text-orange-400" : d.status === "resolved" ? "bg-green-500/20 text-green-400" : "bg-muted text-muted-foreground"}>
                        {statusLabels[d.status] || d.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm">{new Date(d.created_at).toLocaleDateString("ar")}</TableCell>
                    <TableCell>
                      {d.status === "open" && (
                        <Button size="sm" variant="outline" onClick={() => { setSelected(d); setDialogOpen(true); }}>مراجعة</Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
                {disputes.length === 0 && (
                  <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-8">لا توجد نزاعات</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent>
            <DialogHeader><DialogTitle>مراجعة النزاع</DialogTitle></DialogHeader>
            {selected && (
              <div className="space-y-4">
                <div><Label>السبب</Label><p className="text-sm">{selected.reason}</p></div>
                <div><Label>قرار الأدمن</Label><Textarea value={decision} onChange={(e) => setDecision(e.target.value)} placeholder="اكتب قرارك..." /></div>
              </div>
            )}
            <DialogFooter className="gap-2">
              <Button variant="destructive" onClick={() => resolveDispute("dismissed")}><XCircle className="h-4 w-4 ml-1" />رفض</Button>
              <Button onClick={() => resolveDispute("resolved")}><CheckCircle className="h-4 w-4 ml-1" />حل</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
};

export default Disputes;
