import type { Metadata } from "next";
import { DEMO_ORDER_EVENT } from "@/lib/demo/order-notice";
import Link from "next/link";
import { AlertTriangle, ArrowRight, FileDown, PackagePlus, Tag, Truck } from "lucide-react";
import { prisma } from "@/lib/server/db";
import { loadOrderFacts } from "@/lib/server/admin/analytics";
import { getForecasts, needsAttention } from "@/lib/server/admin/forecasting";
import { RANGE_PRESETS, percentChange, pickGranularity, productPerformance, resolveRange, salesMetrics, salesSeries } from "@/lib/domain/analytics";
import { availableToSell } from "@/lib/domain/inventory";
import { formatCents, formatPercent } from "@/lib/domain/money";
import { formatQuantity } from "@/lib/domain/units";
import { ADMIN_STATUS_GROUPS } from "@/lib/domain/order-status";
import { BarList, KpiStrip, PageHeader, Panel, RangeTabs, Table, td, th } from "@/components/admin/ui";
import { TrendChart } from "@/components/admin/charts";
import { bucketLabels, formatDateTime, relativeDays } from "@/components/admin/format";
import { OrderStatusTag, StatusTag } from "@/components/ui/status";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = { title: "Overview" };

export default async function OverviewPage({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const { range: rangeParam } = await searchParams;
  const now = new Date();
  const range = resolveRange(rangeParam, now);
  const [current, previous, newCustomers, prevCustomers, openCounts, recent, variants, materials, activity, forecasts] = await Promise.all([
    loadOrderFacts(range.from, range.to),
    loadOrderFacts(range.previousFrom, range.previousTo),
    prisma.user.count({ where: { role: { name: "CUSTOMER" }, createdAt: { gte: range.from, lt: range.to } } }),
    prisma.user.count({ where: { role: { name: "CUSTOMER" }, createdAt: { gte: range.previousFrom, lt: range.previousTo } } }),
    prisma.order.groupBy({ by: ["status"], where: { status: { in: ["PLACED", "CONFIRMED", "PREPARING", "READY", "SHIPPED"] } }, _count: true }),
    prisma.order.findMany({ orderBy: { placedAt: "desc" }, take: 7, select: { id: true, number: true, customerName: true, status: true, totalCents: true, placedAt: true, fulfillmentMethod: true } }),
    prisma.productVariant.findMany({ where: { active: true, product: { status: { not: "ARCHIVED" } } }, include: { product: { select: { id: true, name: true } } } }),
    prisma.material.findMany({ where: { active: true } }),
    prisma.activityLog.findMany({ where: { type: { not: DEMO_ORDER_EVENT } }, orderBy: { createdAt: "desc" }, take: 6 }),
    getForecasts(now),
  ]);

  const m = salesMetrics(current);
  const p = salesMetrics(previous);
  const granularity = pickGranularity(range.from, range.to);
  const series = salesSeries(current, range.from, range.to, granularity).map((pt) => ({ ...bucketLabels(pt.start, granularity), value: pt.netSalesCents / 100 }));
  const best = productPerformance(current).slice(0, 5);
  const count = (statuses: string[]) => openCounts.filter((c) => statuses.includes(c.status)).reduce((s, c) => s + c._count, 0);

  const lowVariants = variants
    .map((v) => ({ v, available: availableToSell(v) }))
    .filter(({ v, available }) => available <= v.lowStockThreshold)
    .sort((a, b) => a.available - b.available);
  const lowMaterials = materials.filter((mat) => mat.quantityOnHand <= mat.lowStockThreshold).sort((a, b) => a.quantityOnHand / Math.max(1, a.lowStockThreshold) - b.quantityOnHand / Math.max(1, b.lowStockThreshold));
  const reorderSoon = forecasts.products.filter((f) => needsAttention(f.plan, now)).sort((a, b) => (a.plan.reorderDate?.getTime() ?? 0) - (b.plan.reorderDate?.getTime() ?? 0));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Overview"
        description={`${range.label} compared with the ${range.label.toLowerCase().replace("last ", "previous ")}. Cancelled orders are excluded from sales.`}
        actions={<RangeTabs value={range.preset} options={RANGE_PRESETS} hrefFor={(v) => `/admin?range=${v}`} />}
      />

      <KpiStrip
        items={[
          { label: "Net sales", value: formatCents(m.netSalesCents), delta: percentChange(m.netSalesCents, p.netSalesCents), hint: "Item sales minus discounts and refunds; excludes tax and delivery", testId: "kpi-net-sales" },
          { label: "Orders", value: m.orders.toLocaleString("en-US"), delta: percentChange(m.orders, p.orders), testId: "kpi-orders" },
          { label: "Average order", value: m.averageOrderCents !== null ? formatCents(m.averageOrderCents) : "—", delta: percentChange(m.averageOrderCents ?? 0, p.averageOrderCents ?? 0) },
          { label: "Gross margin", value: m.grossMargin !== null ? formatPercent(m.grossMargin) : "—", delta: m.grossMargin !== null && p.grossMargin !== null ? m.grossMargin - p.grossMargin : null, points: true, hint: "Change shown in percentage points" },
          { label: "Candles sold", value: m.units.toLocaleString("en-US"), delta: percentChange(m.units, p.units) },
          { label: "New customers", value: newCustomers.toLocaleString("en-US"), delta: percentChange(newCustomers, prevCustomers) },
        ]}
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(320px,1fr)]">
        <Panel title="Net sales" description={`By ${granularity} · ${formatCents(m.netSalesCents)} total`} actions={<Link href="/admin/analytics" className="text-xs font-semibold text-rose hover:underline">Sales analytics</Link>}>
          <TrendChart data={series} kind="money" title="Net sales over time" valueLabel="Net sales" />
        </Panel>
        <Panel title="Needs attention" bodyClassName="p-0">
          <ul className="divide-y divide-line text-sm">
            {[
              { label: "New orders to confirm", n: count(["PLACED"]), href: "/admin/orders?status=PENDING" },
              { label: "Confirmed, not started", n: count(["CONFIRMED"]), href: "/admin/orders?status=PENDING" },
              { label: "Being prepared", n: count(ADMIN_STATUS_GROUPS.PREPARING), href: "/admin/orders?status=PREPARING" },
              { label: "Ready or out for delivery", n: count(["READY", "SHIPPED"]), href: "/admin/orders?status=FULFILLED" },
            ].map((row) => (
              <li key={row.label}>
                <Link href={row.href} className="flex items-center justify-between px-5 py-3 hover:bg-canvas">
                  <span>{row.label}</span>
                  <span className={row.n ? "tabular rounded-full bg-blush px-2.5 py-0.5 text-xs font-semibold text-ink" : "tabular text-xs text-ink-subtle"}>{row.n}</span>
                </Link>
              </li>
            ))}
            <li className="px-5 py-3">
              <p className="flex items-center gap-2 font-medium"><AlertTriangle className="size-4 text-warning" aria-hidden /> Stock alerts</p>
              <p className="mt-1 text-xs text-ink-muted">
                {lowVariants.length} candle {lowVariants.length === 1 ? "size" : "sizes"} and {lowMaterials.length} {lowMaterials.length === 1 ? "material" : "materials"} at or below their low-stock threshold.
              </p>
              <Link href="/admin/products/inventory?filter=low" className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-rose hover:underline">Review inventory <ArrowRight className="size-3" aria-hidden /></Link>
            </li>
          </ul>
          <div className="grid grid-cols-2 gap-2 border-t border-line p-4">
            <ButtonLink href="/admin/products/new" size="sm" variant="secondary" className="justify-start"><PackagePlus className="size-4" aria-hidden /> New product</ButtonLink>
            <ButtonLink href="/admin/products/inventory" size="sm" variant="secondary" className="justify-start"><Truck className="size-4" aria-hidden /> Restock</ButtonLink>
            <ButtonLink href="/admin/customers/promotions" size="sm" variant="secondary" className="justify-start"><Tag className="size-4" aria-hidden /> Promotion</ButtonLink>
            <ButtonLink href="/admin/analytics/reports" size="sm" variant="secondary" className="justify-start"><FileDown className="size-4" aria-hidden /> Report</ButtonLink>
          </div>
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Panel title="Recent orders" className="xl:col-span-2" bodyClassName="p-0" actions={<Link href="/admin/orders" className="text-xs font-semibold text-rose hover:underline">All orders</Link>}>
          <Table caption="Recent orders">
            <thead className="border-b border-line bg-canvas"><tr><th className={th}>Order</th><th className={th}>Customer</th><th className={th}>Placed</th><th className={th}>Status</th><th className={`${th} text-right`}>Total</th></tr></thead>
            <tbody>
              {recent.map((o) => (
                <tr key={o.id} className="border-b border-line last:border-0 hover:bg-canvas">
                  <td className={td}><Link href={`/admin/orders/${o.id}`} className="font-semibold text-ink hover:underline">{o.number}</Link></td>
                  <td className={td}>{o.customerName}</td>
                  <td className={`${td} whitespace-nowrap text-ink-muted`}>{formatDateTime(o.placedAt)}</td>
                  <td className={td}><OrderStatusTag status={o.status} /></td>
                  <td className={`${td} tabular text-right font-medium`}>{formatCents(o.totalCents)}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Panel>
        <Panel title="Best sellers" description="By item revenue in this period">
          <BarList rows={best.map((b) => ({ key: b.key, label: b.name, value: b.revenueCents, detail: `${b.units} sold · ${b.margin !== null ? formatPercent(b.margin) : "—"} margin` }))} format={formatCents} />
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Panel title="Restock forecast" description={`Products to reorder within 7 days (4-week forecast, ${forecasts.settings.productionLeadDays}-day production lead time)`} bodyClassName="p-0" actions={<Link href="/admin/analytics/forecast" className="text-xs font-semibold text-rose hover:underline">Forecasting</Link>}>
          {reorderSoon.length === 0 ? (
            <p className="px-5 py-6 text-sm text-ink-muted">No products need restocking this week.</p>
          ) : (
            <ul className="divide-y divide-line text-sm">
              {reorderSoon.slice(0, 5).map((f) => (
                <li key={f.productId} className="flex items-center justify-between gap-3 px-5 py-3">
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{f.name}</span>
                    <span className="text-xs text-ink-muted">{f.available} in stock · reorder {relativeDays(f.plan.reorderDate, now).toLowerCase()}</span>
                  </span>
                  <StatusTag tone={f.available <= 0 ? "danger" : "warning"}>Make {f.plan.recommendedQuantity}</StatusTag>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Low stock" bodyClassName="p-0">
          <ul className="divide-y divide-line text-sm">
            {lowVariants.slice(0, 3).map(({ v, available }) => (
              <li key={v.id} className="flex items-center justify-between gap-3 px-5 py-3">
                <span className="min-w-0 truncate">{v.product.name} <span className="text-ink-muted">· {v.label}</span></span>
                <StatusTag tone={available <= 0 ? "danger" : "warning"}>{available <= 0 ? "Out" : `${available} left`}</StatusTag>
              </li>
            ))}
            {lowMaterials.slice(0, 3).map((mat) => (
              <li key={mat.id} className="flex items-center justify-between gap-3 px-5 py-3">
                <span className="min-w-0 truncate">{mat.name} <span className="text-ink-muted">· material</span></span>
                <StatusTag tone={mat.quantityOnHand <= 0 ? "danger" : "warning"}>{formatQuantity(mat.quantityOnHand, mat.unit)}</StatusTag>
              </li>
            ))}
            {lowVariants.length + lowMaterials.length === 0 && <li className="px-5 py-6 text-ink-muted">Everything is above its threshold.</li>}
          </ul>
        </Panel>
        <Panel title="Recent activity" bodyClassName="p-0">
          <ol className="divide-y divide-line text-sm">
            {activity.map((a) => (
              <li key={a.id} className="px-5 py-3">
                <p className="leading-snug">{a.message}</p>
                <p className="mt-0.5 text-xs text-ink-subtle">{formatDateTime(a.createdAt)}</p>
              </li>
            ))}
          </ol>
        </Panel>
      </div>
    </div>
  );
}
