import { describe, expect, it } from "vitest";
import { buildShopCatalog } from "./shopCatalog";

describe("buildShopCatalog", () => {
  const games = [
    { id: "g1", name: "PUBG", description: null },
    { id: "g2", name: "Free Fire", description: "Battle royale" },
    { id: "g3", name: "Inactive services game", description: null },
  ];
  const services = [
    { id: "s1", game_id: "g1", name: "Rank", description: null, base_price: 12, min_price: 0, pricing_type: "fixed", service_type: "rank_boost" },
    { id: "s2", game_id: "g1", name: "Coaching", description: null, base_price: 20, min_price: 15, service_type: "coaching" },
    { id: "s3", game_id: "g2", name: "Top up", description: null, base_price: 4, min_price: null, service_type: "top_up" },
  ];

  it("groups active services under their actual game and retains games without active services", () => {
    const result = buildShopCatalog(games, services);
    expect(result.map((game) => game.id)).toEqual(["g1", "g2", "g3"]);
    expect(result[0].serviceCount).toBe(2);
    expect(result[1].services[0].id).toBe("s3");
    expect(result[2].serviceCount).toBe(0);
  });

  it("uses fixed base prices and dynamic minimums without inventing values", () => {
    const result = buildShopCatalog(games, services);
    expect(result[0].minPrice).toBe(12);
    expect(result[1].minPrice).toBe(4);
  });

  it("keeps distinct service categories for storefront filtering", () => {
    const result = buildShopCatalog(games, services);
    expect(result[0].serviceTypes).toEqual(["rank_boost", "coaching"]);
  });

  it("does not invent a zero price when every service has no configured price", () => {
    const result = buildShopCatalog([games[0]], [
      { id: "s4", game_id: "g1", name: "Quote only", description: null, base_price: null, min_price: null },
    ]);
    expect(result[0].minPrice).toBeNull();
  });

  it("keeps active games visible when no service is configured and does not invent a price", () => {
    const result = buildShopCatalog([games[2]], []);
    expect(result).toHaveLength(1);
    expect(result[0].serviceCount).toBe(0);
    expect(result[0].minPrice).toBeNull();
  });
});
