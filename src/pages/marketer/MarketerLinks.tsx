import MarketerLayout from "@/components/MarketerLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Link2 } from "lucide-react";

const MarketerLinks = () => (
  <MarketerLayout>
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-bold flex items-center gap-2">
        <Link2 className="h-7 w-7 text-primary" />
        روابط التسويق
      </h1>
      <Card className="glass-card">
        <CardHeader><CardTitle>إدارة الروابط</CardTitle></CardHeader>
        <CardContent>
          <p className="text-muted-foreground text-center py-8">إدارة روابط وأكواد الإحالة الخاصة بك.</p>
        </CardContent>
      </Card>
    </div>
  </MarketerLayout>
);

export default MarketerLinks;
