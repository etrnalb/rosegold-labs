"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";

const variantSchema = z.object({
  id: z.number().int().positive().optional(),
  label: z.string().trim().min(1, "Each size needs a label").max(30),
  price: z.number().min(0.5, "Price must be at least $0.50").max(1000),
  stock: z.number().int().min(0).max(100000),
  bundleEligible: z.boolean(),
});

const productSchema = z.object({
  name: z.string().trim().min(1).max(80),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Slug: lowercase letters, numbers and dashes only"),
  category: z.enum(["lotion-bar", "lip-balm"]),
  tagline: z.string().trim().min(1).max(140),
  description: z.string().trim().min(1).max(3000),
  notes: z.string().trim().max(200).default(""),
  ingredients: z.string().trim().max(1000).default(""),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Color must be a hex value like #e7a9a1"),
  imageUrl: z
    .string()
    .trim()
    .refine((v) => v === "" || v.startsWith("https://") || /^\/images\/[\w.-]+$/.test(v), "Photo must be an https:// URL or /images/<file>")
    .default(""),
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
  let variantsRaw: unknown;
  try {
    variantsRaw = JSON.parse(String(form.get("variants") ?? "[]"));
  } catch {
    return { error: "Sizes could not be read. Reload and try again." };
  }
  const variants = z.array(variantSchema).min(1, "Add at least one size").max(10).safeParse(variantsRaw);
  if (!variants.success) return { error: variants.error.issues[0].message };

  const { active, imageUrl, ...rest } = parsed.data;
  const data = { ...rest, active: active === "on", imageUrl: imageUrl || null };
  const clash = await db.product.findFirst({ where: { slug: data.slug, NOT: id ? { id } : undefined } });
  if (clash) return { error: "Another product already uses that slug." };

  await db.$transaction(async (tx) => {
    const product = id ? await tx.product.update({ where: { id }, data }) : await tx.product.create({ data });
    const keep = variants.data.filter((v) => v.id).map((v) => v.id!);
    await tx.variant.deleteMany({ where: { productId: product.id, id: { notIn: keep } } });
    for (const [i, v] of variants.data.entries()) {
      const vd = { label: v.label, priceCents: Math.round(v.price * 100), stock: v.stock, bundleEligible: v.bundleEligible, sortOrder: i };
      if (v.id) await tx.variant.updateMany({ where: { id: v.id, productId: product.id }, data: vd });
      else await tx.variant.create({ data: { ...vd, productId: product.id } });
    }
  });
  revalidateStore();
  redirect("/admin");
}

export async function adjustStock(form: FormData) {
  await requireAdmin();
  const id = Number(form.get("id"));
  const stock = Math.max(0, Math.floor(Number(form.get("stock"))));
  if (!Number.isInteger(id) || !Number.isFinite(stock)) return;
  await db.variant.update({ where: { id }, data: { stock } });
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

export async function setOrderStatus(form: FormData) {
  await requireAdmin();
  const id = Number(form.get("id"));
  const status = z.enum(["paid", "fulfilled", "refunded", "needs_attention"]).safeParse(form.get("status"));
  if (!status.success) return;
  await db.order.update({ where: { id }, data: { status: status.data } });
  revalidatePath("/admin/orders");
}

export async function setInquiryStatus(form: FormData) {
  await requireAdmin();
  const id = Number(form.get("id"));
  const status = z.enum(["new", "contacted", "closed"]).safeParse(form.get("status"));
  if (!status.success) return;
  await db.wholesaleInquiry.update({ where: { id }, data: { status: status.data } });
  revalidatePath("/admin/inquiries");
}
