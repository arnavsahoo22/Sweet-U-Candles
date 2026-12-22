import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import { prisma } from "@/lib/server/db";
import { availableToSell, stockLevel } from "@/lib/domain/inventory";
import { formatMicros } from "@/lib/domain/money";
import { formatQuantity } from "@/lib/domain/units";
import { PageHeader, Table, td, th } from "@/components/admin/ui";
import { ProductsNav } from "@/components/admin/products/products-nav";
import { AdjustStockButton } from "@/components/admin/products/adjust-stock";
import { StatusTag } from "@/components/ui/status";
import { formatDateTime } from "@/components/admin/format";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Inventory" };

const VIEWS = [
  { value: "goods", label: "Finished candles" },
  { value: "materials", label: "Raw materials" },
  { value: "history", label: "Transaction history" },
] as const;

const TX_LABELS: Record<string, string> = {
  INITIAL: "Opening stock", RESTOCK: "Restock", ADJUSTMENT: "Adjustment", RESERVE: "Reserved for order", RELEASE: "Released (cancelled)",
  FULFILL: "Fulfilled", CONSUME: "Used for custom blend", RESTORE: "Restored (cancelled)",
};

function LevelTag({ available, threshold }: { available: number; threshold: number }) {
  const level = stockLevel(available, threshold);
  return level === "OUT" ? <StatusTag tone="danger">Out of stock</StatusTag> : level === "LOW" ? <StatusTag tone="warning">Low</StatusTag> : <StatusTag tone="success">In stock</StatusTag>;
}

export default async function InventoryPage({ searchParams }: { searchParams: Promise<{ view?: string; filter?: string; q?: string }> }) {
  const { view: viewParam, filter, q = "" } = await searchParams;
  const view = VIEWS.some((v) => v.value === viewParam) ? viewParam! : "goods";
  const lowOnly = filter === "low";
  const query = q.trim().toLowerCase();
  const href = (patch: Record<string, string | undefined>) => {
    const params = new URLSearchParams({ view, ...(lowOnly ? { filter: "low" } : {}), ...(q ? { q } : {}) });
    for (const [k, v] of Object.entries(patch)) {
      if (v === undefined) params.delete(k);
      else params.set(k, v);
    }
    return `/admin/products/inventory?${params}`;
  };

  return (
    <div>
      <PageHeader title="Products" description="Stock on hand, reserved for open orders, and every change with who made it." />
      <ProductsNav />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Inventory view" className="inline-flex flex-wrap rounded-lg border border-line bg-panel p-0.5">
          {VIEWS.map((v) => (
            <Link key={v.value} href={href({ view: v.value })} aria-current={view === v.value ? "true" : undefined} className={cn("rounded-md px-3 py-1.5 text-xs font-semibold", view === v.value ? "bg-surface text-plum shadow-sm" : "text-ink-muted hover:text-charcoal")}>{v.label}</Link>
          ))}
        </nav>
        <div className="flex flex-wrap items-center gap-3">
          {view !== "history" && (
            <Link href={href({ filter: lowOnly ? undefined : "low" })} aria-pressed={lowOnly} className={cn("rounded-full border px-3 py-1.5 text-xs font-semibold", lowOnly ? "border-amethyst bg-amethyst text-white" : "border-line-strong text-ink-muted hover:text-charcoal")}>
              Low or out only
            </Link>
          )}
          <form className="relative" role="search">
            <input type="hidden" name="view" value={view} />
            {lowOnly && <input type="hidden" name="filter" value="low" />}
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-subtle" aria-hidden />
            <label htmlFor="inv-search" className="sr-only">Search inventory</label>
            <input id="inv-search" name="q" defaultValue={q} placeholder="Search name or SKU" className="h-9 w-60 rounded-full border border-line-strong bg-surface pl-9 pr-4 text-sm focus:border-amethyst focus:outline-none focus:ring-3 focus:ring-amethyst/15" />
          </form>
        </div>
      </div>
      <div className="overflow-hidden rounded-xl border border-line bg-surface">
        {view === "goods" && <GoodsTable lowOnly={lowOnly} query={query} />}
        {view === "materials" && <MaterialsTable lowOnly={lowOnly} query={query} />}
        {view === "history" && <HistoryTable query={query} />}
      </div>
    </div>
  );
}

