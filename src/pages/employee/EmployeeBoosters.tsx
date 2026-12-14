import EmployeeLayout from "@/components/EmployeeLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { UserCheck, ShieldCheck } from "lucide-react";

const EmployeeBoosters = () => (
  <EmployeeLayout>
    <Card className="glass-card max-w-2xl mx-auto">
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-primary" /> صلاحية الوصول</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-sm text-muted-foreground">
        <UserCheck className="h-8 w-8 text-primary" />
        <p className="font-medium text-foreground">قائمة المعززين وأرباحهم وإحصاءاتهم ليست ضمن صلاحيات الموظف.</p>
        <p>تظهر بيانات المعزز المرتبط بالعمل فقط عند الحاجة ووفق صلاحيات المهمة.</p>
      </CardContent>
    </Card>
  </EmployeeLayout>
);

export default EmployeeBoosters;
