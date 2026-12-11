import { describe, expect, it, vi } from "vitest";
import { subscribeToCatalogChanges } from "./catalogRealtime";

describe("subscribeToCatalogChanges", () => {
  it("subscribes to the read-only revision row and cleans up exactly once", () => {
    const onChange = vi.fn();
    let receiveChange: ((payload: unknown) => void) | undefined;

    const channel = {
      on: vi.fn((_type: string, _filter: { event: string; schema: string; table: string }, callback: (payload: unknown) => void) => {
        receiveChange = callback;
        return channel;
      }),
      subscribe: vi.fn(() => channel),
    };
    const client = {
      channel: vi.fn(() => channel),
      removeChannel: vi.fn().mockResolvedValue("ok"),
    };

    const cleanup = subscribeToCatalogChanges(client as never, onChange);

    expect(client.channel).toHaveBeenCalledWith("catalog-revision");
    expect(channel.on).toHaveBeenCalledWith(
      "postgres_changes",
      { event: "UPDATE", schema: "public", table: "catalog_revision" },
      expect.any(Function),
    );
    expect(channel.subscribe).toHaveBeenCalledTimes(1);

    receiveChange?.({ new: { id: 1, revision: 8, updated_at: "2026-12-11T17:00:00Z" } });
    expect(onChange).toHaveBeenCalledTimes(1);

    cleanup();
    cleanup();
    expect(client.removeChannel).toHaveBeenCalledTimes(1);
  });
});
