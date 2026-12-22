import { formatMoney, store } from "./config";
import { tracking } from "./carriers";
import { absUrl } from "./seo";

// The words of every email. Each is written once as blocks and turned into both HTML and plain text.
// Blocks are plain text: anything a customer typed is escaped here, in one place.

type Block = string | { heading: string } | { rows: [string, string][] } | { button: string; url: string };
type Message = { subject: string; html: string; text: string };

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const lines = (s: string) => escapeHtml(s).replace(/\n/g, "<br>");

function toHtml(b: Block, i: number) {
  if (typeof b === "string") return `<p style="margin:0 0 16px;line-height:1.6">${lines(b)}</p>`;
  if ("heading" in b) return `<h2 style="margin:${i ? 24 : 0}px 0 8px;font-size:16px">${lines(b.heading)}</h2>`;
  if ("button" in b)
    return `<p style="margin:0 0 20px"><a href="${escapeHtml(b.url)}" style="display:inline-block;background:#2a1f1d;color:#fbf6f1;padding:12px 24px;border-radius:999px;text-decoration:none;font-weight:600">${lines(b.button)}</a></p>`;
  const row = ([l, r]: [string, string]) =>
    `<tr${l === "Total" ? ' style="font-weight:600"' : ""}><td style="padding:6px 12px 6px 0;vertical-align:top">${lines(l)}</td><td style="padding:6px 0;text-align:right;white-space:nowrap;vertical-align:top">${lines(r)}</td></tr>`;
  return `<table role="presentation" style="width:100%;border-collapse:collapse;margin:0 0 16px">${b.rows.map(row).join("")}</table>`;
}

function toText(b: Block) {
  if (typeof b === "string") return b;
  if ("heading" in b) return b.heading.toUpperCase();
  if ("button" in b) return `${b.button}: ${b.url}`;
  return b.rows.map(([l, r]) => [l.replace(/\n([^]*)/, " ($1)"), r].filter(Boolean).join(": ")).join("\n");
}

function message(subject: string, blocks: Block[], footer = `${store.name} · ${store.location} · ${store.supportEmail}`): Message {
  return {
    subject,
    text: `${blocks.map(toText).join("\n\n")}\n\n${footer}\n`,
    html: `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(subject)}</title></head><body style="margin:0;background:#fbf6f1;color:#2a1f1d;font-family:Helvetica,Arial,sans-serif;font-size:15px"><div style="max-width:560px;margin:0 auto;padding:32px 20px"><p style="margin:0 0 16px;font-family:Georgia,serif;font-size:22px;color:#8e4b55">${escapeHtml(store.name)}</p><div style="background:#ffffff;border-radius:16px;padding:28px 28px 12px">${blocks.map(toHtml).join("")}</div><p style="margin:16px 0 0;font-size:12px;color:#6e5d58">${escapeHtml(footer)}</p></div></body></html>`,
  };
}

export type EmailOrder = {
  id: number;
  email: string;
  isSubscription: boolean;
  status: string;
  subtotalCents: number;
  discountCents: number;
  shippingCents: number;
  taxCents: number;
  totalCents: number;
  shippingName: string | null;
  shippingAddress: string | null;
  carrier: string | null;
  trackingNumber: string | null;
  note: string | null;
  items: { name: string; quantity: number; unitCents: number; details: string | null }[];
};

type Address = { line1?: string | null; line2?: string | null; city?: string | null; state?: string | null; postal_code?: string | null };

