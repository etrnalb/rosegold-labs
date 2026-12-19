import "server-only";
import { headers } from "next/headers";
import { getCloudflareContext } from "@opennextjs/cloudflare";

// Per-IP limits using Cloudflare's rate-limiting bindings (see wrangler.jsonc):
//   auth: 5 tries a minute (log in, sign up)   forms: 10 a minute (reviews, wholesale, checkout)
// Off when not running on Cloudflare (next dev, preview build).
export const TOO_MANY = "Too many attempts. Please wait a minute and try again.";

export async function allowRequest(kind: "auth" | "forms"): Promise<boolean> {
  let limiter: RateLimit | undefined;
  try {
    const env = getCloudflareContext().env as CloudflareEnv;
    limiter = kind === "auth" ? env.AUTH_LIMITER : env.FORM_LIMITER;
  } catch {
    return true;
  }
  if (!limiter) return true;
  const ip = (await headers()).get("cf-connecting-ip") ?? "unknown";
  const { success } = await limiter.limit({ key: `${kind}:${ip}` });
  return success;
}
