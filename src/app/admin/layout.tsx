import Link from "next/link";
import { requireAdmin } from "@/lib/auth";

export const metadata = { title: "Admin", robots: { index: false } };

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  await requireAdmin(); // keeps the menu private; every page also checks for itself (see requireAdmin)
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-ink/10 pb-5">
        <p className="font-display text-3xl">Admin</p>
        <nav aria-label="Admin" className="flex flex-wrap items-center gap-2 text-sm font-semibold">
          <Link href="/admin" className="rounded-full px-4 py-2 hover:bg-blush">Products &amp; stock</Link>
          <Link href="/admin/orders" className="rounded-full px-4 py-2 hover:bg-blush">Orders</Link>
          <Link href="/admin/inquiries" className="rounded-full px-4 py-2 hover:bg-blush">Wholesale inquiries</Link>
          <Link href="/admin/reviews" className="rounded-full px-4 py-2 hover:bg-blush">Reviews</Link>
          <Link href="/admin/sales" className="rounded-full px-4 py-2 hover:bg-blush">Sales</Link>
          <Link href="/admin/products/new" className="btn-primary px-4 py-2">+ New product</Link>
        </nav>
      </div>
      <div className="mt-8">{children}</div>
    </div>
  );
}
