import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/server/db";
import { ADMIN_STATUS_GROUPS, type AdminStatusGroup } from "@/lib/domain/order-status";
import { formatCents } from "@/lib/domain/money";
import { PageHeader, Table, td, th } from "@/components/admin/ui";
import { formatDateTime } from "@/components/admin/format";
import { OrderStatusTag } from "@/components/ui/status";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Orders" };

const FILTERS: { value: AdminStatusGroup; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "PENDING", label: "Pending" },
  { value: "PREPARING", label: "Preparing" },
  { value: "FULFILLED", label: "Fulfilled" },
  { value: "CANCELLED", label: "Cancelled" },
];
const PAGE_SIZE = 25;

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string; page?: string; method?: string }> }) {
  const params = await searchParams;
  const status = (FILTERS.some((f) => f.value === params.status) ? params.status : "ALL") as AdminStatusGroup;
  const q = (params.q ?? "").trim();
  const method = params.method === "PICKUP" || params.method === "DELIVERY" ? params.method : undefined;
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);

  const search: Prisma.OrderWhereInput = q ? { OR: [{ number: { contains: q.toUpperCase() } }, { customerName: { contains: q } }, { email: { contains: q.toLowerCase() } }] } : {};
  const base: Prisma.OrderWhereInput = { ...search, ...(method ? { fulfillmentMethod: method } : {}) };
  const where: Prisma.OrderWhereInput = status === "ALL" ? base : { ...base, status: { in: ADMIN_STATUS_GROUPS[status] } };

  const [orders, total, groupCounts] = await Promise.all([
    prisma.order.findMany({ where, orderBy: { placedAt: "desc" }, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE, include: { items: { select: { quantity: true, kind: true } } } }),
    prisma.order.count({ where }),
    prisma.order.groupBy({ by: ["status"], where: base, _count: true }),
  ]);
  const countFor = (g: AdminStatusGroup) => groupCounts.filter((c) => g === "ALL" || ADMIN_STATUS_GROUPS[g].includes(c.status as never)).reduce((s, c) => s + c._count, 0);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const href = (patch: Record<string, string | undefined>) => {
    const sp = new URLSearchParams();
    const merged = { status, q: q || undefined, method, page: undefined as string | undefined, ...patch };
    for (const [k, v] of Object.entries(merged)) if (v && !(k === "status" && v === "ALL")) sp.set(k, v);
    const s = sp.toString();
    return `/admin/orders${s ? `?${s}` : ""}`;
  };

  return (
    <div>
      <PageHeader title="Orders" description="Every storefront order. Status changes here update the customer's tracking page immediately." />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Filter by status" className="inline-flex flex-wrap rounded-lg border border-line bg-panel p-0.5">
          {FILTERS.map((f) => (
            <Link key={f.value} href={href({ status: f.value })} aria-current={status === f.value ? "true" : undefined} className={cn("rounded-md px-3 py-1.5 text-xs font-semibold", status === f.value ? "bg-surface text-plum shadow-sm" : "text-ink-muted hover:text-charcoal")}>
              {f.label} <span className="tabular ml-1 text-ink-subtle">{countFor(f.value)}</span>
            </Link>
          ))}
        </nav>
        <div className="flex flex-wrap items-center gap-2">
          <nav aria-label="Filter by fulfillment" className="inline-flex rounded-lg border border-line bg-panel p-0.5">
            {[{ v: undefined, l: "Any" }, { v: "PICKUP", l: "Pickup" }, { v: "DELIVERY", l: "Delivery" }].map((o) => (
              <Link key={o.l} href={href({ method: o.v })} aria-current={method === o.v ? "true" : undefined} className={cn("rounded-md px-3 py-1.5 text-xs font-semibold", method === o.v ? "bg-surface text-plum shadow-sm" : "text-ink-muted hover:text-charcoal")}>{o.l}</Link>
            ))}
          </nav>
          <form className="relative" role="search">
            {status !== "ALL" && <input type="hidden" name="status" value={status} />}
            {method && <input type="hidden" name="method" value={method} />}
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-subtle" aria-hidden />
            <label htmlFor="order-search" className="sr-only">Search orders</label>
            <input id="order-search" name="q" defaultValue={q} placeholder="Order number, name or email" className="h-9 w-64 rounded-full border border-line-strong bg-surface pl-9 pr-4 text-sm focus:border-amethyst focus:outline-none focus:ring-3 focus:ring-amethyst/15" />
          </form>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-line bg-surface">
        {orders.length === 0 ? (
          <EmptyState title="No orders found">Try another filter or search.</EmptyState>
        ) : (
          <Table caption="Orders">
            <thead className="border-b border-line bg-canvas"><tr><th className={th}>Order</th><th className={th}>Placed</th><th className={th}>Customer</th><th className={th}>Items</th><th className={th}>Fulfillment</th><th className={th}>Status</th><th className={`${th} text-right`}>Total</th></tr></thead>
            <tbody>
              {orders.map((o) => {
                const units = o.items.reduce((s, i) => s + i.quantity, 0);
                const custom = o.items.some((i) => i.kind === "CUSTOM");
                return (
                  <tr key={o.id} className="border-b border-line last:border-0 hover:bg-canvas">
                    <td className={td}><Link href={`/admin/orders/${o.id}`} className="font-semibold text-plum hover:underline" data-testid="admin-order-link">{o.number}</Link></td>
                    <td className={`${td} whitespace-nowrap text-ink-muted`}>{formatDateTime(o.placedAt)}</td>
                    <td className={td}>{o.customerName}<span className="block text-xs text-ink-subtle">{o.userId ? o.email : `Guest · ${o.email}`}</span></td>
                    <td className={`${td} text-ink-muted`}>{units} {units === 1 ? "candle" : "candles"}{custom && <span className="ml-1.5 rounded bg-lilac px-1.5 py-0.5 text-[11px] font-semibold text-plum">Custom</span>}</td>
                    <td className={`${td} text-ink-muted`}>{o.fulfillmentMethod === "PICKUP" ? "Pickup" : "Delivery"}</td>
                    <td className={td}><OrderStatusTag status={o.status} />{o.refundedCents > 0 && o.status !== "CANCELLED" && <span className="ml-1.5 text-xs text-ink-subtle">refund</span>}</td>
                    <td className={`${td} tabular text-right font-medium`}>{formatCents(o.totalCents)}</td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </div>
      {pages > 1 && (
        <nav className="mt-4 flex items-center justify-between text-sm" aria-label="Pagination">
          <span className="tabular text-ink-muted">{(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)} of {total}</span>
          <span className="flex gap-2">
            {page > 1 ? <Link href={href({ page: String(page - 1) })} className="inline-flex items-center gap-1 rounded-full border border-line-strong px-3 py-1.5 hover:border-amethyst"><ChevronLeft className="size-4" aria-hidden /> Previous</Link> : null}
            {page < pages ? <Link href={href({ page: String(page + 1) })} className="inline-flex items-center gap-1 rounded-full border border-line-strong px-3 py-1.5 hover:border-amethyst">Next <ChevronRight className="size-4" aria-hidden /></Link> : null}
          </span>
        </nav>
      )}
    </div>
  );
}
