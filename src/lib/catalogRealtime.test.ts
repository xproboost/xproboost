import { describe, expect, it, vi } from "vitest";
import { subscribeToCatalogChanges } from "./catalogRealtime";

describe("subscribeToCatalogChanges", () => {
  it("subscribes to the public metadata event, refreshes without reading payload data, and cleans up once", () => {
    const onChange = vi.fn();
    let receiveBroadcast: ((payload: unknown) => void) | undefined;

    const channel = {
      on: vi.fn((_type: string, _filter: { event: string }, callback: (payload: unknown) => void) => {
        receiveBroadcast = callback;
        return channel;
      }),
      subscribe: vi.fn(() => channel),
    };
    const client = {
      channel: vi.fn(() => channel),
      removeChannel: vi.fn().mockResolvedValue("ok"),
    };

    const cleanup = subscribeToCatalogChanges(client as never, onChange);

    expect(client.channel).toHaveBeenCalledWith("public:catalog", { config: { private: false } });
    expect(channel.on).toHaveBeenCalledWith("broadcast", { event: "catalog_changed" }, expect.any(Function));
    expect(channel.subscribe).toHaveBeenCalledTimes(1);

    receiveBroadcast?.({
      payload: {
        table: "services",
        operation: "UPDATE",
        price: 999999,
        payment_details: "must not be consumed",
      },
    });
    expect(onChange).toHaveBeenCalledTimes(1);

    cleanup();
    cleanup();
    expect(client.removeChannel).toHaveBeenCalledTimes(1);
  });
});
