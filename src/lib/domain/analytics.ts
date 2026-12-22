// Sales analytics: pure aggregation over order facts, shared by the Overview, the Sales tab and
// exported reports so every screen reports the same numbers.
//
// Metric definitions (also shown in the dashboard):
//   Gross sales    Σ subtotal of non-cancelled orders (item prices × quantities)
//   Discounts      Σ promotion discounts on those orders
//   Refunds        Σ simulated refunds on non-cancelled orders (partial refunds, e.g. a delivery
//                  fee returned after switching to pickup). Cancelled orders are excluded
//                  entirely, so their full refund is not double-counted.
//   Net sales      Gross sales − discounts − refunds (never below 0 per order). Tax and delivery
//                  fees are pass-through amounts and are not revenue.
//   COGS           Σ manufacturing cost snapshot taken when each order was placed
//   Gross profit   Net sales − COGS;  gross margin = gross profit ÷ net sales
//   Avg order      Net sales ÷ number of non-cancelled orders

export interface OrderItemFact {
  kind: string; // STANDARD | CUSTOM
  productId: string | null;
  name: string;
  family: string;
  quantity: number;
  lineTotalCents: number;
  unitCostCents: number;
}

export interface OrderFact {
  id: string;
  placedAt: Date;
  status: string;
  userId: string | null;
  subtotalCents: number;
  discountCents: number;
  taxCents: number;
  deliveryFeeCents: number;
  totalCents: number;
  refundedCents: number;
  costOfGoodsCents: number;
  items: OrderItemFact[];
}

export interface SalesMetrics {
  orders: number;
  cancelledOrders: number;
  grossSalesCents: number;
  discountsCents: number;
  refundsCents: number;
  netSalesCents: number;
  taxCents: number;
  deliveryFeesCents: number;
  cogsCents: number;
  grossProfitCents: number;
  grossMargin: number | null;
  averageOrderCents: number | null;
  units: number;
  customUnits: number;
  customers: number;
}

export function isCounted(order: Pick<OrderFact, "status">): boolean {
  return order.status !== "CANCELLED";
}

export function orderNetSales(order: OrderFact): number {
  return Math.max(0, order.subtotalCents - order.discountCents - order.refundedCents);
}

export function salesMetrics(orders: OrderFact[]): SalesMetrics {
  const counted = orders.filter(isCounted);
  const sum = (pick: (o: OrderFact) => number) => counted.reduce((s, o) => s + pick(o), 0);
  const netSalesCents = sum(orderNetSales);
  const cogsCents = sum((o) => o.costOfGoodsCents);
  const units = counted.reduce((s, o) => s + o.items.reduce((n, i) => n + i.quantity, 0), 0);
  const customUnits = counted.reduce((s, o) => s + o.items.filter((i) => i.kind === "CUSTOM").reduce((n, i) => n + i.quantity, 0), 0);
  return {
    orders: counted.length,
    cancelledOrders: orders.length - counted.length,
    grossSalesCents: sum((o) => o.subtotalCents),
    discountsCents: sum((o) => o.discountCents),
    refundsCents: sum((o) => Math.min(o.refundedCents, o.subtotalCents - o.discountCents)),
    netSalesCents,
    taxCents: sum((o) => o.taxCents),
    deliveryFeesCents: sum((o) => o.deliveryFeeCents),
    cogsCents,
    grossProfitCents: netSalesCents - cogsCents,
    grossMargin: netSalesCents > 0 ? (netSalesCents - cogsCents) / netSalesCents : null,
    averageOrderCents: counted.length ? Math.round(netSalesCents / counted.length) : null,
    units,
    customUnits,
    customers: new Set(counted.map((o) => o.userId ?? `guest:${o.id}`)).size,
  };
}

/** Relative change from previous to current; null when there is no baseline. */
export function percentChange(current: number, previous: number): number | null {
  if (!Number.isFinite(previous) || previous === 0) return null;
  return (current - previous) / Math.abs(previous);
}

export type Granularity = "day" | "week" | "month";

const DAY_MS = 86_400_000;

export function bucketStart(date: Date, granularity: Granularity): Date {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  if (granularity === "day") return d;
  if (granularity === "week") return new Date(d.getTime() - ((d.getUTCDay() + 6) % 7) * DAY_MS);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
}

function nextBucket(date: Date, granularity: Granularity): Date {
  if (granularity === "day") return new Date(date.getTime() + DAY_MS);
  if (granularity === "week") return new Date(date.getTime() + 7 * DAY_MS);
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1));
}

