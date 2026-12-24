import type { Metadata } from "next";
import { localDemoEnabled } from "@/lib/demo/config";
import { DEMO_CANDLE_SLUG } from "@/lib/demo/featured";
import Link from "next/link";
import { getForecasts, needsAttention } from "@/lib/server/admin/forecasting";
import { startOfWeekUTC, WMA_WEIGHTS } from "@/lib/domain/forecast";
import { formatQuantity } from "@/lib/domain/units";
import { PageHeader, Panel, Table, td, th } from "@/components/admin/ui";
import { ForecastChart, type ForecastPoint } from "@/components/admin/charts";
import { bucketLabels, formatDate } from "@/components/admin/format";
import { StatusTag } from "@/components/ui/status";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Demand forecasting" };

const QUALITY = {
  OK: { label: "Reliable history", tone: "success" },
  LIMITED_HISTORY: { label: "Limited history", tone: "warning" },
  NEW_PRODUCT: { label: "New product", tone: "info" },
  NO_SALES: { label: "No sales yet", tone: "neutral" },
} as const;

const HISTORY_WEEKS_SHOWN = 16;
const WEEK_MS = 7 * 86_400_000;

export default async function ForecastPage({ searchParams }: { searchParams: Promise<{ product?: string }> }) {
  const { product: productParam } = await searchParams;
  const now = new Date();
  const data = await getForecasts(now);
  const rows = [...data.products].sort((a, b) => b.plan.expectedUnits - a.plan.expectedUnits);
  const selected = rows.find((r) => r.productId === productParam)
    ?? (localDemoEnabled() ? rows.find((r) => r.slug === DEMO_CANDLE_SLUG) : undefined)
    ?? rows[0];

  let chart: ForecastPoint[] = [];
  let todayLabel = "";
  if (selected) {
    const { history, dampened, forecast, backtest } = selected.forecast;
    const start = Math.max(0, history.values.length - HISTORY_WEEKS_SHOWN);
    const backtestByIndex = new Map(backtest?.points.map((p) => [p.index, p.predicted]) ?? []);
    chart = history.weekStarts.slice(start).map((week, k) => {
      const i = start + k;
      const isLast = i === history.values.length - 1;
      return { ...bucketLabels(week, "week"), actual: history.values[i], forecast: isLast ? dampened[i] : null, backtest: backtestByIndex.get(i) ?? null };
    });
    const firstForecastWeek = startOfWeekUTC(now);
    forecast.forEach((value, w) => {
      const week = new Date(firstForecastWeek.getTime() + w * WEEK_MS);
      chart.push({ ...bucketLabels(week, "week"), actual: null, forecast: Math.round(value * 10) / 10, backtest: null });
    });
    todayLabel = bucketLabels(firstForecastWeek, "week").label;
  }

  const attention = rows.filter((r) => needsAttention(r.plan, now)).length;
  const materialAttention = data.materials.filter((m) => needsAttention(m.plan, now)).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Demand forecasting"
        description={`Next ${data.horizonWeeks} weeks of demand from a weighted moving average of recent weekly sales, with restock plans based on lead times and ${data.settings.safetyStockWeeks} week${data.settings.safetyStockWeeks === 1 ? "" : "s"} of safety stock.`}
      />

      {selected && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(300px,1fr)]">
          <Panel
            title={selected.name}
            description={`Last ${Math.min(HISTORY_WEEKS_SHOWN, selected.forecast.history.values.length)} complete weeks and the ${data.horizonWeeks}-week forecast`}
            actions={
              <form className="flex items-center gap-2">
                <label htmlFor="fc-product" className="sr-only">Product</label>
                <select id="fc-product" name="product" defaultValue={selected.productId} className="select-control h-9 rounded-full border border-line-strong bg-surface pl-3.5 pr-9 text-sm focus:border-rose focus:outline-none">
                  {rows.map((r) => <option key={r.productId} value={r.productId}>{r.name}</option>)}
                </select>
                <button type="submit" className="h-9 rounded-full bg-rose px-4 text-sm font-semibold text-white hover:bg-rose-deep">Show</button>
              </form>
            }
          >
            <ForecastChart data={chart} todayLabel={todayLabel} showBacktest />
            {selected.forecast.cappedIndexes.length > 0 && (
              <p className="mt-3 text-xs text-ink-muted">
                {selected.forecast.cappedIndexes.length} unusually large week{selected.forecast.cappedIndexes.length === 1 ? " was" : "s were"} capped at median + 3 × MAD before forecasting, so one bulk order doesn&apos;t inflate the plan. The chart shows actual sales.
              </p>
            )}
          </Panel>
          <div className="space-y-6">
            <Panel title="Forecast quality">
              <StatusTag tone={QUALITY[selected.forecast.quality].tone}>{QUALITY[selected.forecast.quality].label}</StatusTag>
              <dl className="tabular mt-4 space-y-2 text-sm">
                <div className="flex justify-between"><dt className="text-ink-muted">Weeks of history</dt><dd>{selected.forecast.history.values.length}</dd></div>
                <div className="flex justify-between"><dt className="text-ink-muted">Backtest MAE</dt><dd data-testid="forecast-mae">{selected.forecast.backtest ? `${selected.forecast.backtest.meanAbsoluteError.toFixed(2)} units/week` : "Needs 4+ weeks"}</dd></div>
                <div className="flex justify-between"><dt className="text-ink-muted">Backtest WAPE</dt><dd>{selected.forecast.backtest?.weightedAbsolutePercentError != null ? `${Math.round(selected.forecast.backtest.weightedAbsolutePercentError * 100)}%` : "—"}</dd></div>
                <div className="flex justify-between"><dt className="text-ink-muted">Average weekly forecast</dt><dd>{selected.plan.averageWeeklyDemand.toFixed(1)} units</dd></div>
              </dl>
              <p className="mt-3 text-xs text-ink-subtle">MAE is the average miss when each past week is predicted from the three weeks before it.</p>
            </Panel>
            <Panel title="Restock plan">
              <dl className="tabular space-y-2 text-sm">
                <div className="flex justify-between"><dt className="text-ink-muted">Available now</dt><dd>{selected.available}</dd></div>
                <div className="flex justify-between"><dt className="text-ink-muted">Expected demand ({data.horizonWeeks} weeks)</dt><dd>{selected.plan.expectedUnits.toFixed(1)}</dd></div>
                <div className="flex justify-between"><dt className="text-ink-muted">Safety stock</dt><dd>{selected.plan.safetyStockUnits}</dd></div>
                <div className="flex justify-between"><dt className="text-ink-muted">Reorder point</dt><dd>{selected.plan.reorderPoint}</dd></div>
                <div className="flex justify-between"><dt className="text-ink-muted">Projected stockout</dt><dd>{selected.plan.stockoutDate ? formatDate(selected.plan.stockoutDate) : "Not within forecast"}</dd></div>
                <div className="flex justify-between"><dt className="text-ink-muted">Start production by</dt><dd>{selected.plan.reorderDate ? formatDate(selected.plan.reorderDate) : "Not needed yet"}</dd></div>
                <div className="flex justify-between border-t border-line pt-2 font-semibold"><dt>Recommended to make</dt><dd>{selected.plan.recommendedQuantity} candles</dd></div>
              </dl>
              {selected.variantMix.length > 1 && <p className="mt-3 text-xs text-ink-muted">Split by recent sales: {selected.variantMix.map((v) => `${v.label} ${Math.round(v.share * 100)}%`).join(" · ")}</p>}
            </Panel>
          </div>
        </div>
      )}

      <Panel title="Finished candles" description={`${attention} product${attention === 1 ? "" : "s"} should be produced within 7 days.`} bodyClassName="p-0">
        <Table caption="Product restock plan">
          <thead className="border-b border-line bg-canvas"><tr><th className={th}>Product</th><th className={th}>Quality</th><th className={`${th} text-right`}>Available</th><th className={`${th} text-right`}>Weekly forecast</th><th className={`${th} text-right`}>Reorder point</th><th className={th}>Stockout</th><th className={th}>Start by</th><th className={`${th} text-right`}>Make</th></tr></thead>
          <tbody>
            {rows.map((r) => {
              const urgent = needsAttention(r.plan, now);
              return (
                <tr key={r.productId} className={cn("border-b border-line last:border-0", r.productId === selected?.productId && "bg-blush-soft/60")}>
                  <td className={td}><Link href={`/admin/analytics/forecast?product=${r.productId}`} className="font-medium hover:text-rose hover:underline">{r.name}</Link></td>
                  <td className={td}><StatusTag tone={QUALITY[r.forecast.quality].tone}>{QUALITY[r.forecast.quality].label}</StatusTag></td>
                  <td className={`${td} tabular text-right`}>{r.available}</td>
                  <td className={`${td} tabular text-right`}>{r.plan.averageWeeklyDemand.toFixed(1)}</td>
                  <td className={`${td} tabular text-right text-ink-muted`}>{r.plan.reorderPoint}</td>
                  <td className={`${td} whitespace-nowrap text-ink-muted`}>{r.plan.stockoutDate ? formatDate(r.plan.stockoutDate) : "—"}</td>
                  <td className={`${td} whitespace-nowrap ${urgent ? "font-semibold text-warning" : "text-ink-muted"}`}>{r.plan.reorderDate ? formatDate(r.plan.reorderDate) : "—"}</td>
                  <td className={`${td} tabular text-right font-semibold`}>{r.plan.recommendedQuantity || "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      </Panel>

      <Panel title="Raw materials" description={`Material needs implied by the product forecasts and recent custom-blend demand. ${materialAttention} material${materialAttention === 1 ? "" : "s"} should be ordered within 7 days.`} bodyClassName="p-0">
        <Table caption="Material purchasing plan">
          <thead className="border-b border-line bg-canvas"><tr><th className={th}>Material</th><th className={th}>Supplier</th><th className={`${th} text-right`}>On hand</th><th className={`${th} text-right`}>Need ({data.horizonWeeks} wk)</th><th className={`${th} text-right`}>Lead time</th><th className={th}>Order by</th><th className={`${th} text-right`}>Order</th></tr></thead>
          <tbody>
            {[...data.materials].sort((a, b) => (a.plan.reorderDate?.getTime() ?? Infinity) - (b.plan.reorderDate?.getTime() ?? Infinity)).map((m) => {
              const urgent = needsAttention(m.plan, now);
              return (
                <tr key={m.materialId} className="border-b border-line last:border-0">
                  <td className={td}>{m.name}<span className="block text-xs text-ink-subtle">{m.sku}</span></td>
                  <td className={`${td} text-ink-muted`}>{m.supplierName}</td>
                  <td className={`${td} tabular text-right`}>{formatQuantity(m.onHand, m.unit)}</td>
                  <td className={`${td} tabular text-right`}>{formatQuantity(m.unit === "each" ? Math.ceil(m.plan.expectedUnits) : m.plan.expectedUnits, m.unit)}</td>
                  <td className={`${td} tabular text-right text-ink-muted`}>{m.leadTimeDays} days</td>
                  <td className={`${td} whitespace-nowrap ${urgent ? "font-semibold text-warning" : "text-ink-muted"}`}>{m.plan.reorderDate ? formatDate(m.plan.reorderDate) : "—"}</td>
                  <td className={`${td} tabular text-right font-semibold`}>{m.plan.recommendedQuantity > 0 ? formatQuantity(m.plan.recommendedQuantity, m.unit) : "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      </Panel>

      <details className="rounded-xl border border-line bg-surface px-5 py-4 text-sm">
        <summary className="cursor-pointer font-semibold">How the forecast works</summary>
        <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-ink-muted">
          <li>Units sold are grouped into complete Monday-to-Sunday weeks (the current, unfinished week is left out). Cancelled orders are excluded.</li>
          <li>Unusually large weeks are capped at the median plus three times the median absolute deviation.</li>
          <li>Each forecast week = {WMA_WEIGHTS[2]} × last week + {WMA_WEIGHTS[1]} × the week before + {WMA_WEIGHTS[0]} × the week before that. Later weeks reuse earlier forecasts.</li>
          <li>Safety stock = safety weeks × average weekly forecast. Reorder point = average weekly demand × lead time + safety stock.</li>
          <li>Recommended quantity covers the forecast period plus safety stock, minus what is available now.</li>
        </ol>
      </details>
    </div>
  );
}
