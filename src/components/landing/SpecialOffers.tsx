interface SpecialOffersProps {
  onScrollToOrder: () => void;
}

// Offers stay hidden until they are loaded from the live coupon system.
// This prevents expired or non-redeemable sample codes from being advertised.
const SpecialOffers = (_props: SpecialOffersProps) => null;

export default SpecialOffers;
