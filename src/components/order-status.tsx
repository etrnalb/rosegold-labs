const styles: Record<string, string> = {
  paid: "bg-blush text-rose-deep",
  fulfilled: "bg-emerald-100 text-emerald-800",
  refunded: "bg-ink/10 text-ink",
  needs_attention: "bg-amber-100 text-amber-900",
};
const labels: Record<string, string> = { paid: "Processing", fulfilled: "Shipped", refunded: "Refunded", needs_attention: "Needs attention" };

export function OrderStatus({ status, admin = false }: { status: string; admin?: boolean }) {
  // Customers see "Processing" instead of internal stock problems.
  const s = !admin && status === "needs_attention" ? "paid" : status;
  return <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${styles[s] ?? styles.paid}`}>{labels[s] ?? s}</span>;
}
