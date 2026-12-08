import { describe, expect, it } from "vitest";
import { clampServiceQuantity, getServiceMaxQuantity, getServiceMinQuantity } from "./servicePricing";

describe("service pricing quantity bounds", () => {
  const ranged = { pricing_type: "range", base_price: 2.5, min_price: 5, max_price: 20 };

  it("derives the minimum quantity from the service minimum price", () => {
    expect(getServiceMinQuantity(ranged)).toBe(2);
  });

  it("floors the maximum quantity so it cannot exceed max_price", () => {
    expect(getServiceMaxQuantity(ranged)).toBe(8);
  });

  it("clamps entered quantities to the server-side bounds", () => {
    expect(clampServiceQuantity(ranged, 1)).toBe(2);
    expect(clampServiceQuantity(ranged, 99)).toBe(8);
  });

  it("keeps fixed services at exactly one unit", () => {
    const fixed = { pricing_type: "fixed", base_price: 25, min_price: 0, max_price: 100 };
    expect(getServiceMinQuantity(fixed)).toBe(1);
    expect(getServiceMaxQuantity(fixed)).toBe(1);
    expect(clampServiceQuantity(fixed, 12)).toBe(1);
  });
});
