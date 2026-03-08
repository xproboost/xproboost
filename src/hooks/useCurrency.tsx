import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";

type CurrencyType = "USD" | "EGP";

interface CurrencyContextType {
  currency: CurrencyType;
  toggleCurrency: () => void;
  setCurrency: (c: CurrencyType) => void;
  rate: number;
  format: (usdAmount: number) => string;
  formatBoth: (usdAmount: number) => string;
  loading: boolean;
}

const CurrencyContext = createContext<CurrencyContextType>({
  currency: "EGP",
  toggleCurrency: () => {},
  setCurrency: () => {},
  rate: 50,
  format: () => "",
  formatBoth: () => "",
  loading: false,
});

export const CurrencyProvider = ({ children }: { children: ReactNode }) => {
  const [currency, setCurrency] = useState<CurrencyType>(() => {
    const saved = localStorage.getItem("xpro-currency");
    return (saved === "USD" || saved === "EGP") ? saved : "EGP";
  });
  const [rate, setRate] = useState(50);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchRate = async () => {
      try {
        const { data, error } = await supabase.functions.invoke("exchange-rate");
        if (!error && data?.rate) {
          setRate(data.rate);
        }
      } catch {
        // Keep fallback rate
      } finally {
        setLoading(false);
      }
    };
    fetchRate();
    // Refresh every 30 minutes
    const interval = setInterval(fetchRate, 30 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    localStorage.setItem("xpro-currency", currency);
  }, [currency]);

  const toggleCurrency = useCallback(() => {
    setCurrency((prev) => (prev === "USD" ? "EGP" : "USD"));
  }, []);

  const format = useCallback(
    (usdAmount: number) => {
      if (currency === "USD") {
        return `$${usdAmount.toFixed(2)}`;
      }
      const egp = usdAmount * rate;
      return `${egp.toFixed(0)} ج.م`;
    },
    [currency, rate]
  );

  const formatBoth = useCallback(
    (usdAmount: number) => {
      const egp = usdAmount * rate;
      if (currency === "EGP") {
        return `${egp.toFixed(0)} ج.م ($${usdAmount.toFixed(2)})`;
      }
      return `$${usdAmount.toFixed(2)} (${egp.toFixed(0)} ج.م)`;
    },
    [currency, rate]
  );

  return (
    <CurrencyContext.Provider value={{ currency, toggleCurrency, setCurrency, rate, format, formatBoth, loading }}>
      {children}
    </CurrencyContext.Provider>
  );
};

export const useCurrency = () => useContext(CurrencyContext);
