// Loaded into the store's server during tests (NODE_OPTIONS=--require). Stands in for Stripe and the email
// service, writes down every call, and refuses to call anything else, so a test can never charge a card
// or send a real email. Tests set the answers in TEST_STATE_FILE (see helpers/store.ts).
const fs = require("node:fs");

const realFetch = globalThis.fetch;
const state = () => JSON.parse(fs.readFileSync(process.env.TEST_STATE_FILE, "utf8"));
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "request-id": "req_test" } });

function stripe(method, url, body) {
  const s = state();
  const id = url.pathname.split("/").pop();
  if (s.stripeError) return json({ error: { type: "invalid_request_error", message: s.stripeError } }, 400);
  switch (`${method} ${url.pathname.replace(/\/(cs|cus)_[^/]+$/, "/:id")}`) {
    case "POST /v1/customers":
      return json({ id: "cus_test_new", object: "customer" });
    case "GET /v1/customers/:id":
      return json({ id, object: "customer", shipping: null, ...s.customers?.[id] });
    case "POST /v1/checkout/sessions":
      return json({ id: "cs_test_new", object: "checkout.session", url: body.success_url.replace("{CHECKOUT_SESSION_ID}", "cs_test_new") });
    case "GET /v1/checkout/sessions/:id":
      return s.sessions?.[id] ? json({ id, object: "checkout.session", mode: "payment", ...s.sessions[id] }) : json({ error: { type: "invalid_request_error", message: "No such checkout.session" } }, 404);
    case "GET /v1/invoice_payments": {
      const invoice = s.invoicePayments?.[url.searchParams.get("payment[payment_intent]")];
      return json({ object: "list", url: url.pathname, has_more: false, data: invoice ? [{ id: "inpay_test", object: "invoice_payment", invoice }] : [] });
    }
    case "POST /v1/billing_portal/sessions":
      return json({ id: "bps_test", object: "billing_portal.session", url: `${body.return_url}?portal=opened` });
  }
  return json({ error: { type: "invalid_request_error", message: `The fake Stripe has no answer for ${method} ${url.pathname}` } }, 404);
}

globalThis.fetch = async function fakeFetch(input, init) {
  const url = new URL(typeof input === "string" || input instanceof URL ? input : input.url);
  if (["localhost", "127.0.0.1"].includes(url.hostname)) return realFetch(input, init);
  const method = (init?.method ?? "GET").toUpperCase();
  const headers = Object.fromEntries(new Headers(init?.headers));
  const service = { "api.stripe.com": "stripe", "api.resend.com": "email" }[url.hostname];
  if (!service) throw new Error(`Tests don't call the internet: ${url}`);
  const text = init?.body ? await new Response(init.body).text() : ""; // text from Node, a stream from Cloudflare's engine
  const body = service === "email" ? JSON.parse(text) : Object.fromEntries(new URLSearchParams(text));
  fs.appendFileSync(process.env.TEST_CALLS_FILE, `${JSON.stringify({ service, method, path: url.pathname + url.search, headers, body })}\n`);
  if (service === "stripe") return stripe(method, url, body);
  // Like Resend: no User-Agent, no email.
  if (!headers["user-agent"]) return json({ name: "forbidden", message: "Missing User-Agent header" }, 403);
  const { emailError } = state();
  return emailError ? json({ name: emailError, message: "refused by the fake email service" }, 422) : json({ id: "email_test" });
};
