import { requireAdmin } from "@/lib/auth";
import { ProductForm } from "../../product-form";

export default async function NewProduct() {
  await requireAdmin();
  return (
    <>
      <h1 className="mb-6 font-display text-2xl">New product</h1>
      <ProductForm />
    </>
  );
}
