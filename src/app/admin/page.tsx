import Link from "next/link";
import { db } from "@/lib/db";
import { formatMoney } from "@/lib/config";
import { ProductArt } from "@/components/product-art";
import { adjustStock, toggleActive } from "./actions";

export default async function AdminProducts() {
  const [products, attention, paid, inquiries] = await Promise.all([
    db.product.findMany({ orderBy: [{ sortOrder: "asc" }, { id: "asc" }], include: { variants: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }] } } }),
    db.order.count({ where: { status: "needs_attention" } }),
    db.order.count({ where: { status: "paid" } }),
    db.wholesaleInquiry.count({ where: { status: "new" } }),
  ]);
  const live = products.filter((p) => p.active).flatMap((p) => p.variants);
  const out = live.filter((v) => v.stock === 0).length;
  const low = live.filter((v) => v.stock > 0 && v.stock <= 5).length;

  const stats = [
    { label: "Orders to ship", value: paid, href: "/admin/orders" },
    { label: "Need attention", value: attention, href: "/admin/orders" },
    { label: "New wholesale inquiries", value: inquiries, href: "/admin/inquiries" },
    { label: "Sizes out / low (≤5)", value: `${out} / ${low}` },
  ];

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => {
          const inner = (
            <>
              <p className="text-xs font-semibold tracking-wider text-muted uppercase">{s.label}</p>
              <p className="mt-1 font-display text-3xl">{s.value}</p>
            </>
          );
          return s.href ? (
            <Link key={s.label} href={s.href} className="rounded-2xl border border-ink/10 bg-white p-5 hover:border-rose">{inner}</Link>
          ) : (
            <div key={s.label} className="rounded-2xl border border-ink/10 bg-white p-5">{inner}</div>
          );
        })}
      </div>

      <div className="mt-8 overflow-x-auto rounded-2xl border border-ink/10 bg-white">
        <table className="w-full text-sm">
          <thead className="border-b border-ink/10 text-left text-xs tracking-wider text-muted uppercase">
            <tr>
              <th className="p-4">Product</th>
              <th className="p-4">Sizes · price · stock</th>
              <th className="p-4">Status</th>
              <th className="p-4" />
            </tr>
          </thead>
          <tbody className="divide-y divide-ink/5">
            {products.map((p) => (
              <tr key={p.id} className={p.active ? "" : "opacity-50"}>
                <td className="p-4 align-top">
                  <div className="flex items-center gap-3">
                    <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg">
                      <ProductArt color={p.color} name={p.name} imageUrl={p.imageUrl} />
                    </div>
                    <div>
                      <p className="font-semibold">{p.name}</p>
                      <p className="text-xs text-muted">/{p.slug}</p>
                    </div>
                  </div>
                </td>
                <td className="p-4">
                  <div className="space-y-2">
                    {p.variants.map((v) => (
                      <form key={v.id} action={adjustStock} className="flex items-center gap-2">
                        <input type="hidden" name="id" value={v.id} />
                        <span className="w-14 font-semibold">{v.label}</span>
                        <span className="w-16 text-muted">{formatMoney(v.priceCents)}</span>
                        <input
                          name="stock"
                          type="number"
                          min={0}
                          defaultValue={v.stock}
                          className={`input max-w-24 py-2 ${v.stock === 0 ? "border-red-300 text-red-700" : v.stock <= 5 ? "border-amber-300" : ""}`}
                          aria-label={`Stock for ${p.name} ${v.label}`}
                        />
                        <button className="rounded-full border border-ink/15 px-3 py-2 text-xs font-semibold hover:border-ink">Save</button>
                      </form>
                    ))}
                  </div>
                </td>
                <td className="p-4 align-top">
                  <form action={toggleActive}>
                    <input type="hidden" name="id" value={p.id} />
                    <button className={`rounded-full px-3 py-1 text-xs font-semibold ${p.active ? "bg-emerald-100 text-emerald-800" : "bg-ink/10"}`}>
                      {p.active ? "Live" : "Hidden"}
                    </button>
                  </form>
                </td>
                <td className="p-4 text-right align-top">
                  <Link href={`/admin/products/${p.id}`} className="font-semibold text-rose-deep underline">Edit</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
