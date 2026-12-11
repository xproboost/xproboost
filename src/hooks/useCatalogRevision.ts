import { useEffect, useState } from "react";
import {
  subscribeToCatalogChanges,
  type CatalogRealtimeClient,
} from "@/lib/catalogRealtime";

const CATALOG_REFRESH_DEBOUNCE_MS = 150;

export function useCatalogRevision(client: CatalogRealtimeClient): number {
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let active = true;
    let refreshTimer: ReturnType<typeof setTimeout> | undefined;

    const requestRefresh = () => {
      if (!active) return;
      if (refreshTimer !== undefined) clearTimeout(refreshTimer);
      refreshTimer = setTimeout(() => {
        refreshTimer = undefined;
        if (active) setRevision((current) => current + 1);
      }, CATALOG_REFRESH_DEBOUNCE_MS);
    };

    const unsubscribe = subscribeToCatalogChanges(client, requestRefresh);
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") requestRefresh();
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      active = false;
      if (refreshTimer !== undefined) clearTimeout(refreshTimer);
      unsubscribe();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [client]);

  return revision;
}
