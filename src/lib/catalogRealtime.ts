import type { SupabaseClient } from "@supabase/supabase-js";

export type CatalogRealtimeClient = Pick<SupabaseClient, "channel" | "removeChannel">;

export function subscribeToCatalogChanges(
  client: CatalogRealtimeClient,
  onChange: () => void,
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
