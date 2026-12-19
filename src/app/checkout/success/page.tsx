import Link from "next/link";
import { stripe } from "@/lib/stripe";
import { ClearCart } from "./clear-cart";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({ title: "Order confirmed", noindex: true });

export default async function Success({ searchParams }: PageProps<"/checkout/success">) {
  const { session_id } = await searchParams;
  let email: string | null = null;
  let isSub = false;
  if (typeof session_id === "string" && session_id.startsWith("cs_")) {
    try {
      const s = await stripe().checkout.sessions.retrieve(session_id);
      if (s.status === "complete") {
        email = s.customer_details?.email ?? null;
        isSub = s.mode === "subscription";
      }
    } catch {
      /* invalid session id: show generic message */
    }
  }
  return (
    <section className="mx-auto max-w-xl px-4 py-24 text-center sm:px-6">
      <ClearCart />
      <p className="rosegold-text font-display text-6xl">Thank you!</p>
      <h1 className="mt-4 font-display text-3xl">Your order is confirmed.</h1>
      <p className="mt-4 text-muted">
        {email ? <>A receipt is on its way to <strong>{email}</strong>. </> : null}
        We&apos;ll email tracking as soon as your order ships.
        {isSub && " Manage your subscription anytime from your account."}
      </p>
      <div className="mt-8 flex justify-center gap-3">
        <Link href="/account" className="btn-primary">View my orders</Link>
        <Link href="/shop" className="btn-outline">Keep shopping</Link>
      </div>
    </section>
  );
}
