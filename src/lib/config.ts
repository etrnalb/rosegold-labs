// Store-wide settings. Change prices and thresholds here.
export const store = {
  name: "Rosegold Labs",
  tagline: "Small-batch bar soap, cured slow.",
  supportEmail: "hello@rosegoldlabs.com",
  currency: "usd",
  freeShippingThresholdCents: 7000,
  standardShippingCents: 695,
  expressShippingCents: 1495,
  subscribeDiscountPercent: 10,
  bundle: {
    size: 6,
    priceCents: 4500, // 6 bars for $45 ($7.50/bar)
    name: "Starter Bundle",
  },
  subscriptionIntervals: [
    { months: 1, label: "Every month" },
    { months: 2, label: "Every 2 months" },
    { months: 3, label: "Every 3 months" },
  ],
} as const;

export function formatMoney(cents: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
}

export function siteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
}
