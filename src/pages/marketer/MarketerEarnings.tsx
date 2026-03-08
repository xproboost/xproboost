import MarketerLayout from "@/components/MarketerLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DollarSign } from "lucide-react";

const MarketerEarnings = () => (
  <MarketerLayout>
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-bold flex items-center gap-2">
        <DollarSign className="h-7 w-7 text-gaming-green" />
        أرباحي
      </h1>
      <Card className="glass-card">
        <CardHeader><CardTitle>سجل الأرباح التفصيلي</CardTitle></CardHeader>
        <CardContent>
          <p className="text-muted-foreground text-center py-8">ستظهر هنا تفاصيل أرباحك من كل إحالة وطلب.</p>
        </CardContent>
      </Card>
    </div>
  </MarketerLayout>
);

export default MarketerEarnings;
