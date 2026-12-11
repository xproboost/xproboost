import { useEffect, useState } from "react";
import {
  subscribeToCatalogChanges,
  type CatalogRealtimeClient,
} from "@/lib/catalogRealtime";

export function useCatalogRevision(client: CatalogRealtimeClient): number {
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let active = true;
    let refreshQueued = false;

    const requestRefresh = () => {
      if (!active || refreshQueued) return;
      refreshQueued = true;
      queueMicrotask(() => {
        refreshQueued = false;
        if (active) setRevision((current) => current + 1);
      });
    };

    const unsubscribe = subscribeToCatalogChanges(client, requestRefresh);
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") requestRefresh();
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      active = false;
      unsubscribe();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [client]);

  return revision;
}
