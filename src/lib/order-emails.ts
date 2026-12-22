import "server-only";
import { db } from "./db";
import { ownerEmail, sendEmail } from "./email";
import { confirmationEmail, ownerOrderEmail, shippedEmail } from "./email-templates";

const load = (id: number) => db.order.findUnique({ where: { id }, include: { items: true } });

/** Runs one send. A problem with an email is logged and never gets in the way of the order itself. */
async function attempt(send: () => Promise<boolean>): Promise<boolean> {
  try {
    return await send();
  } catch (e) {
    console.error("Order email failed", e);
    return false;
  }
}

/** "We got your order", to the customer. The time it went out is saved, so the admin can show it. */
export const emailConfirmation = (orderId: number) =>
  attempt(async () => {
    const order = await load(orderId);
    if (!order?.email || !(await sendEmail({ to: order.email, ...confirmationEmail(order) }))) return false;
    await db.order.update({ where: { id: orderId }, data: { confirmationSentAt: new Date() } });
    return true;
  });

/** "New order", to the owner. Replying to it answers the customer. */
export const emailOwner = (orderId: number) =>
  attempt(async () => {
    const order = await load(orderId);
    return order ? sendEmail({ to: ownerEmail(), replyTo: order.email || undefined, ...ownerOrderEmail(order) }) : false;
  });

/** "It's on its way", to the customer. */
export const emailShipped = (orderId: number) =>
  attempt(async () => {
    const order = await load(orderId);
    if (!order?.email || !(await sendEmail({ to: order.email, ...shippedEmail(order) }))) return false;
    await db.order.update({ where: { id: orderId }, data: { shippedEmailSentAt: new Date() } });
    return true;
  });
