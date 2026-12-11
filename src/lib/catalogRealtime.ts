import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

type RealtimeClient = Pick<SupabaseClient, "channel" | "removeChannel">;

export function subscribeToCatalogChanges(
  onChange: () => void,
  client: RealtimeClient = supabase,
): () => void {
  const channel = client.channel("public:catalog", {
    config: { private: false },
  });

  channel
    .on("broadcast", { event: "catalog_changed" }, () => onChange())
    .subscribe();

  let removed = false;
  return () => {
    if (removed) return;
    removed = true;
    void client.removeChannel(channel);
  };
}
