import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { prisma } from "@/lib/server/db";
import { PageHeader } from "@/components/admin/ui";
import { SubNav } from "@/components/ui/sub-nav";
import { StatusTag } from "@/components/ui/status";
import { ProductStatusActions } from "@/components/admin/products/status-actions";

export default async function ProductLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params;
  const product = await prisma.product.findUnique({ where: { id }, select: { id: true, name: true, status: true, slug: true, publishedAt: true } });
  if (!product) notFound();
  const tone = product.status === "PUBLISHED" ? "success" : product.status === "ARCHIVED" ? "warning" : "neutral";
  return (
    <div>
      <Link href="/admin/products" className="mb-3 inline-flex items-center gap-1 text-sm font-medium text-ink-muted hover:text-plum"><ChevronLeft className="size-4" aria-hidden /> Products</Link>
      <PageHeader
        title={product.name}
        description={<span className="flex items-center gap-2"><StatusTag tone={tone}>{product.status === "PUBLISHED" ? "Published" : product.status === "DRAFT" ? "Draft (not visible to customers)" : "Archived"}</StatusTag></span>}
        actions={<ProductStatusActions productId={product.id} status={product.status} slug={product.slug} />}
      />
      <SubNav className="mb-6" items={[{ href: `/admin/products/${id}`, label: "Details", exact: true }, { href: `/admin/products/${id}/costs`, label: "Cost Breakdown" }]} />
      {children}
    </div>
  );
}
