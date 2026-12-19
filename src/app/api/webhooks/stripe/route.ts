import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { stripe, webCrypto } from "@/lib/stripe";
import { handleCheckoutCompleted, handleInvoicePaid, handleRefund } from "@/lib/fulfillment";

export async function POST(req: Request) {
  const sig = req.headers.get("stripe-signature");
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!sig || !secret) return NextResponse.json({ error: "Missing signature" }, { status: 400 });

  let event: Stripe.Event;
  try {
    event = await stripe().webhooks.constructEventAsync(await req.text(), sig, secret, undefined, webCrypto);
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded":
        await handleCheckoutCompleted(event.data.object);
        break;
      case "invoice.paid":
        await handleInvoicePaid(event.data.object);
        break;
      case "charge.refunded":
        await handleRefund(event.data.object);
        break;
    }
  } catch (err) {
    console.error(`Webhook ${event.type} failed`, err);
    return NextResponse.json({ error: "Handler failed" }, { status: 500 }); // Stripe will retry
  }
  return NextResponse.json({ received: true });
}
