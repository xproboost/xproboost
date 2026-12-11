import type { SupabaseClient } from "@supabase/supabase-js";

export type CatalogRealtimeClient = Pick<SupabaseClient, "channel" | "removeChannel">;

export function subscribeToCatalogChanges(
  client: CatalogRealtimeClient,
  onChange: () => void,
): () => void {
  const channel = client.channel("catalog-revision");

  channel
    .on(
      "postgres_changes",
      { event: "UPDATE", schema: "public", table: "catalog_revision" },
      () => onChange(),
    )
    .subscribe();

  let removed = false;
  return () => {
    if (removed) return;
    removed = true;
    void client.removeChannel(channel);
  };
}
