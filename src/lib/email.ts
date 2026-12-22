import "server-only";
import { store } from "./config";
import { isStaging } from "./seo";

export type Email = { to: string; subject: string; html: string; text: string; replyTo?: string };

/** Emails need RESEND_API_KEY and EMAIL_FROM. Until they're set, pages don't promise any. */
export const emailReady = () => Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);

/** Where new orders and wholesale inquiries are announced. */
export const ownerEmail = () => process.env.OWNER_EMAIL || store.supportEmail;

/** Sends one email through Resend. Never throws: returns false, and logs why, when it can't be sent. */
export async function sendEmail(email: Email): Promise<boolean> {
  if (!emailReady()) return false;
  // Subjects can contain what someone typed (a shop's name), so keep them to one line.
  const subject = `${isStaging ? "[Test store] " : ""}${email.subject}`.replace(/\s+/g, " ").trim();
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
        "User-Agent": "rose-gold-labs-store", // Resend refuses requests without one, and Workers don't add it
      },
      body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [email.to], reply_to: email.replyTo ?? store.supportEmail, subject, html: email.html, text: email.text }),
      signal: AbortSignal.timeout(6_000), // Stripe waits for the order emails, but not for long
      cache: "no-store",
    });
    if (res.ok) return true;
    const error = (await res.json().catch(() => null)) as { name?: string; message?: string } | null;
    console.error(`Email not sent, ${res.status} ${error?.name ?? ""}: ${error?.message ?? ""} (${subject})`);
  } catch (e) {
    console.error(`Email not sent, ${e instanceof Error ? e.message : "unknown error"} (${subject})`);
  }
  return false;
}
