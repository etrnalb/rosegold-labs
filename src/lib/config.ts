// Store-wide settings. Change thresholds and offers here; the price of each size lives in the admin.
// Every visitor's browser downloads this file: no notes, private details or unconfirmed facts.
export const store = {
  name: "Rose Gold Labs",
  tagline: "Solid lotion bars for skin & nails, handcrafted in Texas.",
  location: "Conroe, TX",
  timeZone: "America/Chicago", // dates on orders, reviews and the sales export
  supportEmail: "rgllotionbars@gmail.com",
  currency: "usd",
  freeShippingThresholdCents: 7000,
  standardShippingCents: 695,
  expressShippingCents: 1495,
  subscribeDiscountPercent: 10,
  bundle: {
    size: 3,
    priceCents: 4000, // three 2 oz bars for $40 (vs $45)
    name: "Try 3 Set",
  },
  // The most one cart line can hold. Checkout refuses more.
  maxItemQuantity: 50,
  maxSetQuantity: 20,
  // "Where to buy". Only shops the owner has confirmed.
  stockists: [{ name: "Lush Flowers", city: "Clear Lake, TX", url: "" }],
  subscriptionIntervals: [
    { months: 1, label: "Every month" },
    { months: 2, label: "Every 2 months" },
    { months: 3, label: "Every 3 months" },
  ],
  // Shown on the wholesale page. From the brand's wholesale order form and spa price sheet.
  wholesale: {
    base: [
      { size: "2 oz", priceCents: 800 },
      { size: "4 oz", priceCents: 1300 },
    ],
    privateLabelTiers: [
      { qty: 50, twoOz: 900, fourOz: 1400 },
      { qty: 100, twoOz: 800, fourOz: 1300 },
      { qty: 200, twoOz: 700, fourOz: 1200 },
    ],
    privateLabelUpchargeCents: 200,
    privateLabelMinimum: 12,
    productionWeeks: 4,
  },
} as const;

export function formatMoney(cents: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
}

export function siteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
}
