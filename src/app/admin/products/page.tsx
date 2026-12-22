import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { Plus, Search } from "lucide-react";
import { prisma } from "@/lib/server/db";
import { availableToSell } from "@/lib/domain/inventory";
import { formatCents } from "@/lib/domain/money";
import { DIMENSION_LABELS, familyToDimension } from "@/lib/domain/constants";
import { PageHeader, Table, td, th } from "@/components/admin/ui";
import { ProductsNav } from "@/components/admin/products/products-nav";
import { StatusTag } from "@/components/ui/status";
import { ButtonLink } from "@/components/ui/button";
import { CandleIllustration } from "@/components/visualization";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Products" };

const STATUS_TABS = [
  { value: "ALL", label: "All" },
  { value: "PUBLISHED", label: "Published" },
  { value: "DRAFT", label: "Drafts" },
  { value: "ARCHIVED", label: "Archived" },
] as const;

const STATUS_TONE = { PUBLISHED: "success", DRAFT: "neutral", ARCHIVED: "warning" } as const;

export default async function ProductsPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  const { status = "ALL", q = "" } = await searchParams;
  const since = new Date(Date.now() - 30 * 86_400_000);
  const [products, counts, sold] = await Promise.all([
    prisma.product.findMany({
      where: {
        ...(status !== "ALL" ? { status } : {}),
        ...(q.trim() ? { OR: [{ name: { contains: q.trim() } }, { variants: { some: { sku: { contains: q.trim().toUpperCase() } } } }] } : {}),
      },
      include: { variants: { orderBy: { sortOrder: "asc" } } },
      orderBy: [{ status: "desc" }, { name: "asc" }],
    }),
    prisma.product.groupBy({ by: ["status"], _count: true }),
    prisma.orderItem.groupBy({ by: ["productId"], where: { productId: { not: null }, order: { status: { not: "CANCELLED" }, placedAt: { gte: since } } }, _sum: { quantity: true } }),
  ]);
  const total = counts.reduce((s, c) => s + c._count, 0);
  const countFor = (v: string) => (v === "ALL" ? total : counts.find((c) => c.status === v)?._count ?? 0);

  return (
    <div>
      <PageHeader
        title="Products"
        description="Every candle in the catalog, its sizes, stock and recent sales. Open a product to edit it or review its cost breakdown."
        actions={<ButtonLink href="/admin/products/new"><Plus className="size-4" aria-hidden /> New product</ButtonLink>}
      />
      <ProductsNav />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Filter by status" className="inline-flex flex-wrap rounded-lg border border-line bg-panel p-0.5">
          {STATUS_TABS.map((tab) => (
            <Link
              key={tab.value}
              href={`/admin/products?status=${tab.value}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
              aria-current={status === tab.value ? "true" : undefined}
              className={cn("rounded-md px-3 py-1.5 text-xs font-semibold", status === tab.value ? "bg-surface text-plum shadow-sm" : "text-ink-muted hover:text-charcoal")}
            >
              {tab.label} <span className="tabular ml-1 text-ink-subtle">{countFor(tab.value)}</span>
            </Link>
          ))}
        </nav>
        <form className="relative" role="search">
          <input type="hidden" name="status" value={status} />
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-subtle" aria-hidden />
          <label htmlFor="product-search" className="sr-only">Search products</label>
          <input id="product-search" name="q" defaultValue={q} placeholder="Search name or SKU" className="h-9 w-64 rounded-full border border-line-strong bg-surface pl-9 pr-4 text-sm focus:border-amethyst focus:outline-none focus:ring-3 focus:ring-amethyst/15" />
        </form>
      </div>

      <div className="overflow-hidden rounded-xl border border-line bg-surface">
        {products.length === 0 ? (
          <EmptyState title="No products found" action={<ButtonLink href="/admin/products" variant="secondary" size="sm">Clear filters</ButtonLink>}>Try another search or status.</EmptyState>
        ) : (
          <Table caption="Products">
            <thead className="border-b border-line bg-canvas">
              <tr><th className={th}>Product</th><th className={th}>Status</th><th className={th}>Family</th><th className={th}>Sizes</th><th className={`${th} text-right`}>Price</th><th className={`${th} text-right`}>Available</th><th className={`${th} text-right`}>Sold (30 days)</th></tr>
            </thead>
            <tbody>
              {products.map((p) => {
                const active = p.variants.filter((v) => v.active);
                const prices = active.map((v) => v.priceCents);
                const available = active.reduce((s, v) => s + availableToSell(v), 0);
                const low = active.some((v) => availableToSell(v) <= v.lowStockThreshold);
                const units = sold.find((s) => s.productId === p.id)?._sum.quantity ?? 0;
                return (
                  <tr key={p.id} className="border-b border-line last:border-0 hover:bg-canvas">
                    <td className={td}>
                      <Link href={`/admin/products/${p.id}`} className="group flex items-center gap-3">
                        <span className="relative grid size-11 shrink-0 place-items-end justify-center overflow-hidden rounded-md bg-lilac-soft p-1">
                          {p.imagePath ? <Image src={p.imagePath} alt="" fill className="object-cover" unoptimized sizes="44px" /> : <CandleIllustration presetKey={p.imagePreset} lit={false} className="h-auto w-full" title="" />}
                        </span>
                        <span className="min-w-0">
                          <span className="block font-semibold text-charcoal group-hover:text-amethyst group-hover:underline">{p.name}</span>
                          <span className="block max-w-56 truncate text-xs text-ink-muted">{p.tagline}</span>
                        </span>
                      </Link>
                    </td>
                    <td className={td}><StatusTag tone={STATUS_TONE[p.status as keyof typeof STATUS_TONE] ?? "neutral"}>{p.status === "PUBLISHED" ? "Published" : p.status === "DRAFT" ? "Draft" : "Archived"}</StatusTag>{p.featured && <span className="ml-1.5 text-xs text-amber-dark">Featured</span>}</td>
                    <td className={`${td} text-ink-muted`}>{DIMENSION_LABELS[familyToDimension(p.family)] ?? p.family}</td>
                    <td className={`${td} text-ink-muted`}>{active.map((v) => v.label.replace(" Jar", "").replace("Travel ", "")).join(", ") || "None active"}</td>
                    <td className={`${td} tabular whitespace-nowrap text-right`}>{prices.length ? (Math.min(...prices) === Math.max(...prices) ? formatCents(prices[0]) : `${formatCents(Math.min(...prices))}–${formatCents(Math.max(...prices))}`) : "—"}</td>
                    <td className={`${td} tabular text-right`}><span className={available <= 0 ? "font-semibold text-danger" : low ? "font-semibold text-warning" : ""}>{available}</span></td>
                    <td className={`${td} tabular text-right`}>{units}</td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </div>
    </div>
  );
}
