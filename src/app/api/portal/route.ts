import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { stripe } from "@/lib/stripe";
import { siteUrl } from "@/lib/config";

// Sends a signed-in customer to Stripe's billing portal to skip, change or cancel subscriptions.
export async function POST() {
  const user = await currentUser();
  if (!user) return NextResponse.redirect(`${siteUrl()}/login?next=/account`, 303);
  if (!user.stripeCustomerId) return NextResponse.redirect(`${siteUrl()}/account`, 303);
  const portal = await stripe().billingPortal.sessions.create({
    customer: user.stripeCustomerId,
    return_url: `${siteUrl()}/account`,
  });
  return NextResponse.redirect(portal.url, 303);
}