export function pickGranularity(from: Date, to: Date): Granularity {
  const days = (to.getTime() - from.getTime()) / DAY_MS;
  if (days <= 45) return "day";
  if (days <= 220) return "week";
  return "month";
}

export interface SeriesPoint {
  start: Date;
  netSalesCents: number;
  grossProfitCents: number;
  orders: number;
  units: number;
}

/** Continuous series (empty buckets included) between from and to. */
export function salesSeries(orders: OrderFact[], from: Date, to: Date, granularity: Granularity): SeriesPoint[] {
  const points: SeriesPoint[] = [];
  const index = new Map<number, SeriesPoint>();
  for (let t = bucketStart(from, granularity); t.getTime() <= to.getTime(); t = nextBucket(t, granularity)) {
    const point = { start: t, netSalesCents: 0, grossProfitCents: 0, orders: 0, units: 0 };
    points.push(point);
    index.set(t.getTime(), point);
  }
  for (const order of orders) {
    if (!isCounted(order)) continue;
    const point = index.get(bucketStart(order.placedAt, granularity).getTime());
    if (!point) continue;
    const net = orderNetSales(order);
    point.netSalesCents += net;
    point.grossProfitCents += net - order.costOfGoodsCents;
    point.orders += 1;
    point.units += order.items.reduce((n, i) => n + i.quantity, 0);
  }
  return points;
}

export interface ProductPerformance {
  key: string; // productId, or "custom" for all Scent Lab blends
  name: string;
  family: string;
  units: number;
  revenueCents: number; // item revenue before order-level discounts
  costCents: number;
  profitCents: number;
  margin: number | null;
  orders: number;
}

export function productPerformance(orders: OrderFact[]): ProductPerformance[] {
  const map = new Map<string, ProductPerformance & { orderIds: Set<string> }>();
  for (const order of orders) {
    if (!isCounted(order)) continue;
    for (const item of order.items) {
      const key = item.kind === "CUSTOM" ? "custom" : item.productId ?? `deleted:${item.name}`;
      const row = map.get(key) ?? {
        key,
        name: item.kind === "CUSTOM" ? "Custom Scent Lab blends" : item.name,
        family: item.kind === "CUSTOM" ? "CUSTOM" : item.family,
        units: 0, revenueCents: 0, costCents: 0, profitCents: 0, margin: null, orders: 0, orderIds: new Set<string>(),
      };
      row.units += item.quantity;
      row.revenueCents += item.lineTotalCents;
      row.costCents += item.unitCostCents * item.quantity;
      row.orderIds.add(order.id);
      map.set(key, row);
    }
  }
  return [...map.values()]
    .map(({ orderIds, ...row }) => ({
      ...row,
      orders: orderIds.size,
      profitCents: row.revenueCents - row.costCents,
      margin: row.revenueCents > 0 ? (row.revenueCents - row.costCents) / row.revenueCents : null,
    }))
    .sort((a, b) => b.revenueCents - a.revenueCents || a.name.localeCompare(b.name));
}

export function familyBreakdown(orders: OrderFact[]): { family: string; units: number; revenueCents: number }[] {
  const map = new Map<string, { family: string; units: number; revenueCents: number }>();
  for (const order of orders) {
    if (!isCounted(order)) continue;
    for (const item of order.items) {
      const family = item.kind === "CUSTOM" ? "CUSTOM" : item.family;
      const row = map.get(family) ?? { family, units: 0, revenueCents: 0 };
      row.units += item.quantity;
      row.revenueCents += item.lineTotalCents;
      map.set(family, row);
    }
  }
  return [...map.values()].sort((a, b) => b.revenueCents - a.revenueCents);
}

/** Resolves a preset range name (e.g. "30d") to dates ending now, plus the previous period. */
export const RANGE_PRESETS = [
  { value: "7d", label: "Last 7 days", days: 7 },
  { value: "30d", label: "Last 30 days", days: 30 },
  { value: "90d", label: "Last 90 days", days: 90 },
  { value: "180d", label: "Last 6 months", days: 182 },
] as const;

export type RangePreset = (typeof RANGE_PRESETS)[number]["value"];

export function resolveRange(value: string | undefined, now: Date): { preset: RangePreset; from: Date; to: Date; previousFrom: Date; previousTo: Date; label: string } {
  const preset = RANGE_PRESETS.find((r) => r.value === value) ?? RANGE_PRESETS[1];
  const to = now;
  const from = new Date(now.getTime() - preset.days * DAY_MS);
  const previousTo = from;
  const previousFrom = new Date(from.getTime() - preset.days * DAY_MS);
  return { preset: preset.value, from, to, previousFrom, previousTo, label: preset.label };
}
