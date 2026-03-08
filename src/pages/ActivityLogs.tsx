import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ClipboardList, Search, Loader2, Filter } from "lucide-react";
import { motion } from "framer-motion";

const actionLabels: Record<string, string> = {
  user_type_change: "تغيير نوع المستخدم",
  user_blocked: "حظر مستخدم",
  user_unblocked: "رفع حظر",
  user_deleted: "حذف مستخدم",
  type_changes_reset: "إعادة تعيين عدد التغييرات",
  role_change: "تغيير الدور",
};

const actionColors: Record<string, string> = {
  user_type_change: "bg-blue-500/20 text-blue-400",
  user_blocked: "bg-destructive/20 text-destructive",
  user_unblocked: "bg-green-500/20 text-green-400",
  user_deleted: "bg-destructive/20 text-destructive",
  type_changes_reset: "bg-yellow-500/20 text-yellow-400",
  role_change: "bg-purple-500/20 text-purple-400",
};

type LogEntry = {
  id: string;
  action_type: string;
  target_user_id: string;
  target_username: string | null;
  old_value: string | null;
  new_value: string | null;
  performed_by: string;
  details: string | null;
  created_at: string;
};

const ActivityLogs = () => {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [search, setSearch] = useState("");
  const [filterAction, setFilterAction] = useState("all");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchLogs = async () => {
      setLoading(true);
      const { data } = await supabase
        .from("activity_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(500);
      setLogs((data as LogEntry[]) || []);
      setLoading(false);
    };
    fetchLogs();
  }, []);

  const filtered = logs.filter((l) => {
    const matchesSearch =
      (l.target_username || "").toLowerCase().includes(search.toLowerCase()) ||
      (l.performed_by || "").toLowerCase().includes(search.toLowerCase()) ||
      (l.details || "").toLowerCase().includes(search.toLowerCase());
    const matchesAction = filterAction === "all" || l.action_type === filterAction;
    return matchesSearch && matchesAction;
  });

  const stats = {
    total: logs.length,
    typeChanges: logs.filter((l) => l.action_type === "user_type_change").length,
    blocks: logs.filter((l) => l.action_type === "user_blocked").length,
    deletes: logs.filter((l) => l.action_type === "user_deleted").length,
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="font-display text-3xl font-bold flex items-center gap-2">
              <ClipboardList className="h-7 w-7 text-primary" />
              سجل النشاطات
            </h1>
            <p className="text-muted-foreground">جميع التغييرات التي أجريت على المستخدمين</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="relative w-56">
              <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="بحث..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pr-9 bg-secondary/50 border-border/50"
              />
            </div>
            <Select value={filterAction} onValueChange={setFilterAction}>
              <SelectTrigger className="w-44 bg-secondary/50 border-border/50">
                <Filter className="h-4 w-4 ml-2" />
                <SelectValue placeholder="تصفية" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">الكل</SelectItem>
                <SelectItem value="user_type_change">تغيير النوع</SelectItem>
                <SelectItem value="user_blocked">حظر</SelectItem>
                <SelectItem value="user_unblocked">رفع حظر</SelectItem>
                <SelectItem value="user_deleted">حذف</SelectItem>
                <SelectItem value="type_changes_reset">إعادة تعيين</SelectItem>
                <SelectItem value="role_change">تغيير دور</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: "إجمالي السجلات", value: stats.total, color: "text-foreground" },
            { label: "تغييرات النوع", value: stats.typeChanges, color: "text-blue-400" },
            { label: "عمليات الحظر", value: stats.blocks, color: "text-destructive" },
            { label: "عمليات الحذف", value: stats.deletes, color: "text-destructive" },
          ].map((s, i) => (
            <motion.div key={s.label} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
              <Card className="border-border/30 bg-card/60">
                <CardContent className="p-3 text-center">
                  <p className={`text-2xl font-bold font-display ${s.color}`}>{s.value}</p>
                  <p className="text-xs text-muted-foreground">{s.label}</p>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>

        {/* Table */}
        <Card className="border-border/50 bg-card/80">
          <CardContent className="p-0">
            {loading ? (
              <div className="flex items-center justify-center py-16">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : (
              <ScrollArea className="h-[600px]">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>الإجراء</TableHead>
                      <TableHead>المستخدم المستهدف</TableHead>
                      <TableHead>القيمة السابقة</TableHead>
                      <TableHead>القيمة الجديدة</TableHead>
                      <TableHead>بواسطة</TableHead>
                      <TableHead>التفاصيل</TableHead>
                      <TableHead>التاريخ</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={7} className="text-center py-12 text-muted-foreground">
                          <ClipboardList className="h-8 w-8 mx-auto mb-2 opacity-50" />
                          لا توجد سجلات
                        </TableCell>
                      </TableRow>
                    ) : (
                      filtered.map((log, i) => (
                        <motion.tr
                          key={log.id}
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ delay: i * 0.01 }}
                          className="border-b border-border/30 hover:bg-muted/30 transition-colors"
                        >
                          <TableCell>
                            <Badge className={actionColors[log.action_type] || "bg-muted"}>
                              {actionLabels[log.action_type] || log.action_type}
                            </Badge>
                          </TableCell>
                          <TableCell className="font-medium">
                            {log.target_username || log.target_user_id.slice(0, 8)}
                          </TableCell>
                          <TableCell className="text-muted-foreground text-sm">
                            {log.old_value || "—"}
                          </TableCell>
                          <TableCell className="text-sm font-medium">
                            {log.new_value || "—"}
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {log.performed_by}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground max-w-[200px] truncate">
                            {log.details || "—"}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                            {new Date(log.created_at).toLocaleString("ar", { dateStyle: "short", timeStyle: "short" })}
                          </TableCell>
                        </motion.tr>
                      ))
                    )}
                  </TableBody>
                </Table>
              </ScrollArea>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default ActivityLogs;
