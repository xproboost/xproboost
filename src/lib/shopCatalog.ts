export type ShopGameRow = {
  id: string;
  name: string;
  description: string | null;
  image_url?: string | null;
  banner_url?: string | null;
};
export type ShopServiceRow = {
  id: string;
  game_id: string;
  name: string;
  description: string | null;
  base_price: number | null;
  min_price?: number | null;
  max_price?: number | null;
  pricing_type?: string | null;
  service_type?: string | null;
};
export type ShopGame = ShopGameRow & {
  services: ShopServiceRow[];
  serviceCount: number;
  minPrice: number | null;
  serviceTypes: string[];
};

export function buildShopCatalog(games: ShopGameRow[], services: ShopServiceRow[]): ShopGame[] {
  return games.map((game) => {
    const gameServices = services.filter((service) => service.game_id === game.id);
    const prices = gameServices
      .map((service) => service.pricing_type === "fixed" ? service.base_price : service.min_price ?? service.base_price)
      .filter((value): value is number => value !== null && value !== undefined)
      .map(Number)
      .filter((price) => Number.isFinite(price) && price >= 0);
    return {
      ...game,
      services: gameServices,
      serviceCount: gameServices.length,
      minPrice: prices.length ? Math.min(...prices) : null,
      serviceTypes: [...new Set(gameServices.map((service) => service.service_type || "other"))],
    };
  });
}
