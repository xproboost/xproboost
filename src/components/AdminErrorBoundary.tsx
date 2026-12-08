import { Component, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
export default class AdminErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (this.state.failed) return <div role="alert" className="space-y-4 py-12 text-center"><h2 className="text-xl font-bold">تعذر عرض هذه الصفحة</h2><p className="text-muted-foreground">لم يتم تغيير أي بيانات. أعد المحاولة.</p><Button onClick={() => this.setState({failed:false})}>إعادة المحاولة</Button></div>;
    return this.props.children;
  }
}