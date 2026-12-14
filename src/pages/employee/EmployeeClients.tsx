import EmployeeLayout from "@/components/EmployeeLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, ShieldCheck } from "lucide-react";

const EmployeeClients = () => (
  <EmployeeLayout>
    <Card className="glass-card max-w-2xl mx-auto">
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-primary" /> صلاحية الوصول</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-sm text-muted-foreground">
        <Users className="h-8 w-8 text-primary" />
        <p className="font-medium text-foreground">قائمة العملاء العامة غير متاحة لحساب الموظف.</p>
        <p>يمكنك الاطلاع على بيانات المهمة الضرورية داخل الطلب أو المحادثة المسندة إليك فقط.</p>
      </CardContent>
    </Card>
  </EmployeeLayout>
);

export default EmployeeClients;
