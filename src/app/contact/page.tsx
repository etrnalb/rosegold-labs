import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import Link from "next/link";
import { store } from "@/lib/config";

export const metadata: Metadata = pageMeta({
  title: "Contact",
  description: `Questions about an order, a scent or an ingredient? Email ${store.name}. We read every message.`,
  path: "/contact",
});

export default function Contact() {
  return (
    <section className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <h1 className="font-display text-5xl">Contact us</h1>
      <p className="mt-4 text-muted">Questions about an order, a scent or an ingredient? We read every message.</p>
      <div className="mt-10 grid gap-4 sm:grid-cols-2">
        <a href={`mailto:${store.supportEmail}`} className="rounded-3xl border border-ink/10 bg-white/70 p-7 hover:border-rose">
          <p className="label">Email</p>
          <p className="font-display text-xl break-all">{store.supportEmail}</p>
        </a>
        <Link href="/wholesale" className="rounded-3xl border border-ink/10 bg-white/70 p-7 hover:border-rose">
          <p className="label">Shops &amp; spas</p>
          <p className="font-display text-xl">Wholesale inquiry form →</p>
        </Link>
      </div>
      <div className="mt-10 rounded-3xl bg-blush/60 p-7 text-sm leading-relaxed">
        <p className="font-semibold">Product reactions</p>
        <p className="mt-1 text-muted">
          If you experience irritation or any other reaction after using one of our products, stop using it and email us at{" "}
          <a href={`mailto:${store.supportEmail}`} className="text-rose-deep underline">{store.supportEmail}</a> with your order details. We keep
          records of every report. For a serious reaction, contact a doctor first.
        </p>
      </div>
      <p className="mt-8 text-sm text-muted">{store.name} · {store.location}</p>
    </section>
  );
}
