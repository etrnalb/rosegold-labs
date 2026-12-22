import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { formatMoney } from "@/lib/config";
import { shopDate } from "@/lib/dates";
import { commonPeriods, readPeriod, totals, type SalesTotals } from "@/lib/sales";
import { salesIn } from "@/lib/sales-data";
import { automaticTax } from "@/lib/stripe";

const columns: [string, (t: SalesTotals) => string | number][] = [
  ["Orders", (t) => t.orders],
  ["Items", (t) => formatMoney(t.itemsCents - t.discountCents)],
  ["Shipping", (t) => formatMoney(t.shippingCents)],
  ["Sales tax collected", (t) => formatMoney(t.taxCents)],
  ["Total paid", (t) => formatMoney(t.totalCents)],
  ["Refunded", (t) => formatMoney(t.refundedCents)],
  ["Kept", (t) => formatMoney(t.totalCents - t.refundedCents)],
];

export default async function Sales({ searchParams }: PageProps<"/admin/sales">) {
  await requireAdmin();
  const today = shopDate(new Date());
  const period = readPeriod(await searchParams, today);
  const { all, byState } = totals(await salesIn(period));
  const link = (path: string, p: { from: string; to: string }) => `${path}?from=${p.from}&to=${p.to}`;
  return (
    <>
      <h1 className="font-display text-2xl">Sales for taxes</h1>
      <p className="mt-1 max-w-2xl text-sm text-muted">
        Orders placed on this website, by the day they were paid. Festival, shop and invoice sales aren&apos;t in here. The file has no customer names, emails or
        street addresses, so it can go straight to a bookkeeper.
      </p>
      {!automaticTax() && (
        <p className="mt-4 max-w-2xl rounded-2xl bg-amber-50 p-4 text-sm text-amber-900">
          <strong>The store isn&apos;t collecting sales tax.</strong> Ask a bookkeeper what you need to collect, then turn on Stripe Tax (docs/go-live.md).
        </p>
      )}

      <nav aria-label="Periods" className="mt-6 flex flex-wrap gap-2 text-sm font-semibold">
        {commonPeriods(today).map((p) => {
          const current = p.from === period.from && p.to === period.to;
          return (
            <Link key={p.label} href={link("/admin/sales", p)} aria-current={current ? "page" : undefined} className={`rounded-full border px-4 py-2 ${current ? "border-ink bg-ink text-cream" : "border-ink/15 bg-white hover:border-ink"}`}>
              {p.label}
            </Link>
          );
        })}
      </nav>
      <form key={`${period.from}-${period.to}`} className="mt-4 flex flex-wrap items-end gap-3">
        <div><label className="label" htmlFor="from">From</label><input id="from" name="from" type="date" required defaultValue={period.from} className="input w-auto py-2" /></div>
        <div><label className="label" htmlFor="to">To</label><input id="to" name="to" type="date" required defaultValue={period.to} className="input w-auto py-2" /></div>
        <button className="btn-outline px-5 py-2">Show</button>
      </form>

      <div className="mt-6 overflow-x-auto rounded-2xl border border-ink/10 bg-white">
        <table className="w-full text-sm">
          <thead className="border-b border-ink/10 text-left text-xs tracking-wider text-muted uppercase">
            <tr><th className="p-4">Shipped to</th>{columns.map(([name]) => <th key={name} className="p-4 text-right">{name}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-ink/5">
            {byState.map(([state, t]) => (
              <tr key={state}><th scope="row" className="p-4 text-left font-normal">{state}</th>{columns.map(([name, value]) => <td key={name} className="p-4 text-right">{value(t)}</td>)}</tr>
            ))}
            <tr className="font-semibold"><th scope="row" className="p-4 text-left">All</th>{columns.map(([name, value]) => <td key={name} className="p-4 text-right">{value(all)}</td>)}</tr>
          </tbody>
        </table>
      </div>
      {/* A plain link: this is a file to download, not a page to move to. */}
      <a href={link("/admin/sales/export", period)} className="btn-primary mt-6">Download for a spreadsheet (CSV)</a>
      <p className="mt-3 max-w-2xl text-xs text-muted">Refunds show on the day of the original order, with the refund date next to them.</p>
    </>
  );
}
