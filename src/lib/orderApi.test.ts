import { describe, expect, it, vi } from "vitest";
const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
import { createOrder, ORDER_UNAVAILABLE, parseCoupon } from "./orderApi";
describe("checkout contract", () => {
  it("fails closed when secure order creation is absent; never submits client prices", async () => {
    rpc.mockResolvedValue({data:null,error:{code:"PGRST202"}});
    const input = {_service_id:"service",_quantity:1,_selected_modifiers:[],_coupon_code:null,_payment_method_id:null,_notes:null,_guest_name:null,_guest_contact:"contact",_request_id:"request"};
    await expect(createOrder(input)).rejects.toThrow(ORDER_UNAVAILABLE);
    expect(rpc).toHaveBeenCalledWith("create_order", input);
    expect(rpc).toHaveBeenCalledTimes(1);
  });
  it("requires a concrete valid flag from coupon responses", () => {
    expect(parseCoupon("invalid")).toBeNull();
    expect(parseCoupon({valid:false,reason:"expired"})?.valid).toBe(false);
    expect(parseCoupon({valid:true})?.valid).toBe(true);
  });
});