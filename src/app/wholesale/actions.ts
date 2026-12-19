"use server";

import { z } from "zod";
import { db } from "@/lib/db";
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

type InquiryState = { ok?: boolean; error?: string };

export async function submitInquiry(_: InquiryState, form: FormData): Promise<InquiryState> {
  if (!(await allowRequest("forms"))) return { error: TOO_MANY };
  // Honeypot: real people never see or fill this field.
  if (String(form.get("website") ?? "") !== "") return { ok: true };
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  await db.wholesaleInquiry.create({
    data: { ...d, email: d.email.toLowerCase(), phone: d.phone || null, scents: d.scents || null, message: d.message || null },
  });
  return { ok: true };
}
