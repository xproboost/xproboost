export type ServicePricingBounds = {
  pricing_type: string;
  base_price: number;
  min_price?: number | null;
  max_price?: number | null;
};

export function getServiceMinQuantity(service: ServicePricingBounds): number {
  if (service.pricing_type === "fixed") return 1;
  const basePrice = Number(service.base_price);
  if (!Number.isFinite(basePrice) || basePrice <= 0) return 1;
  const minPrice = Math.max(0, Number(service.min_price) || 0);
  return Math.max(1, Math.ceil(minPrice / basePrice));
}

export function getServiceMaxQuantity(service: ServicePricingBounds): number {
  if (service.pricing_type === "fixed") return 1;
  const basePrice = Number(service.base_price);
  if (!Number.isFinite(basePrice) || basePrice <= 0) return 100;
  if (service.max_price == null) return 100;
  const maxPrice = Number(service.max_price);
  if (!Number.isFinite(maxPrice) || maxPrice < 0) return getServiceMinQuantity(service);
  return Math.max(getServiceMinQuantity(service), Math.floor(maxPrice / basePrice));
}

export function clampServiceQuantity(service: ServicePricingBounds, quantity: number): number {
  const min = getServiceMinQuantity(service);
  const max = getServiceMaxQuantity(service);
  const parsed = Number.isFinite(quantity) ? Math.floor(quantity) : min;
  return Math.min(max, Math.max(min, parsed));
}
