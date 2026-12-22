import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { stripe } from "@/lib/stripe";
import { siteUrl } from "@/lib/config";

// Sends a signed-in customer to Stripe's billing portal to cancel a subscription or change their card.
export async function POST() {
  const user = await currentUser();
  if (!user) return NextResponse.redirect(`${siteUrl()}/login?next=/account`, 303);
  if (!user.stripeCustomerId) return NextResponse.redirect(`${siteUrl()}/account`, 303);
  try {
    const portal = await stripe().billingPortal.sessions.create({ customer: user.stripeCustomerId, return_url: `${siteUrl()}/account` });
    return NextResponse.redirect(portal.url, 303);
  } catch (e) {
    // Most likely the portal hasn't been saved in the Stripe dashboard yet (docs/go-live.md).
    console.error("Couldn't open the billing portal", e);
    return NextResponse.redirect(`${siteUrl()}/account?billing=unavailable`, 303);
  }
}
