"use server";

import { z } from "zod";
import { db } from "@/lib/db";
import { ownerEmail, sendEmail } from "@/lib/email";
import { inquiryEmail } from "@/lib/email-templates";
import { allowRequest, TOO_MANY } from "@/lib/rate-limit";

const schema = z.object({
  name: z.string().trim().min(1, "Enter your name").max(100),
  business: z.string().trim().min(1, "Enter your business name").max(150),
  email: z.email("Enter a valid email").max(200),
  phone: z.string().trim().max(40).optional(),
  interest: z.enum(["wholesale", "private-label", "both"]),
  quantity: z.string().trim().min(1, "Roughly how many bars?").max(60),
  scents: z.string().trim().max(300).optional(),
  message: z.string().trim().max(3000).optional(),
});

// `typed` puts what was typed back in the form after a mistake.
type InquiryState = { ok?: boolean; error?: string; typed?: Record<string, string> };

export async function submitInquiry(_: InquiryState, form: FormData): Promise<InquiryState> {
  const typed = Object.fromEntries(Object.keys(schema.shape).map((k) => [k, String(form.get(k) ?? "")]));
  if (!(await allowRequest("forms"))) return { error: TOO_MANY, typed };
  // Honeypot: real people never see or fill this field.
  if (String(form.get("website") ?? "") !== "") return { ok: true };
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message, typed };
  const d = parsed.data;
  const inquiry = await db.wholesaleInquiry.create({
    data: { ...d, email: d.email.toLowerCase(), phone: d.phone || null, scents: d.scents || null, message: d.message || null },
  });
  await sendEmail({ to: ownerEmail(), replyTo: inquiry.email, ...inquiryEmail(inquiry) }); // it's saved in /admin/inquiries either way
  return { ok: true };
}
