import { type SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { Database, Json } from "@/integrations/supabase/types";

// Explicit contract for the already committed but not deployed secure RPC. Never fall back to client-priced guest_create_order.
export interface OrderInput {
  _service_id: string; _quantity: number; _selected_modifiers: string[];
  _coupon_code: string | null; _payment_method_id: string | null; _notes: string | null;
  _guest_name: string | null; _guest_contact: string | null; _request_id: string;
}
type OrderDatabase = Omit<Database, "public"> & { public: Omit<Database["public"], "Functions"> & {
  Functions: Database["public"]["Functions"] & { create_order: { Args: OrderInput; Returns: Json } };
} };
export const ORDER_UNAVAILABLE = "إنشاء الطلبات غير متاح مؤقتاً. تواصل مع الدعم؛ لم يتم إنشاء طلب أو خصم أي مبلغ.";
export async function createOrder(input: OrderInput) {
  const result = await (supabase as unknown as SupabaseClient<OrderDatabase>).rpc("create_order", input);
  if (result.error?.code === "PGRST202" || result.error?.code === "42883") throw new Error(ORDER_UNAVAILABLE);
  return result;
}
export function parseCoupon(data: Json) {
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  return { ...data, valid: data.valid === true, reason: typeof data.reason === "string" ? data.reason : "not_found" };
}