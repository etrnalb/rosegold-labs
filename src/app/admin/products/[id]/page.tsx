import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { ProductForm } from "../../product-form";
import { deleteProduct } from "../../actions";

export default async function EditProduct({ params }: PageProps<"/admin/products/[id]">) {
  const id = Number((await params).id);
  const product = Number.isInteger(id) ? await db.product.findUnique({ where: { id }, include: { variants: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }] } } }) : null;
  if (!product) notFound();
  return (
    <>
      <h1 className="mb-6 font-display text-2xl">Edit {product.name}</h1>
      <ProductForm product={product} />
      <form action={deleteProduct} className="mt-12 border-t border-ink/10 pt-6">
        <input type="hidden" name="id" value={product.id} />
        <p className="text-sm text-muted">Deleting removes the product and its reviews. Past orders keep their line items. To stop selling temporarily, uncheck &quot;Show in store&quot; instead.</p>
        <button className="mt-3 rounded-full border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50">Delete product</button>
      </form>
    </>
  );
}
