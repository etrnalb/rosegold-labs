import { formatMoney } from "./config";

type Product = { variants: { label: string; priceCents: number }[] };

/** The price of each size, read from the products so text can't fall behind the admin: [["2 oz", "$15.00"], …]. */
export function sizePrices(products: Product[]): Map<string, string> {
  const bySize = new Map<string, number[]>();
  for (const v of products.flatMap((p) => p.variants)) bySize.set(v.label, [...(bySize.get(v.label) ?? []), v.priceCents]);
  return new Map([...bySize].map(([label, cents]) => {
    const lowest = Math.min(...cents);
    return [label, `${cents.some((c) => c !== lowest) ? "from " : ""}${formatMoney(lowest)}`];
  }));
}

/** The cheapest size of any of these products, or null when there are none. */
export const lowestPrice = (products: Product[]) => {
  const cents = products.flatMap((p) => p.variants.map((v) => v.priceCents));
  return cents.length ? Math.min(...cents) : null;
};