/** The address as printed on a label, one line per row. */
export function addressLines(order: { shippingName: string | null; shippingAddress: string | null }) {
  const a: Address = order.shippingAddress ? JSON.parse(order.shippingAddress) : {};
  const cityLine = [a.city, [a.state, a.postal_code].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  return [order.shippingName, a.line1, a.line2, cityLine].filter((x): x is string => Boolean(x));
}

const itemRows = (order: EmailOrder): [string, string][] =>
  order.items.map((i) => [`${i.quantity} × ${i.name}${i.details ? `\n${i.details}` : ""}`, formatMoney(i.unitCents * i.quantity)]);

const totalRows = (o: EmailOrder): [string, string][] => [
  ["Subtotal", formatMoney(o.subtotalCents)],
  ...(o.discountCents ? [["Discount", `−${formatMoney(o.discountCents)}`] as [string, string]] : []),
  ["Shipping", o.shippingCents ? formatMoney(o.shippingCents) : "Free"],
  ...(o.taxCents ? [["Sales tax", formatMoney(o.taxCents)] as [string, string]] : []),
  ["Total", formatMoney(o.totalCents)],
];

const firstName = (name: string | null) => name?.trim().split(/\s+/)[0] || null;

/** To the customer, as soon as they've paid. */
export function confirmationEmail(order: EmailOrder): Message {
  const name = firstName(order.shippingName);
  const address = addressLines(order);
  return message(`Order #${order.id} confirmed`, [
    `Thank you${name ? `, ${name}` : ""}! We got your order and we'll email you again when it ships.`,
    { heading: `Order #${order.id}` },
    { rows: [...itemRows(order), ...totalRows(order)] },
    ...(address.length ? [{ heading: "Shipping to" }, address.join("\n")] : []),
    ...(order.isSubscription
      ? [`This is a delivery from your subscription. You can cancel it or change your card any time from your account: ${absUrl("/account")}\nTo skip or change a delivery, reply to this email.`]
      : []),
    "Questions? Just reply to this email.",
  ]);
}

/** To the owner, so nobody has to keep checking the admin. */
export function ownerOrderEmail(order: EmailOrder): Message {
  const attention = order.status === "needs_attention";
  return message(`${attention ? "Needs a look: order" : "New order"} #${order.id}, ${formatMoney(order.totalCents)}`, [
    ...(attention && order.note ? [`This order needs your attention before it ships. ${order.note}`] : []),
    { heading: `${order.isSubscription ? "Subscription order" : "Order"} #${order.id}` },
    { rows: [...itemRows(order), ...totalRows(order)] },
    { heading: "Ship to" },
    [...addressLines(order), order.email].join("\n"),
    { button: "Open orders", url: absUrl("/admin/orders") },
    "Mark it shipped there and the customer gets the tracking email.",
  ]);
}

/** To the customer, when the owner marks the order shipped. */
export function shippedEmail(order: EmailOrder): Message {
  const name = firstName(order.shippingName);
  const t = tracking(order);
  return message(`Order #${order.id} is on its way`, [
    `Good news${name ? `, ${name}` : ""}! Your order is on its way${t.name ? ` with ${t.name}` : ""}.`,
    ...(t.number ? [`Tracking number: ${t.number}`] : []),
    ...(t.url ? [{ button: "Track your package", url: t.url }] : []),
    { heading: "In the box" },
    { rows: order.items.map((i): [string, string] => [`${i.quantity} × ${i.name}${i.details ? `\n${i.details}` : ""}`, ""]) },
    "Lotion bars can soften in hot weather. If yours arrives soft, close the tin and put it in the fridge for about 15 minutes and it will firm right back up.",
    "Questions? Just reply to this email.",
  ]);
}

/** To the owner, when a shop fills in the wholesale form. Replying answers the shop. */
export function inquiryEmail(q: { name: string; business: string; email: string; phone: string | null; interest: string; quantity: string; scents: string | null; message: string | null }): Message {
  const interest = { wholesale: "Wholesale", "private-label": "Private label", both: "Wholesale and private label" }[q.interest] ?? q.interest;
  const rows: [string, string][] = [["Shop", q.business], ["Name", q.name], ["Email", q.email], ["Interested in", interest], ["Quantity", q.quantity]];
  if (q.phone) rows.push(["Phone", q.phone]);
  if (q.scents) rows.push(["Scents and sizes", q.scents]);
  return message(`Wholesale inquiry: ${q.business}`, [
    "A shop filled in the wholesale form. Reply to this email to answer them.",
    rows.map(([l, r]) => `${l}: ${r}`).join("\n"),
    ...(q.message ? [{ heading: "Message" }, q.message] : []),
    { button: "Open inquiries", url: absUrl("/admin/inquiries") },
  ]);
}

/** To someone who forgot their password. `url` works once, for an hour. */
export function resetEmail(url: string): Message {
  return message(`Reset your ${store.name} password`, [
    `Someone asked to reset the password for your ${store.name} account. If it was you, choose a new one here:`,
    { button: "Choose a new password", url },
    "The link works once and stops working after an hour.",
    "If it wasn't you, ignore this email. Your password hasn't changed.",
  ]);
}

/** To the account's owner after a reset, in case it wasn't them. */
export function passwordChangedEmail(): Message {
  return message(`Your ${store.name} password was changed`, [
    `The password for your ${store.name} account was just changed, and every device was logged out.`,
    `If this wasn't you, reset it now and let us know by replying to this email: ${absUrl("/forgot-password")}`,
  ]);
}
