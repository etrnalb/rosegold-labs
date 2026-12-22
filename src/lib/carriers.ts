// Carriers the owner can pick when marking an order shipped, and where their tracking pages are.
export const carriers = {
  usps: { name: "USPS", page: "https://tools.usps.com/go/TrackConfirmAction?tLabels=" },
  ups: { name: "UPS", page: "https://www.ups.com/track?tracknum=" },
  fedex: { name: "FedEx", page: "https://www.fedex.com/fedextrack/?trknbr=" },
  other: { name: "Another carrier", page: null },
} as const;

export type Carrier = keyof typeof carriers;
export const isCarrier = (v: unknown): v is Carrier => typeof v === "string" && Object.hasOwn(carriers, v);

/** The carrier's name and tracking link for an order, as far as they're known. */
export function tracking(order: { carrier: string | null; trackingNumber: string | null }) {
  const carrier = isCarrier(order.carrier) ? carriers[order.carrier] : null;
  const number = order.trackingNumber;
  return {
    name: carrier && carrier !== carriers.other ? carrier.name : null,
    number,
    url: carrier?.page && number ? carrier.page + encodeURIComponent(number) : null,
  };
}
