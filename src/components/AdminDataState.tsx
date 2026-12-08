import { AlertCircle, Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
export default function AdminDataState({ loading, error, onRetry }: { loading?: boolean; error?: string | null; onRetry?: () => void }) {
  if (loading) return <div role="status" className="flex items-center justify-center gap-3 py-16 text-muted-foreground"><Loader2 className="h-6 w-6 animate-spin text-primary" /> جاري تحميل البيانات</div>;
  if (!error) return null;
  return <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border border-destructive/40 bg-destructive/10 p-4">
    <AlertCircle className="h-5 w-5 shrink-0 text-destructive" /><p className="min-w-0 flex-1 break-words text-sm">تعذر تحميل البيانات: {error}</p>
    {onRetry && <Button variant="outline" size="sm" onClick={onRetry}><RefreshCw className="h-4 w-4 ml-2" />إعادة المحاولة</Button>}
  </div>;
}