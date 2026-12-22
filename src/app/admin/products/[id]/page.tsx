import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductEditor } from "@/components/admin/products/product-editor";
import { getEditorMaterials, getEditorProduct } from "@/lib/server/admin/products";
import { getSettings } from "@/lib/server/settings";

export const metadata: Metadata = { title: "Product details" };

export default async function ProductDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [product, materials, settings] = await Promise.all([getEditorProduct(id), getEditorMaterials(), getSettings()]);
  if (!product) notFound();
  return <ProductEditor key={product.id} product={product} materials={materials} defaultThreshold={settings.defaultLowStockThreshold} />;
}