async function GoodsTable({ lowOnly, query }: { lowOnly: boolean; query: string }) {
  const variants = await prisma.productVariant.findMany({ where: { product: { status: { not: "ARCHIVED" } } }, include: { product: { select: { id: true, name: true, status: true } } }, orderBy: [{ product: { name: "asc" } }, { sortOrder: "asc" }] });
  const rows = variants
    .map((v) => ({ v, available: availableToSell(v) }))
    .filter(({ v, available }) => (!lowOnly || available <= v.lowStockThreshold) && (!query || v.product.name.toLowerCase().includes(query) || v.sku.toLowerCase().includes(query)));
  if (rows.length === 0) return <p className="px-5 py-10 text-center text-sm text-ink-muted">No candles match.</p>;
  return (
    <Table caption="Finished candle stock">
      <thead className="border-b border-line bg-canvas"><tr><th className={th}>Candle</th><th className={th}>SKU</th><th className={`${th} text-right`}>On hand</th><th className={`${th} text-right`}>Reserved</th><th className={`${th} text-right`}>Available</th><th className={`${th} text-right`}>Low at</th><th className={th}>Status</th><th className={th}><span className="sr-only">Actions</span></th></tr></thead>
      <tbody>
        {rows.map(({ v, available }) => (
          <tr key={v.id} className="border-b border-line last:border-0 hover:bg-canvas">
            <td className={td}><Link href={`/admin/products/${v.product.id}`} className="font-medium hover:text-amethyst hover:underline">{v.product.name}</Link> <span className="text-ink-muted">· {v.label}</span>{!v.active && <span className="ml-1 text-xs text-ink-subtle">(not offered)</span>}{v.product.status === "DRAFT" && <span className="ml-1 text-xs text-ink-subtle">(draft)</span>}</td>
            <td className={`${td} tabular text-ink-muted`}>{v.sku}</td>
            <td className={`${td} tabular text-right`}>{v.stockOnHand}</td>
            <td className={`${td} tabular text-right text-ink-muted`}>{v.stockReserved}</td>
            <td className={`${td} tabular text-right font-semibold`}>{available}</td>
            <td className={`${td} tabular text-right text-ink-muted`}>{v.lowStockThreshold}</td>
            <td className={td}><LevelTag available={available} threshold={v.lowStockThreshold} /></td>
            <td className={`${td} text-right`}><AdjustStockButton target="VARIANT" id={v.id} name={`${v.product.name} · ${v.label}`} unit="each" onHand={v.stockOnHand} reserved={v.stockReserved} /></td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

async function MaterialsTable({ lowOnly, query }: { lowOnly: boolean; query: string }) {
  const materials = await prisma.material.findMany({ where: { active: true }, include: { supplier: true }, orderBy: [{ category: "asc" }, { name: "asc" }] });
  const rows = materials.filter((m) => (!lowOnly || m.quantityOnHand <= m.lowStockThreshold) && (!query || m.name.toLowerCase().includes(query) || m.sku.toLowerCase().includes(query)));
  if (rows.length === 0) return <p className="px-5 py-10 text-center text-sm text-ink-muted">No materials match.</p>;
  return (
    <Table caption="Raw material stock">
      <thead className="border-b border-line bg-canvas"><tr><th className={th}>Material</th><th className={th}>Category</th><th className={th}>Supplier</th><th className={`${th} text-right`}>Unit cost</th><th className={`${th} text-right`}>On hand</th><th className={`${th} text-right`}>Low at</th><th className={th}>Status</th><th className={th}><span className="sr-only">Actions</span></th></tr></thead>
      <tbody>
        {rows.map((m) => (
          <tr key={m.id} className="border-b border-line last:border-0 hover:bg-canvas">
            <td className={td}><span className="font-medium">{m.name}</span><span className="block text-xs text-ink-subtle">{m.sku}</span></td>
            <td className={`${td} text-ink-muted`}>{m.category.charAt(0) + m.category.slice(1).toLowerCase()}</td>
            <td className={`${td} text-ink-muted`}>{m.supplier.name}<span className="block text-xs text-ink-subtle">{m.leadTimeDays ?? m.supplier.leadTimeDays}-day lead time</span></td>
            <td className={`${td} tabular whitespace-nowrap text-right text-ink-muted`}>{formatMicros(m.unitCostMicros)}/{m.unit}</td>
            <td className={`${td} tabular whitespace-nowrap text-right font-semibold`}>{formatQuantity(m.quantityOnHand, m.unit)}</td>
            <td className={`${td} tabular whitespace-nowrap text-right text-ink-muted`}>{formatQuantity(m.lowStockThreshold, m.unit)}</td>
            <td className={td}><LevelTag available={m.quantityOnHand} threshold={m.lowStockThreshold} /></td>
            <td className={`${td} text-right`}><AdjustStockButton target="MATERIAL" id={m.id} name={m.name} unit={m.unit} onHand={m.quantityOnHand} /></td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

async function HistoryTable({ query }: { query: string }) {
  const txs = await prisma.inventoryTransaction.findMany({
    where: query ? { OR: [{ variant: { product: { name: { contains: query } } } }, { material: { name: { contains: query } } }, { variant: { sku: { contains: query.toUpperCase() } } }] } : {},
    include: { variant: { include: { product: { select: { name: true } } } }, material: true, order: { select: { id: true, number: true } } },
    orderBy: { createdAt: "desc" },
    take: 150,
  });
  const actors = await prisma.user.findMany({ where: { id: { in: [...new Set(txs.map((t) => t.actorUserId).filter(Boolean) as string[])] } }, select: { id: true, name: true } });
  if (txs.length === 0) return <p className="px-5 py-10 text-center text-sm text-ink-muted">No transactions match.</p>;
  return (
    <Table caption="Inventory transactions (most recent 150)">
      <thead className="border-b border-line bg-canvas"><tr><th className={th}>When</th><th className={th}>Item</th><th className={th}>Change</th><th className={`${th} text-right`}>Quantity</th><th className={`${th} text-right`}>Balance after</th><th className={th}>Reference</th></tr></thead>
      <tbody>
        {txs.map((t) => {
          const unit = t.material?.unit ?? "each";
          const name = t.variant ? `${t.variant.product.name} · ${t.variant.label}` : t.material?.name ?? "Removed item";
          const qty = t.quantityDelta !== 0 ? t.quantityDelta : t.reservedDelta;
          const actor = actors.find((a) => a.id === t.actorUserId)?.name;
          return (
            <tr key={t.id} className="border-b border-line last:border-0">
              <td className={`${td} whitespace-nowrap text-ink-muted`}>{formatDateTime(t.createdAt)}</td>
              <td className={td}>{name}</td>
              <td className={td}>{TX_LABELS[t.type] ?? t.type}{t.quantityDelta === 0 && t.reservedDelta !== 0 && <span className="block text-xs text-ink-subtle">reserved count</span>}</td>
              <td className={cn(td, "tabular text-right font-medium", qty > 0 ? "text-success" : qty < 0 ? "text-danger" : "")}>{qty > 0 ? "+" : ""}{unit === "each" ? qty : formatQuantity(qty, unit)}</td>
              <td className={`${td} tabular text-right`}>{unit === "each" ? t.balanceAfter : formatQuantity(t.balanceAfter, unit)}</td>
              <td className={`${td} text-xs text-ink-muted`}>
                {t.order ? <Link href={`/admin/orders/${t.order.id}`} className="font-medium text-plum hover:underline">{t.order.number}</Link> : null}
                {t.note && <span className="block">{t.note}</span>}
                {actor && <span className="block text-ink-subtle">by {actor}</span>}
              </td>
            </tr>
          );
        })}
      </tbody>
    </Table>
  );
}
