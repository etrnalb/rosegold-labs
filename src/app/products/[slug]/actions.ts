"use server";

import { z } from "zod";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { allowRequest, TOO_MANY } from "@/lib/rate-limit";

const schema = z.object({
  productId: z.coerce.number().int().positive(),
  rating: z.coerce.number().int().min(1).max(5),
  title: z.string().trim().min(2).max(80),
  body: z.string().trim().min(10).max(2000),
});

type ReviewState = { ok?: boolean; error?: string; typed?: { title: string; body: string } };

/** Saves a review for the owner to approve (/admin/reviews). Changing one sends it back for approval. */
export async function submitReview(_: ReviewState, form: FormData): Promise<ReviewState> {
  const typed = { title: String(form.get("title") ?? ""), body: String(form.get("body") ?? "") };
  if (!(await allowRequest("forms"))) return { error: TOO_MANY, typed };
  const user = await currentUser();
  if (!user) return { error: "Please log in to leave a review.", typed };
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "Add a star rating, a short title, and at least 10 characters.", typed };
  const { productId, rating, title, body } = parsed.data;
  const product = await db.product.findUnique({ where: { id: productId, active: true }, select: { id: true } });
  if (!product) return { error: "Product not found.", typed };
  await db.review.upsert({
    where: { productId_userId: { productId, userId: user.id } },
    update: { rating, title, body, approved: false },
    create: { productId, userId: user.id, rating, title, body },
  });
  return { ok: true };
}
