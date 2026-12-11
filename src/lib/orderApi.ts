import { type SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { Database, Json } from "@/integrations/supabase/types";

// Explicit contract for the canonical server-side order RPC. Never fall back to client-priced guest_create_order.
export type OrderInput = {
  _service_id: string; _quantity: number; _selected_modifiers: string[];
  _coupon_code: string | null; _payment_method_id: string; _notes: string | null;
  _guest_name: string | null; _guest_contact: string | null; _request_id: string;
};
type OrderDatabase = Omit<Database, "public"> & { public: Omit<Database["public"], "Functions"> & {
  Functions: Database["public"]["Functions"] & { create_order: { Args: OrderInput; Returns: Json } };
} };
export const ORDER_UNAVAILABLE = "إنشاء الطلبات غير متاح مؤقتاً. تواصل مع الدعم؛ لم يتم إنشاء طلب أو خصم أي مبلغ.";
export async function createOrder(input: OrderInput) {
  const result = await (supabase as unknown as SupabaseClient<OrderDatabase>).rpc("create_order", input);
  if (result.error?.code === "PGRST202" || result.error?.code === "42883") throw new Error(ORDER_UNAVAILABLE);
  return result;
}
export type ParsedCoupon = {
  valid: boolean;
  reason: string;
  code?: string;
  discount_type?: string;
  discount_value?: number;
  discount_amount?: number;
  min_order_amount?: number;
};

export function parseCoupon(data: Json): ParsedCoupon | null {
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;

  const value = data as { [key: string]: Json | undefined };
  return {
    valid: value.valid === true,
    reason: typeof value.reason === "string" ? value.reason : "not_found",
    code: typeof value.code === "string" ? value.code : undefined,
    discount_type: typeof value.discount_type === "string" ? value.discount_type : undefined,
    discount_value: typeof value.discount_value === "number" ? value.discount_value : undefined,
    discount_amount: typeof value.discount_amount === "number" ? value.discount_amount : undefined,
    min_order_amount: typeof value.min_order_amount === "number" ? value.min_order_amount : undefined,
  };
}