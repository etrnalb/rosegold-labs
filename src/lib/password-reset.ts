import "server-only";
import { db } from "./db";
import { hashPassword } from "./auth";
import { sendEmail } from "./email";
import { passwordChangedEmail, resetEmail } from "./email-templates";
import { absUrl } from "./seo";

const LINK_LASTS_MS = 60 * 60 * 1000;
const WAIT_BETWEEN_EMAILS_MS = 2 * 60 * 1000;

const hex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");

// Only the hash is stored, so someone who reads the database still can't use a link.
const hashToken = async (token: string) => hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token))));

/** Emails a reset link if the address has an account. The caller can't tell whether it did. */
export async function sendResetLink(email: string): Promise<void> {
  const user = await db.user.findUnique({ where: { email }, select: { id: true, email: true } });
  if (!user) return;
  const since = new Date(Date.now() - WAIT_BETWEEN_EMAILS_MS);
  if (await db.passwordReset.findFirst({ where: { userId: user.id, createdAt: { gt: since } }, select: { id: true } })) return;

  const token = hex(crypto.getRandomValues(new Uint8Array(32)));
  await db.passwordReset.deleteMany({ where: { userId: user.id } }); // a new link replaces older ones
  await db.passwordReset.create({ data: { userId: user.id, tokenHash: await hashToken(token), expiresAt: new Date(Date.now() + LINK_LASTS_MS) } });
  const sent = await sendEmail({ to: user.email, ...resetEmail(absUrl(`/reset-password?token=${token}`)) });
  if (!sent) await db.passwordReset.deleteMany({ where: { userId: user.id } }); // so they can try again right away
}

const findLink = async (token: string) =>
  db.passwordReset.findFirst({ where: { tokenHash: await hashToken(token), expiresAt: { gt: new Date() } }, select: { id: true, userId: true } });

/** Whether a link would still work. Doesn't use it up: mail scanners open links before people do. */
export const linkWorks = async (token: string) => Boolean(await findLink(token));

/** Uses a link up and sets the new password. Every device is logged out. Returns false if the link is no good. */
export async function resetPassword(token: string, password: string): Promise<boolean> {
  const link = await findLink(token);
  if (!link) return false;
  const passwordHash = await hashPassword(password);
  const used = await db.passwordReset.deleteMany({ where: { id: link.id } });
  if (used.count === 0) return false; // the same link was used at the same moment
  const user = await db.user.update({ where: { id: link.userId }, data: { passwordHash, sessionVersion: { increment: 1 } }, select: { email: true } });
  await sendEmail({ to: user.email, ...passwordChangedEmail() });
  return true;
}
