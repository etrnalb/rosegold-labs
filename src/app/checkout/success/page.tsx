import Link from "next/link";
import { currentUser } from "@/lib/auth";
import { store } from "@/lib/config";
import { emailReady } from "@/lib/email";
import { pageMeta } from "@/lib/seo";
import { stripe } from "@/lib/stripe";
import { ClearCart } from "./clear-cart";

export const metadata = pageMeta({ title: "Your order", noindex: true });

/** The finished checkout behind this page's address, or null. Only Stripe's answer counts. */
async function finishedCheckout(id: unknown) {
  if (typeof id !== "string" || !id.startsWith("cs_")) return null;
  try {
    const s = await stripe().checkout.sessions.retrieve(id);
    if (s.status !== "complete") return null;
    // Bank payments can take days to go through; the order is recorded when they do.
    return { email: s.customer_details?.email ?? null, subscription: s.mode === "subscription", pending: s.payment_status === "unpaid" };
  } catch {
    return null; // not a real checkout
  }
}

export default async function Success({ searchParams }: PageProps<"/checkout/success">) {
  const [order, user] = await Promise.all([finishedCheckout((await searchParams).session_id), currentUser()]);

  if (!order)
    return (
      <section className="mx-auto max-w-xl px-4 py-24 text-center sm:px-6">
        <h1 className="font-display text-4xl">We can&apos;t find a finished order here.</h1>
        <p className="mt-4 text-muted">
          If you haven&apos;t paid yet, your cart is still saved. If you have, email{" "}
          <a href={`mailto:${store.supportEmail}`} className="text-rose-deep underline">{store.supportEmail}</a> and we&apos;ll look it up.
        </p>
        <Link href="/shop" className="btn-primary mt-8">Back to the shop</Link>
      </section>
    );

  const emails = emailReady();
  return (
    <section className="mx-auto max-w-xl px-4 py-24 text-center sm:px-6">
      <ClearCart />
      <p className="rosegold-text font-display text-6xl">Thank you!</p>
      <h1 className="mt-4 font-display text-3xl">{order.pending ? "We got your order." : "Your order is confirmed."}</h1>
      <p className="mt-4 text-muted">
        {order.pending && "Your bank is still processing the payment. We'll start on your order as soon as it goes through. "}
        {emails && !order.pending && order.email && <>A confirmation is on its way to <strong>{order.email}</strong>. </>}
        {emails && "We'll email you again when it ships."}
        {order.subscription && " You can cancel your subscription any time from your account."}
      </p>
      <div className="mt-8 flex justify-center gap-3">
        {user && <Link href="/account" className="btn-primary">View my orders</Link>}
        <Link href="/shop" className="btn-outline">Keep shopping</Link>
      </div>
    </section>
  );
}
