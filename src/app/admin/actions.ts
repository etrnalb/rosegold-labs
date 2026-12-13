"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";

const productSchema = z.object({
  name: z.string().trim().min(1).max(80),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Slug: lowercase letters, numbers and dashes only"),
  tagline: z.string().trim().min(1).max(140),
  description: z.string().trim().min(1).max(3000),
  notes: z.string().trim().max(200).default(""),
  price: z.coerce.number().min(0.5).max(1000),
  stock: z.coerce.number().int().min(0).max(100000),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Color must be a hex value like #e7a9a1"),
  imageUrl: z.union([z.literal(""), z.url().startsWith("https://", "Image URL must start with https://")]).default(""),
  sortOrder: z.coerce.number().int().default(0),
  active: z.literal("on").optional(),
});

export type FormState = { error?: string };

function revalidateStore() {
  revalidatePath("/", "layout");
}

export async function saveProduct(id: number | null, _: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = productSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues.map((i) => `${String(i.path[0])}: ${i.message}`).join(" · ") };
  const { price, active, imageUrl, ...rest } = parsed.data;
  const data = { ...rest, priceCents: Math.round(price * 100), active: active === "on", imageUrl: imageUrl || null };
  const clash = await db.product.findFirst({ where: { slug: data.slug, NOT: id ? { id } : undefined } });
  if (clash) return { error: "Another product already uses that slug." };
  if (id) await db.product.update({ where: { id }, data });
  else await db.product.create({ data });
  revalidateStore();
  redirect("/admin");
}

export async function adjustStock(form: FormData) {
  await requireAdmin();
  const id = Number(form.get("id"));
  const stock = Math.max(0, Math.floor(Number(form.get("stock"))));
  if (!Number.isInteger(id) || !Number.isFinite(stock)) return;
  await db.product.update({ where: { id }, data: { stock } });
  revalidateStore();
}

export async function toggleActive(form: FormData) {
  await requireAdmin();
  const id = Number(form.get("id"));
  const p = await db.product.findUnique({ where: { id } });
  if (!p) return;
  await db.product.update({ where: { id }, data: { active: !p.active } });
  revalidateStore();
}

export async function deleteProduct(form: FormData) {
  await requireAdmin();
  const id = Number(form.get("id"));
  await db.product.delete({ where: { id } });
  revalidateStore();
  redirect("/admin");
}

const statuses = ["paid", "fulfilled", "refunded", "needs_attention"] as const;

export async function setOrderStatus(form: FormData) {
  await requireAdmin();
  const id = Number(form.get("id"));
  const status = z.enum(statuses).safeParse(form.get("status"));
  if (!status.success) return;
  await db.order.update({ where: { id }, data: { status: status.data } });
  revalidatePath("/admin/orders");
}
