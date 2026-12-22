import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { PageHeader } from "@/components/admin/ui";
import { ProductEditor } from "@/components/admin/products/product-editor";
import { getBlankProduct, getEditorMaterials } from "@/lib/server/admin/products";
import { getSettings } from "@/lib/server/settings";

export const metadata: Metadata = { title: "New product" };

export default async function NewProductPage() {
  const [product, materials, settings] = await Promise.all([getBlankProduct(), getEditorMaterials(), getSettings()]);
  return (
    <div>
      <Link href="/admin/products" className="mb-3 inline-flex items-center gap-1 text-sm font-medium text-ink-muted hover:text-plum"><ChevronLeft className="size-4" aria-hidden /> Products</Link>
      <PageHeader title="New product" description="New products start as drafts. Publish when the details, sizes and materials are complete." />
      <ProductEditor product={product} materials={materials} defaultThreshold={settings.defaultLowStockThreshold} />
    </div>
  );
}
