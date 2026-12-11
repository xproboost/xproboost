import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useCatalogRevision } from "./useCatalogRevision";

describe("useCatalogRevision", () => {
  it("coalesces catalog broadcasts and refreshes again when the tab becomes visible", async () => {
    let notify: ((payload: unknown) => void) | undefined;
    const channel = {
      on: vi.fn((_type: string, _filter: { event: string }, callback: (payload: unknown) => void) => {
        notify = callback;
        return channel;
      }),
      subscribe: vi.fn(() => channel),
    };
    const client = {
      channel: vi.fn(() => channel),
      removeChannel: vi.fn().mockResolvedValue("ok"),
    };

    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      value: "visible",
    });

    const { result, unmount } = renderHook(() => useCatalogRevision(client as never));

    act(() => {
      notify?.({ payload: { table: "services", operation: "UPDATE" } });
      notify?.({ payload: { table: "services", operation: "UPDATE" } });
      notify?.({ payload: { table: "services", operation: "UPDATE" } });
    });
    await act(async () => { await Promise.resolve(); });
    expect(result.current).toBe(1);

    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await act(async () => { await Promise.resolve(); });
    expect(result.current).toBe(2);

    unmount();
    expect(client.removeChannel).toHaveBeenCalledTimes(1);
  });
});
