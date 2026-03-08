import MarketerLayout from "@/components/MarketerLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Users } from "lucide-react";

const MarketerReferrals = () => (
  <MarketerLayout>
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-bold flex items-center gap-2">
        <Users className="h-7 w-7 text-primary" />
        إحالاتي
      </h1>
      <Card className="glass-card">
        <CardHeader><CardTitle>قائمة الأشخاص المُحالين</CardTitle></CardHeader>
        <CardContent>
          <p className="text-muted-foreground text-center py-8">ستظهر هنا قائمة الأشخاص الذين سجلوا باستخدام رابطك أو كودك.</p>
        </CardContent>
      </Card>
    </div>
  </MarketerLayout>
);

export default MarketerReferrals;
