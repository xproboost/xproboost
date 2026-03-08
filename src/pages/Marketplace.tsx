import { useState, useEffect } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { Store, Eye, CheckCircle, XCircle, DollarSign, ShieldCheck, AlertTriangle, Star } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useCurrency } from "@/hooks/useCurrency";

const statusLabels: Record<string, string> = {
  pending_review: "بانتظار المراجعة",
  approved: "معتمد",
  sold: "مباع",
  rejected: "مرفوض",
  disputed: "متنازع عليه",
};

const statusColors: Record<string, string> = {
  pending_review: "bg-yellow-500/20 text-yellow-400",
  approved: "bg-green-500/20 text-green-400",
  sold: "bg-blue-500/20 text-blue-400",
  rejected: "bg-red-500/20 text-red-400",
  disputed: "bg-orange-500/20 text-orange-400",
};

const escrowStatusLabels: Record<string, string> = {
  held: "محتجز",
  released: "تم التحويل",
  disputed: "متنازع عليه",
  refunded: "مسترد",
};

const Marketplace = () => {
  const { format } = useCurrency();
  const [accounts, setAccounts] = useState<any[]>([]);
  const [escrows, setEscrows] = useState<any[]>([]);
  const [games, setGames] = useState<any[]>([]);
  const [filter, setFilter] = useState("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editItem, setEditItem] = useState<any>(null);
  const [escrowDialog, setEscrowDialog] = useState(false);
  const [selectedEscrow, setSelectedEscrow] = useState<any>(null);
  const [adminNote, setAdminNote] = useState("");
  const { toast } = useToast();

  const fetchData = async () => {
    const [{ data: accs }, { data: escs }, { data: g }] = await Promise.all([
      supabase.from("marketplace_accounts").select("*, games(name), seller:bot_users!marketplace_accounts_seller_bot_user_id_fkey(first_name, username, telegram_id), buyer:bot_users!marketplace_accounts_buyer_bot_user_id_fkey(first_name, username)")
        .order("created_at", { ascending: false }),
      supabase.from("escrow_transactions").select("*, marketplace_accounts(title), buyer:bot_users!escrow_transactions_buyer_bot_user_id_fkey(first_name, username), seller:bot_users!escrow_transactions_seller_bot_user_id_fkey(first_name, username)")
        .order("created_at", { ascending: false }),
      supabase.from("games").select("id, name").eq("is_active", true),
    ]);
    setAccounts(accs || []);
    setEscrows(escs || []);
    setGames(g || []);
  };

  useEffect(() => { fetchData(); }, []);

  const updateAccountStatus = async (id: string, status: string) => {
    const { error } = await supabase.from("marketplace_accounts").update({ status }).eq("id", id);
    if (error) { toast({ title: "خطأ", description: error.message, variant: "destructive" }); return; }
    toast({ title: "تم التحديث" });
    fetchData();
  };

  const handleEscrowAction = async (escrowId: string, action: "released" | "refunded") => {
    const { error } = await supabase.from("escrow_transactions").update({
      status: action,
      admin_resolution: adminNote,
      ...(action === "released" ? { released_at: new Date().toISOString() } : {}),
    }).eq("id", escrowId);
    if (error) { toast({ title: "خطأ", description: error.message, variant: "destructive" }); return; }
    if (action === "released" && selectedEscrow) {
      await supabase.from("marketplace_accounts").update({ status: "sold" }).eq("id", selectedEscrow.account_id);
    }
    toast({ title: action === "released" ? "تم تحويل المبلغ للبائع" : "تم استرداد المبلغ للمشتري" });
    setEscrowDialog(false);
    setAdminNote("");
    fetchData();
  };

  const filtered = filter === "all" ? accounts : accounts.filter(a => a.status === filter);
  const totalValue = accounts.filter(a => a.status === "approved").reduce((s, a) => s + Number(a.price), 0);
  const pendingCount = accounts.filter(a => a.status === "pending_review").length;
  const heldEscrow = escrows.filter(e => e.status === "held").reduce((s, e) => s + Number(e.amount), 0);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">سوق الحسابات</h1>
            <p className="text-muted-foreground">إدارة الحسابات المعروضة ومعاملات الضمان</p>
          </div>
        </div>

        {/* Stats */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card><CardContent className="flex items-center gap-3 pt-6">
            <Store className="h-8 w-8 text-primary" />
            <div><p className="text-sm text-muted-foreground">إجمالي الحسابات</p><p className="text-2xl font-bold">{accounts.length}</p></div>
          </CardContent></Card>
          <Card><CardContent className="flex items-center gap-3 pt-6">
            <AlertTriangle className="h-8 w-8 text-yellow-400" />
            <div><p className="text-sm text-muted-foreground">بانتظار المراجعة</p><p className="text-2xl font-bold">{pendingCount}</p></div>
          </CardContent></Card>
          <Card><CardContent className="flex items-center gap-3 pt-6">
            <DollarSign className="h-8 w-8 text-green-400" />
            <div><p className="text-sm text-muted-foreground">قيمة المعروض</p><p className="text-2xl font-bold">${totalValue.toFixed(0)}</p></div>
          </CardContent></Card>
          <Card><CardContent className="flex items-center gap-3 pt-6">
            <ShieldCheck className="h-8 w-8 text-blue-400" />
            <div><p className="text-sm text-muted-foreground">ضمان محتجز</p><p className="text-2xl font-bold">${heldEscrow.toFixed(0)}</p></div>
          </CardContent></Card>
        </div>

        {/* Accounts Table */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>الحسابات</CardTitle>
            <Select value={filter} onValueChange={setFilter}>
              <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">الكل</SelectItem>
                <SelectItem value="pending_review">بانتظار المراجعة</SelectItem>
                <SelectItem value="approved">معتمد</SelectItem>
                <SelectItem value="sold">مباع</SelectItem>
                <SelectItem value="rejected">مرفوض</SelectItem>
              </SelectContent>
            </Select>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>العنوان</TableHead>
                  <TableHead>اللعبة</TableHead>
                  <TableHead>البائع</TableHead>
                  <TableHead>السعر</TableHead>
                  <TableHead>الحالة</TableHead>
                  <TableHead>الإجراءات</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((acc) => (
                  <TableRow key={acc.id}>
                    <TableCell className="font-medium">
                      {acc.title}
                      {acc.is_featured && <Star className="inline h-4 w-4 text-yellow-400 mr-1" />}
                    </TableCell>
                    <TableCell>{acc.games?.name || "-"}</TableCell>
                    <TableCell>{acc.seller?.first_name || acc.seller?.username || "-"}</TableCell>
                    <TableCell className="font-bold text-primary">${Number(acc.price).toFixed(2)}</TableCell>
                    <TableCell>
                      <Badge className={statusColors[acc.status] || ""}>{statusLabels[acc.status] || acc.status}</Badge>
                    </TableCell>
                    <TableCell className="flex gap-1">
                      {acc.status === "pending_review" && (
                        <>
                          <Button size="sm" variant="ghost" onClick={() => updateAccountStatus(acc.id, "approved")}>
                            <CheckCircle className="h-4 w-4 text-green-400" />
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => updateAccountStatus(acc.id, "rejected")}>
                            <XCircle className="h-4 w-4 text-red-400" />
                          </Button>
                        </>
                      )}
                      <Button size="sm" variant="ghost" onClick={() => { setEditItem(acc); setDialogOpen(true); }}>
                        <Eye className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
                {filtered.length === 0 && (
                  <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-8">لا توجد حسابات</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Escrow Transactions */}
        <Card>
          <CardHeader><CardTitle>معاملات الضمان (Escrow)</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>الحساب</TableHead>
                  <TableHead>المشتري</TableHead>
                  <TableHead>البائع</TableHead>
                  <TableHead>المبلغ</TableHead>
                  <TableHead>العمولة</TableHead>
                  <TableHead>الحالة</TableHead>
                  <TableHead>إجراء</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {escrows.map((e) => (
                  <TableRow key={e.id}>
                    <TableCell>{e.marketplace_accounts?.title || "-"}</TableCell>
                    <TableCell>{e.buyer?.first_name || e.buyer?.username || "-"}</TableCell>
                    <TableCell>{e.seller?.first_name || e.seller?.username || "-"}</TableCell>
                    <TableCell className="font-bold">${Number(e.amount).toFixed(2)}</TableCell>
                    <TableCell>${Number(e.commission_amount).toFixed(2)}</TableCell>
                    <TableCell>
                      <Badge className={e.status === "held" ? "bg-yellow-500/20 text-yellow-400" : e.status === "released" ? "bg-green-500/20 text-green-400" : "bg-red-500/20 text-red-400"}>
                        {escrowStatusLabels[e.status] || e.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {e.status === "held" && (
                        <Button size="sm" variant="outline" onClick={() => { setSelectedEscrow(e); setEscrowDialog(true); }}>
                          مراجعة
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
                {escrows.length === 0 && (
                  <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground py-8">لا توجد معاملات</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Account Detail Dialog */}
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent className="max-w-lg">
            <DialogHeader><DialogTitle>تفاصيل الحساب</DialogTitle></DialogHeader>
            {editItem && (
              <div className="space-y-3">
                <div><Label>العنوان</Label><p className="font-medium">{editItem.title}</p></div>
                <div><Label>الوصف</Label><p className="text-muted-foreground text-sm">{editItem.description || "لا يوجد"}</p></div>
                <div className="flex gap-4">
                  <div><Label>اللعبة</Label><p>{editItem.games?.name}</p></div>
                  <div><Label>السعر</Label><p className="text-primary font-bold">${Number(editItem.price).toFixed(2)}</p></div>
                </div>
                <div><Label>البائع</Label><p>{editItem.seller?.first_name || editItem.seller?.username || "-"}</p></div>
                {editItem.buyer && <div><Label>المشتري</Label><p>{editItem.buyer?.first_name || editItem.buyer?.username}</p></div>}
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Escrow Review Dialog */}
        <Dialog open={escrowDialog} onOpenChange={setEscrowDialog}>
          <DialogContent>
            <DialogHeader><DialogTitle>مراجعة معاملة الضمان</DialogTitle></DialogHeader>
            {selectedEscrow && (
              <div className="space-y-4">
                <div className="flex justify-between">
                  <span>المبلغ: <strong>${Number(selectedEscrow.amount).toFixed(2)}</strong></span>
                  <span>العمولة: <strong>${Number(selectedEscrow.commission_amount).toFixed(2)}</strong></span>
                </div>
                <div>
                  <span>صافي البائع: <strong className="text-green-400">${Number(selectedEscrow.seller_payout).toFixed(2)}</strong></span>
                </div>
                <div>
                  <Label>ملاحظة الأدمن</Label>
                  <Textarea value={adminNote} onChange={(e) => setAdminNote(e.target.value)} placeholder="ملاحظة اختيارية..." />
                </div>
              </div>
            )}
            <DialogFooter className="gap-2">
              <Button variant="destructive" onClick={() => selectedEscrow && handleEscrowAction(selectedEscrow.id, "refunded")}>
                استرداد للمشتري
              </Button>
              <Button onClick={() => selectedEscrow && handleEscrowAction(selectedEscrow.id, "released")}>
                تحويل للبائع
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
};

export default Marketplace;
