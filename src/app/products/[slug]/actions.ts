"use server";

import { revalidatePath } from "next/cache";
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

export async function submitReview(_: unknown, form: FormData): Promise<{ ok?: boolean; error?: string }> {
  if (!(await allowRequest("forms"))) return { error: TOO_MANY };
  const user = await currentUser();
  if (!user) return { error: "Please log in to leave a review." };
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "Add a star rating, a short title, and at least 10 characters." };
  const { productId, rating, title, body } = parsed.data;
  const product = await db.product.findUnique({ where: { id: productId }, select: { slug: true } });
  if (!product) return { error: "Product not found." };
  await db.review.upsert({
    where: { productId_userId: { productId, userId: user.id } },
    update: { rating, title, body },
    create: { productId, userId: user.id, rating, title, body },
  });
  revalidatePath(`/products/${product.slug}`);
  return { ok: true };
}
