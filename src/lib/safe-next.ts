const HERE = "https://this-site.invalid";

/**
 * Where to send someone after they log in: only ever a page on this site.
 * Browsers also read "/\evil.com", "/<tab>/evil.com" and "/..//evil.com" as another site, so the
 * address is worked out the way a browser would do it before it's trusted.
 */
export function safeNext(value: unknown, fallback = "/account"): string {
  if (typeof value !== "string" || !value.startsWith("/")) return fallback;
  let url: URL;
  try {
    url = new URL(value, HERE);
  } catch {
    return fallback;
  }
  if (url.origin !== HERE || url.pathname.startsWith("//")) return fallback;
  return url.pathname + url.search + url.hash;
}
