import type { Metadata } from "next";
import Link from "next/link";
import { loadOrderFacts } from "@/lib/server/admin/analytics";
import { RANGE_PRESETS, familyBreakdown, percentChange, pickGranularity, productPerformance, resolveRange, salesMetrics, salesSeries } from "@/lib/domain/analytics";
import { DIMENSION_LABELS, familyToDimension } from "@/lib/domain/constants";
import { formatCents, formatPercent } from "@/lib/domain/money";
import { BarList, KpiStrip, PageHeader, Panel, RangeTabs, Table, td, th } from "@/components/admin/ui";
import { TrendChart } from "@/components/admin/charts";
import { bucketLabels } from "@/components/admin/format";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Sales analytics" };

const METRICS = [
  { value: "net", label: "Net sales", kind: "money" as const },
  { value: "profit", label: "Gross profit", kind: "money" as const },
  { value: "orders", label: "Orders", kind: "count" as const },
  { value: "units", label: "Candles sold", kind: "count" as const },
];

export default async function SalesPage({ searchParams }: { searchParams: Promise<{ range?: string; metric?: string }> }) {
  const { range: rangeParam, metric: metricParam } = await searchParams;
  const now = new Date();
  const range = resolveRange(rangeParam ?? "90d", now);
  const metric = METRICS.find((m) => m.value === metricParam) ?? METRICS[0];
  const [current, previous] = await Promise.all([loadOrderFacts(range.from, range.to), loadOrderFacts(range.previousFrom, range.previousTo)]);
  const m = salesMetrics(current);
  const p = salesMetrics(previous);
  const granularity = pickGranularity(range.from, range.to);
  const series = salesSeries(current, range.from, range.to, granularity).map((pt) => ({
    ...bucketLabels(pt.start, granularity),
    value: metric.value === "net" ? pt.netSalesCents / 100 : metric.value === "profit" ? pt.grossProfitCents / 100 : metric.value === "orders" ? pt.orders : pt.units,
  }));
  const products = productPerformance(current);
  const families = familyBreakdown(current);
  const href = (patch: { range?: string; metric?: string }) => `/admin/analytics?range=${patch.range ?? range.preset}&metric=${patch.metric ?? metric.value}`;
  const familyLabel = (f: string) => (f === "CUSTOM" ? "Custom blends" : DIMENSION_LABELS[familyToDimension(f)] ?? f);

  return (
    <div className="space-y-6">
      <PageHeader title="Sales" description={`${range.label}, compared with the period before. All figures come from recorded orders.`} actions={<RangeTabs value={range.preset} options={RANGE_PRESETS} hrefFor={(v) => href({ range: v })} />} />
      <KpiStrip
        items={[
          { label: "Gross sales", value: formatCents(m.grossSalesCents), delta: percentChange(m.grossSalesCents, p.grossSalesCents) },
          { label: "Discounts", value: formatCents(m.discountsCents), delta: percentChange(m.discountsCents, p.discountsCents), invert: true },
          { label: "Refunds", value: formatCents(m.refundsCents), delta: percentChange(m.refundsCents, p.refundsCents), invert: true },
          { label: "Net sales", value: formatCents(m.netSalesCents), delta: percentChange(m.netSalesCents, p.netSalesCents) },
          { label: "Gross profit", value: formatCents(m.grossProfitCents), delta: percentChange(m.grossProfitCents, p.grossProfitCents) },
          { label: "Gross margin", value: m.grossMargin !== null ? formatPercent(m.grossMargin) : "—", delta: m.grossMargin !== null && p.grossMargin !== null ? m.grossMargin - p.grossMargin : null, points: true },
        ]}
      />

      <Panel
        title={metric.label}
        description={`By ${granularity} · ${m.orders} orders · ${m.cancelledOrders} cancelled (excluded)`}
        actions={
          <nav aria-label="Metric" className="inline-flex flex-wrap rounded-lg border border-line bg-panel p-0.5">
            {METRICS.map((opt) => (
              <Link key={opt.value} href={href({ metric: opt.value })} scroll={false} aria-current={opt.value === metric.value ? "true" : undefined} className={cn("rounded-md px-3 py-1.5 text-xs font-semibold", opt.value === metric.value ? "bg-surface text-plum shadow-sm" : "text-ink-muted hover:text-charcoal")}>{opt.label}</Link>
            ))}
          </nav>
        }
      >
        <TrendChart data={series} kind={metric.kind} title={`${metric.label} over time`} valueLabel={metric.label} height={300} />
      </Panel>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(300px,1fr)]">
        <Panel title="Product performance" description="Item revenue before order-level discounts; cost uses each order's recorded snapshot." bodyClassName="p-0">
          <Table caption="Product performance">
            <thead className="border-b border-line bg-canvas"><tr><th className={th}>Product</th><th className={`${th} text-right`}>Units</th><th className={`${th} text-right`}>Orders</th><th className={`${th} text-right`}>Revenue</th><th className={`${th} text-right`}>Cost</th><th className={`${th} text-right`}>Profit</th><th className={`${th} text-right`}>Margin</th></tr></thead>
            <tbody>
              {products.map((row) => (
                <tr key={row.key} className="border-b border-line last:border-0">
                  <td className={td}>{row.name}<span className="block text-xs text-ink-subtle">{familyLabel(row.family)}</span></td>
                  <td className={`${td} tabular text-right`}>{row.units}</td>
                  <td className={`${td} tabular text-right text-ink-muted`}>{row.orders}</td>
                  <td className={`${td} tabular text-right font-medium`}>{formatCents(row.revenueCents)}</td>
                  <td className={`${td} tabular text-right text-ink-muted`}>{formatCents(row.costCents)}</td>
                  <td className={`${td} tabular text-right`}>{formatCents(row.profitCents)}</td>
                  <td className={`${td} tabular text-right`}>{row.margin !== null ? formatPercent(row.margin) : "—"}</td>
                </tr>
              ))}
              {products.length === 0 && <tr><td colSpan={7} className="px-4 py-8 text-center text-sm text-ink-muted">No sales in this period.</td></tr>}
            </tbody>
          </Table>
        </Panel>
        <div className="space-y-6">
          <Panel title="Revenue by fragrance family">
            <BarList rows={families.map((f) => ({ key: f.family, label: familyLabel(f.family), value: f.revenueCents, detail: `${f.units} candles` }))} format={formatCents} />
          </Panel>
          <Panel title="Other figures">
            <dl className="tabular space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-ink-muted">Average order</dt><dd>{m.averageOrderCents !== null ? formatCents(m.averageOrderCents) : "—"}</dd></div>
              <div className="flex justify-between"><dt className="text-ink-muted">Customers (incl. guests)</dt><dd>{m.customers}</dd></div>
              <div className="flex justify-between"><dt className="text-ink-muted">Custom blends sold</dt><dd>{m.customUnits} of {m.units}</dd></div>
              <div className="flex justify-between"><dt className="text-ink-muted">Tax collected</dt><dd>{formatCents(m.taxCents)}</dd></div>
              <div className="flex justify-between"><dt className="text-ink-muted">Delivery fees</dt><dd>{formatCents(m.deliveryFeesCents)}</dd></div>
            </dl>
          </Panel>
        </div>
      </div>

      <details className="rounded-xl border border-line bg-surface px-5 py-4 text-sm">
        <summary className="cursor-pointer font-semibold">How these numbers are calculated</summary>
        <dl className="mt-3 grid gap-x-8 gap-y-2 text-ink-muted md:grid-cols-2">
          <div><dt className="font-medium text-charcoal">Gross sales</dt><dd>Item prices × quantities on orders that were not cancelled.</dd></div>
          <div><dt className="font-medium text-charcoal">Discounts</dt><dd>Promotion codes applied at checkout.</dd></div>
          <div><dt className="font-medium text-charcoal">Refunds</dt><dd>Simulated partial refunds on orders that were kept. Cancelled orders are left out entirely.</dd></div>
          <div><dt className="font-medium text-charcoal">Net sales</dt><dd>Gross sales − discounts − refunds. Tax and delivery fees are not revenue.</dd></div>
          <div><dt className="font-medium text-charcoal">Gross profit and margin</dt><dd>Net sales − cost of goods recorded at purchase; margin = profit ÷ net sales.</dd></div>
          <div><dt className="font-medium text-charcoal">Comparison</dt><dd>The same number of days immediately before the selected range. Margin change is in percentage points.</dd></div>
        </dl>
      </details>
    </div>
  );
}
