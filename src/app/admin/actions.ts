"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { carriers, type Carrier } from "@/lib/carriers";
import { emailConfirmation, emailShipped } from "@/lib/order-emails";

const rowId = z.coerce.number().int().positive();
const count = z.number().int().min(0).max(100000);

const variantSchema = z.object({
  id: rowId.optional(),
  label: z.string().trim().min(1, "Each size needs a label").max(30),
  price: z.number().min(0.5, "Price must be at least $0.50").max(1000),
  stock: count,
  stockWas: count, // what the page showed when it was opened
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

// `typed` puts what was typed back in the form after a mistake.
export type FormState = { error?: string; typed?: Record<string, string> };

function revalidateStore() {
  revalidatePath("/", "layout");
}

/**
 * Adds or takes away the difference the owner typed, instead of writing the number itself, so bars that
 * sold while their page was open still count. Never goes below zero.
 */
async function changeStock(id: number, change: number) {
  if (!change) return;
  const done = await db.variant.updateMany({ where: { id, stock: { gte: -change } }, data: { stock: { increment: change } } });
  if (done.count === 0) await db.variant.updateMany({ where: { id }, data: { stock: 0 } });
}

export async function saveProduct(id: number | null, _: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const typed = Object.fromEntries([...form].filter((f): f is [string, string] => typeof f[1] === "string"));
  const parsed = productSchema.safeParse(typed);
  if (!parsed.success) return { error: parsed.error.issues.map((i) => `${String(i.path[0])}: ${i.message}`).join(" · "), typed };
  let variantsRaw: unknown;
  try {
    variantsRaw = JSON.parse(typed.variants ?? "[]");
  } catch {
    return { error: "Sizes could not be read. Reload and try again.", typed };
  }
  const variants = z.array(variantSchema).min(1, "Add at least one size").max(10).safeParse(variantsRaw);
  if (!variants.success) return { error: variants.error.issues[0].message, typed };

  const { active, imageUrl, ...rest } = parsed.data;
  const data = { ...rest, active: active === "on", imageUrl: imageUrl || null };
  const clash = await db.product.findFirst({ where: { slug: data.slug, NOT: id ? { id } : undefined } });
  if (clash) return { error: "Another product already uses that slug.", typed };

  // One step at a time, on purpose: D1 refuses db.$transaction(async …), so nothing here can be undone.
  // Sizes are removed last, when everything else has worked.
  const product = id ? await db.product.update({ where: { id }, data }) : await db.product.create({ data });
  const keep: number[] = [];
  for (const [i, v] of variants.data.entries()) {
    const size = { label: v.label, priceCents: Math.round(v.price * 100), bundleEligible: v.bundleEligible, sortOrder: i };
    if (v.id) {
      keep.push(v.id);
      await db.variant.updateMany({ where: { id: v.id, productId: product.id }, data: size });
      await changeStock(v.id, v.stock - v.stockWas);
    } else {
      keep.push((await db.variant.create({ data: { ...size, stock: v.stock, productId: product.id } })).id);
    }
  }
  await db.variant.deleteMany({ where: { productId: product.id, id: { notIn: keep } } });
  revalidateStore();
  redirect("/admin");
}

export async function adjustStock(form: FormData) {
  await requireAdmin();
  const digits = z.string().regex(/^\d{1,6}$/).transform(Number).pipe(count); // an empty box is not zero
  const parsed = z.object({ id: rowId, stock: digits, stockWas: digits }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return;
  const { id, stock, stockWas } = parsed.data;
  await changeStock(id, stock - stockWas);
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

/** Marks an order shipped and emails the customer. Used again to fix the tracking number and tell them. */
export async function shipOrder(form: FormData) {
  await requireAdmin();
  const parsed = z
    .object({
      id: rowId,
      carrier: z.enum(Object.keys(carriers) as [Carrier, ...Carrier[]]),
      trackingNumber: z.string().max(60).regex(/^[A-Za-z0-9 -]*$/).transform((t) => t.replace(/\s/g, "")),
    })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return;
  const { id, carrier, trackingNumber } = parsed.data;
  const order = await db.order.findUnique({ where: { id }, select: { status: true, shippedAt: true } });
  if (!order || order.status === "refunded") return;
  await db.order.update({ where: { id }, data: { status: "fulfilled", carrier, trackingNumber: trackingNumber || null, shippedAt: order.shippedAt ?? new Date() } });
  await emailShipped(id);
  revalidatePath("/admin/orders");
}

export async function resendConfirmation(form: FormData) {
  await requireAdmin();
  const id = rowId.safeParse(form.get("id"));
  if (id.success) await emailConfirmation(id.data);
  revalidatePath("/admin/orders");
}

/** Changes only the label. Shipping (with its email) is shipOrder, and refunds come from Stripe by themselves. */
export async function setOrderStatus(form: FormData) {
  await requireAdmin();
  const id = Number(form.get("id"));
  const status = z.enum(["paid", "fulfilled", "refunded", "needs_attention"]).safeParse(form.get("status"));
  if (!status.success) return;
  const order = await db.order.findUnique({ where: { id }, select: { shippedAt: true } });
  if (!order) return;
  const shippedAt = status.data === "fulfilled" ? (order.shippedAt ?? new Date()) : status.data === "refunded" ? order.shippedAt : null;
  await db.order.update({ where: { id }, data: { status: status.data, shippedAt } });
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

export async function approveReview(form: FormData) {
  await requireAdmin();
  await db.review.updateMany({ where: { id: Number(form.get("id")) }, data: { approved: true } });
  revalidateStore();
}

export async function removeReview(form: FormData) {
  await requireAdmin();
  await db.review.deleteMany({ where: { id: Number(form.get("id")) } });
  revalidateStore();
}
