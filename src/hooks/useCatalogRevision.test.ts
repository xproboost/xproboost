import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { subscribeToCatalogChanges } from "@/lib/catalogRealtime";
import { useCatalogRevision } from "./useCatalogRevision";

vi.mock("@/lib/catalogRealtime", () => ({
  subscribeToCatalogChanges: vi.fn(),
}));

describe("useCatalogRevision", () => {
  let notify: (() => void) | undefined;
  const cleanup = vi.fn();

  beforeEach(() => {
    notify = undefined;
    cleanup.mockClear();
    vi.mocked(subscribeToCatalogChanges).mockImplementation((onChange) => {
      notify = onChange;
      return cleanup;
    });
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      value: "visible",
    });
  });

  it("coalesces catalog broadcasts and refreshes again when the tab becomes visible", async () => {
    const { result, unmount } = renderHook(() => useCatalogRevision());

    expect(subscribeToCatalogChanges).toHaveBeenCalledTimes(1);

    act(() => {
      notify?.();
      notify?.();
      notify?.();
    });
    await act(async () => { await Promise.resolve(); });
    expect(result.current).toBe(1);

    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await act(async () => { await Promise.resolve(); });
    expect(result.current).toBe(2);

    unmount();
    expect(cleanup).toHaveBeenCalledTimes(1);
  });
});
