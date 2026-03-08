import { useCurrency } from "@/hooks/useCurrency";
import { Button } from "@/components/ui/button";
import { DollarSign } from "lucide-react";

const CurrencyToggle = ({ className }: { className?: string }) => {
  const { currency, toggleCurrency, rate, loading } = useCurrency();

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={toggleCurrency}
      className={`gap-1.5 border-primary/30 hover:bg-primary/10 font-display text-xs ${className || ""}`}
      disabled={loading}
    >
      <DollarSign className="h-3.5 w-3.5" />
      {currency === "EGP" ? `ج.م (${rate})` : "USD $"}
    </Button>
  );
};

export default CurrencyToggle;
