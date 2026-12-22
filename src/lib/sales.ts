import { addDays } from "./dates";

/** Calendar days in the shop's time zone, both included. */
export type Period = { from: string; to: string };

const isDay = (v: unknown): v is string => {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const t = Date.parse(`${v}T00:00:00Z`);
  return !Number.isNaN(t) && new Date(t).toISOString().startsWith(v); // no February 30th
};

/** The periods people file taxes for, given today's date. */
export function commonPeriods(today: string): (Period & { label: string })[] {
  const [year, month] = today.split("-").map(Number);
  // First day of the month `offset` months from this one, and the last day before another month starts.
  const first = (y: number, m: number) => new Date(Date.UTC(y, m - 1, 1)).toISOString().slice(0, 10);
  const span = (y: number, m: number, months: number) => ({ from: first(y, m), to: addDays(first(y, m + months), -1) });
  const quarter = Math.floor((month - 1) / 3) * 3 + 1;
  return [
    { label: "This month", ...span(year, month, 1) },
    { label: "Last month", ...span(year, month - 1, 1) },
    { label: "This quarter", ...span(year, quarter, 3) },
    { label: "Last quarter", ...span(year, quarter - 3, 3) },
    { label: "This year", ...span(year, 1, 12) },
    { label: "Last year", ...span(year - 1, 1, 12) },
  ];
}

/** The period asked for in the page's address, or this month. */
export function readPeriod(params: { from?: unknown; to?: unknown }, today: string): Period {
  if (isDay(params.from) && isDay(params.to)) return params.from <= params.to ? { from: params.from, to: params.to } : { from: params.to, to: params.from };
  const { from, to } = commonPeriods(today)[0];
  return { from, to };
}

export type Sale = {
  id: number;
  day: string; // the shop's calendar day
  type: "One-time" | "Subscription";
  status: string;
  items: string;
  itemsCents: number;
  discountCents: number;
  shippingCents: number;
  taxCents: number;
  totalCents: number;
  refundedCents: number;
  refundedOn: string;
  city: string;
  state: string;
  zip: string;
  stripe: string;
};

export type SalesTotals = Pick<Sale, "itemsCents" | "discountCents" | "shippingCents" | "taxCents" | "totalCents" | "refundedCents"> & { orders: number };

const none = (): SalesTotals => ({ orders: 0, itemsCents: 0, discountCents: 0, shippingCents: 0, taxCents: 0, totalCents: 0, refundedCents: 0 });

function add(t: SalesTotals, s: Sale) {
  t.orders += 1;
  t.itemsCents += s.itemsCents;
  t.discountCents += s.discountCents;
  t.shippingCents += s.shippingCents;
  t.taxCents += s.taxCents;
  t.totalCents += s.totalCents;
  t.refundedCents += s.refundedCents;
}

/** Totals for all sales and for each state they shipped to, biggest first. */
export function totals(sales: Sale[]) {
  const all = none();
  const byState = new Map<string, SalesTotals>();
  for (const s of sales) {
    add(all, s);
    const state = s.state || "Unknown";
    if (!byState.has(state)) byState.set(state, none());
    add(byState.get(state)!, s);
  }
  return { all, byState: [...byState].sort((a, b) => b[1].totalCents - a[1].totalCents) };
}

const money = (cents: number) => (cents / 100).toFixed(2);

const columns: [string, (s: Sale) => string | number][] = [
  ["Order", (s) => s.id],
  ["Date", (s) => s.day],
  ["Type", (s) => s.type],
  ["Status", (s) => s.status],
  ["Items", (s) => s.items],
  ["Items total", (s) => money(s.itemsCents)],
  ["Discount", (s) => money(s.discountCents)],
  ["Shipping", (s) => money(s.shippingCents)],
  ["Sales tax", (s) => money(s.taxCents)],
  ["Total paid", (s) => money(s.totalCents)],
  ["Refunded", (s) => money(s.refundedCents)],
  ["Refunded on", (s) => s.refundedOn],
  ["Kept", (s) => money(s.totalCents - s.refundedCents)],
  ["City", (s) => s.city],
  ["State", (s) => s.state],
  ["ZIP", (s) => s.zip],
  ["Stripe reference", (s) => s.stripe],
];

function cell(value: string | number) {
  let text = String(value);
  // Spreadsheets run cells that start with these as formulas, and customers type their own city.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** A spreadsheet file (CSV). The first character tells Excel that it's UTF-8. */
export const salesCsv = (sales: Sale[]) =>
  `﻿${[columns.map(([name]) => name), ...sales.map((s) => columns.map(([, value]) => value(s)))].map((row) => row.map(cell).join(",")).join("\r\n")}\r\n`;
