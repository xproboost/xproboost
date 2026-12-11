/**
 * Browser auth storage for Supabase.
 * Uses the browser's localStorage when available; falls back to Supabase's
 * in-memory session behavior when storage is unavailable.
 *
 * This module intentionally has no editor, preview-broker, or vendor coupling.
 */
export function safeAuthStorage(): Storage | undefined {
  if (typeof window === "undefined") return undefined;

  try {
    const storage = window.localStorage;
    storage.getItem("__xproboost_auth_storage_probe__");
    return storage;
  } catch {
    return undefined;
  }
}
