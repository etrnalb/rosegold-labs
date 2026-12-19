import "server-only";
import Stripe from "stripe";

let client: Stripe | null = null;

export function stripe() {
  if (!process.env.STRIPE_SECRET_KEY) {
    throw new Error("STRIPE_SECRET_KEY is not set. Copy .env.example to .env and add your Stripe test key.");
  }
  // fetch-based client: works on Cloudflare Workers as well as Node.
  client ??= new Stripe(process.env.STRIPE_SECRET_KEY, { httpClient: Stripe.createFetchHttpClient() });
  return client;
}

// Web Crypto signature check for webhooks (Workers have no Node crypto for the sync version).
export const webCrypto = Stripe.createSubtleCryptoProvider();

export const automaticTax = () => process.env.STRIPE_AUTOMATIC_TAX === "true";
