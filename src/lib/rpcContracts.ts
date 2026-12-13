import { type SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { Database, Json } from "@/integrations/supabase/types";

type WithdrawalRequestResult = {
  withdrawal_id: string;
  request_id: string;
  amount: number;
  status: string;
  already_processed: boolean;
};

type WithdrawalDecisionResult = {
  withdrawal_id: string;
  status: string;
  already_processed: boolean;
};

type AdditionalRpcContracts = {
  get_admin_dashboard_metrics: {
    Args: Record<PropertyKey, never>;
    Returns: Json;
  };
  create_discord_link_challenge: {
    Args: Record<PropertyKey, never>;
    Returns: string;
  };
  create_telegram_link_challenge: {
    Args: Record<PropertyKey, never>;
    Returns: string;
  };
  request_withdrawal: {
    Args: {
      _request_id: string;
      _amount: number;
      _payment_method: string;
      _payment_details: string;
    };
    Returns: WithdrawalRequestResult;
  };
  process_withdrawal: {
    Args: {
      _withdrawal_id: string;
      _decision: "approve" | "reject";
      _admin_note?: string | null;
    };
    Returns: WithdrawalDecisionResult;
  };
};

type RpcDatabase = Omit<Database, "public"> & {
  public: Omit<Database["public"], "Functions"> & {
    Functions: Database["public"]["Functions"] & AdditionalRpcContracts;
  };
};

// Keep contracts for committed RPC migrations local; generated Supabase types stay untouched.
export const rpcSupabase = supabase as unknown as SupabaseClient<RpcDatabase>;